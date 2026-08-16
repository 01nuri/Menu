import { Router } from 'express';
import { Prisma } from '@prisma/client';
import crypto from 'crypto';
import { prisma } from '../utils/prisma';
import { verifyCsrfToken } from '../middleware/csrf';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createOrderSchema, updateOrderStatusSchema, assignCourierSchema } from '../utils/schemas';
import { logger } from '../utils/logger';
import { redisGet } from '../utils/redis';
import { getIO } from '../websockets';
import { orderCreationLimiter, trackingLimiter } from '../middleware/rateLimiter';

const router = Router();

// Valid Status Transitions Enforcer
const isValidTransition = (currentStatus: string, newStatus: string, role: string) => {
  if (role === 'ADMIN') {
    // Admin iptal edebilir veya ileriye taşıyabilir. Geri döndürme kısmen yasak.
    if (newStatus === 'CANCELLED') return true;
    if (currentStatus === 'DELIVERED') return false;
    return true; // Simplify for admin
  }

  if (role === 'COURIER') {
    const courierFlow: Record<string, string[]> = {
      'WAITING_FOR_COURIER': ['ASSIGNED'], // (Eğer kurye kendisi kabul ediyorsa, admin atıyorsa bu zaten admin üzerinden)
      'ASSIGNED': ['OUT_FOR_DELIVERY', 'CUSTOMER_NOT_FOUND'],
      'OUT_FOR_DELIVERY': ['ARRIVED', 'CUSTOMER_NOT_FOUND'],
      'ARRIVED': ['DELIVERED', 'CUSTOMER_NOT_FOUND'],
    };
    return courierFlow[currentStatus]?.includes(newStatus) || false;
  }

  return false; // Müşteriler status değiştiremez
};

// ─────────────────────────────────────────────────────────
// POST /api/v1/orders — Public
// ─────────────────────────────────────────────────────────
router.post('/', orderCreationLimiter, verifyCsrfToken, validate(createOrderSchema), async (req, res) => {
  const { customerName, address, district, phone, items } = req.body as {
    customerName: string;
    address: string;
    district: string;
    phone?: string;
    items: Array<{ productId: string; qty: number }>;
  };

  try {
    const settings = await prisma.businessSetting.findUnique({ where: { id: 'default' } });
    if (!settings || !settings.storeOpen) {
      return res.status(403).json({ success: false, error: { code: 'STORE_CLOSED', message: 'Şu anda sipariş kabul etmiyoruz.' } });
    }

    const productIds = items.map((i) => i.productId);
    const products = await prisma.product.findMany({ where: { id: { in: productIds }, isActive: true } });

    const foundIds = new Set(products.map((p) => p.id));
    for (const item of items) {
      if (!foundIds.has(item.productId)) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_PRODUCT', message: `Geçersiz veya pasif ürün: ${item.productId}` } });
      }
    }

    let totalQty = 0;
    for (const item of items) {
      const product = products.find((p) => p.id === item.productId)!;
      if (product.stock < item.qty) {
        return res.status(409).json({ success: false, error: { code: 'INSUFFICIENT_STOCK', message: `"${product.name}" için yeterli stok yok.` } });
      }
      if ((product.unit || 'KG').toUpperCase() === 'KG') {
        totalQty += item.qty;
      }
    }

    if (totalQty > 0 && totalQty < (settings.minimumOrderGrams / 1000)) {
      return res.status(400).json({ success: false, error: { code: 'MIN_ORDER_ERROR', message: `Minimum sipariş miktarı ${settings.minimumOrderGrams / 1000} birim olmalıdır.` } });
    }

    const closeZones = ['konak', 'alsancak', 'göztepe', 'karataş', 'güzelyalı', 'bayraklı', 'bornova'];
    const mediumZones = ['buca', 'balçova', 'narlıdere', 'gaziemir', 'karşıyaka'];
    const lowerDistrict = district.toLowerCase();

    let deliveryFee = 0;
    if (closeZones.includes(lowerDistrict)) {
      deliveryFee = Number(settings.closeZoneDeliveryFee);
    } else if (mediumZones.includes(lowerDistrict)) {
      deliveryFee = Number(settings.mediumZoneDeliveryFee);
    } else {
      return res.status(400).json({ success: false, error: { code: 'INVALID_ZONE', message: 'Maalesef bulunduğunuz bölgeye teslimatımız yoktur.' } });
    }

    let subtotal = 0;
    const validatedItems: any[] = [];

    for (const item of items) {
      const product = products.find((p) => p.id === item.productId)!;
      subtotal += (Number(product.price) * item.qty);
      validatedItems.push({
        product: { connect: { id: product.id } },
        productName: product.name,
        qty: item.qty,
        unitPriceAtOrder: Number(product.price)
      });
    }

    const total = subtotal + Number(deliveryFee);

    const order = await prisma.$transaction(async (tx) => {
      for (const item of items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.qty } },
        });
      }

      // Crypto secure random token
      const trackingToken = crypto.randomBytes(16).toString('hex');
      const orderNumber = `MDV-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${Math.floor(1000 + Math.random() * 9000)}`;
      const safePhone = phone || ('ANON-' + Date.now().toString());

      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          guestName: customerName,
          guestAddress: address,
          guestPhone: phone || '',
          subtotal,
          deliveryFee,
          total: subtotal + Number(deliveryFee),
          trackingToken,
          customer: {
            connectOrCreate: {
              where: { phone: safePhone },
              create: { name: customerName, phone: safePhone, address }
            }
          },
          items: {
            create: validatedItems,
          },
          history: {
            create: { newStatus: 'RECEIVED' },
          },
        },
        include: {
          items: { include: { product: { select: { name: true, img: true } } } },
        },
      });

      await tx.auditLog.create({
        data: { action: 'ORDER_CREATED', details: JSON.stringify({ orderId: newOrder.id, total, itemCount: items.length }) },
      });

      return newOrder;
    });

    try {
      getIO().to('admin_room').emit('new_order', order);
    } catch (e) {
      logger.error('Socket.io emit error for new order', e);
    }

    logger.info(`Yeni sipariş oluşturuldu: ${order.id} — ${customerName}`);
    res.status(201).json({ success: true, data: { message: 'Sipariş alındı', order } });
  } catch (error) {
    logger.error('Order create error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Sipariş oluşturulamadı' } });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/v1/orders — Protected
// ─────────────────────────────────────────────────────────
router.get('/', authenticate, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const skip = (page - 1) * limit;

    let whereClause: any = {};
    if (req.user?.role === 'COURIER') {
      whereClause = { courierId: req.user.userId };
    } else if (req.user?.role === 'CUSTOMER') {
      whereClause = { customerId: req.user.userId };
    } // ADMIN gets all orders (whereClause = {})

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where: whereClause,
        include: {
          history: { orderBy: { createdAt: 'desc' } },
          items: { include: { product: { select: { name: true, img: true, unit: true } } } },
          courier: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where: whereClause }),
    ]);

    res.json({ success: true, data: { orders, total, page, limit, totalPages: Math.ceil(total / limit) } });
  } catch (error) {
    logger.error('Order fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Siparişler getirilemedi' } });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/v1/orders/:id — Public (Admin veya Customer için, track endpoint'i daha uygun public için ama id de var)
// ─────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        history: { orderBy: { createdAt: 'asc' } },
        items: { include: { product: { select: { name: true, img: true, unit: true } } } },
      },
    });

    if (!order) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });

    const { trackingToken, courierId, ...publicOrder } = order as any;
    res.json({ success: true, data: { order: publicOrder } });
  } catch (error) {
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Sipariş bilgisi getirilemedi' } });
  }
});

// ─────────────────────────────────────────────────────────
// GET /api/v1/orders/track/:trackingToken
// ─────────────────────────────────────────────────────────
router.get('/track/:trackingToken', trackingLimiter, async (req, res) => {
  const { trackingToken } = req.params;
  try {
    const order = await prisma.order.findUnique({
      where: { trackingToken },
      include: {
        history: { orderBy: { createdAt: 'asc' } },
        items: { include: { product: { select: { name: true, img: true, unit: true } } } },
      },
    });

    if (!order) return res.status(404).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Geçersiz takip kodu' } });

    const { courierId, guestPhone, guestAddress, customerId, ...publicOrder } = order as any;

    let courierLocation = null;
    if (order.courierId && (order.status === 'OUT_FOR_DELIVERY' || order.status === 'ON_WAY')) {
      const locationData = await redisGet(`courier:${order.courierId}:location`);
      if (locationData) courierLocation = JSON.parse(locationData);
    }

    res.json({ success: true, data: { order: publicOrder, courierLocation } });
  } catch (error) {
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Sipariş bilgisi getirilemedi' } });
  }
});

// ─────────────────────────────────────────────────────────
// PATCH /api/v1/orders/:id/status — Protected
// ─────────────────────────────────────────────────────────
router.patch('/:id/status', authenticate, verifyCsrfToken, validate(updateOrderStatusSchema), async (req, res) => {
  const { id } = req.params;
  const { status, note } = req.body;

  try {
    const existingOrder = await prisma.order.findUnique({ where: { id } });
    if (!existingOrder) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });

    if (req.user?.role === 'COURIER' && existingOrder.courierId !== req.user.userId) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Sadece size atanan siparişleri güncelleyebilirsiniz' } });
    }

    if (req.user?.role === 'CUSTOMER') {
       return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Müşteriler sipariş durumunu değiştiremez' } });
    }

    if (!isValidTransition(existingOrder.status, status, req.user?.role || 'CUSTOMER')) {
       return res.status(400).json({ success: false, error: { code: 'INVALID_TRANSITION', message: 'Geçersiz durum geçişi' } });
    }

    // Payment collection handling
    let updateData: any = { status };
    if (status === 'DELIVERED' && existingOrder.paymentMethod === 'CASH_ON_DELIVERY') {
       updateData.paymentStatus = 'COLLECTED';
    } else if (status === 'CANCELLED' || status === 'CUSTOMER_NOT_FOUND') {
       updateData.paymentStatus = 'FAILED';
    }

    const [order] = await prisma.$transaction([
      prisma.order.update({ where: { id }, data: updateData }),
      prisma.orderHistory.create({ data: { orderId: id, oldStatus: existingOrder.status, newStatus: status, changedById: req.user?.userId, note } }),
      prisma.auditLog.create({
        data: { action: 'UPDATE_ORDER_STATUS', userId: req.user?.userId, details: JSON.stringify({ orderId: id, oldStatus: existingOrder.status, newStatus: status, note }) },
      }),
    ]);

    try {
      getIO().to('admin_room').emit('order_status_updated', order);
      if (existingOrder.trackingToken) {
        getIO().to(existingOrder.trackingToken).emit('order_status_updated', order);
      }
    } catch (e) {
      logger.error('Socket.io emit error for status update', e);
    }

    res.json({ success: true, data: { message: 'Durum güncellendi', order } });
  } catch (error) {
    logger.error('Order update error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Güncelleme başarısız' } });
  }
});

// ─────────────────────────────────────────────────────────
// PATCH /api/v1/orders/:id/assign — Admin
// ─────────────────────────────────────────────────────────
router.patch('/:id/assign', authenticate, requireAdmin, verifyCsrfToken, validate(assignCourierSchema), async (req, res) => {
  const { id } = req.params;
  const { courierId } = req.body;

  try {
    const courier = await prisma.user.findUnique({ where: { id: courierId, role: 'COURIER', status: 'ACTIVE' } });
    if (!courier) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Aktif kurye bulunamadı' } });

    const orderExists = await prisma.order.findUnique({ where: { id } });
    if (!orderExists) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Sipariş bulunamadı' } });
    if (orderExists.status === 'CANCELLED' || orderExists.status === 'DELIVERED') {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Tamamlanmış veya iptal edilmiş siparişe kurye atanamaz' } });
    }

    const [order] = await prisma.$transaction([
      prisma.order.update({ where: { id }, data: { courierId, status: 'ASSIGNED' } }),
      prisma.orderHistory.create({ data: { orderId: id, oldStatus: orderExists.status, newStatus: 'ASSIGNED', changedById: req.user?.userId, note: `Kurye atandı: ${courier.name}` } }),
      prisma.auditLog.create({
        data: { action: 'ASSIGN_COURIER', userId: req.user?.userId, details: JSON.stringify({ orderId: id, courierId }) },
      }),
    ]);

    try {
      getIO().to(`courier_${courierId}`).emit('new_assigned_order', order);
      getIO().to('admin_room').emit('order_status_updated', order);
    } catch (e) {
      logger.error('Socket.io emit error for courier assignment', e);
    }

    res.json({ success: true, data: { message: 'Kurye atandı', order } });
  } catch (error) {
    logger.error('Courier assign error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Kurye ataması başarısız' } });
  }
});

export default router;
