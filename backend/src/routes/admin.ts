import { Router } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../utils/prisma';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createProductSchema,
  updateProductSchema,
  createCourierSchema,
} from '../utils/schemas';
import { logger } from '../utils/logger';
import { verifyCsrfToken } from '../middleware/csrf';
import { upload } from '../middleware/upload';

const router = Router();

// Tüm admin route'ları authenticate + requireAdmin arkasında
router.use(authenticate, requireAdmin);

// ─────────────────────────────────────────────────────────
// Dashboard
// ─────────────────────────────────────────────────────────
router.get('/dashboard', async (req, res) => {
  try {
    const [ordersCount, activeCouriers, revenueResult, pendingOrders, todayOrders] = await Promise.all([
      prisma.order.count(),
      prisma.user.count({ where: { role: 'COURIER', status: 'ACTIVE' } }),
      // 2.7: aggregate ile toplam gelir
      prisma.order.aggregate({ _sum: { total: true } }),
      prisma.order.count({ where: { status: { in: ['RECEIVED', 'PREPARING', 'WAITING_FOR_COURIER'] } } }),
      prisma.order.count({
        where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } }
      }),
    ]);

    res.json({
      success: true,
      data: {
        ordersCount,
        activeCouriers,
        totalRevenue: revenueResult._sum.total || 0,
        pendingOrders,
        todayOrders,
      }
    });
  } catch (error) {
    logger.error('Admin dashboard error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Dashboard verisi yüklenemedi' } });
  }
});

// ─────────────────────────────────────────────────────────
// Ürün Yönetimi (2.1)
// ─────────────────────────────────────────────────────────
router.get('/products', async (req, res) => {
  try {
    const products = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: { products } });
  } catch (error) {
    logger.error('Admin products fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ürünler getirilemedi' } });
  }
});

router.post('/products', verifyCsrfToken, upload.single('image'), async (req, res) => {
  try {
    const { name, category, desc, price, oldPrice, unit, isNew, discountText, stock, sortOrder, isFeatured } = req.body;

    // Yüklenen resmin yolu
    const imgUrl = req.file ? `/uploads/${req.file.filename}` : 'https://via.placeholder.com/300';

    const product = await prisma.product.create({
      data: {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9ğüşöçı]/g, '-'),
        category,
        desc,
        price: parseFloat(price),
        oldPrice: oldPrice ? parseFloat(oldPrice) : null,
        unit,
        img: imgUrl,
        isNew: isNew === 'true',
        isActive: true,
        isFeatured: isFeatured === 'true',
        discountText: discountText || null,
        stock: parseInt(stock || '0', 10),
        sortOrder: parseInt(sortOrder || '0', 10)
      }
    });

    await prisma.auditLog.create({
      data: { action: 'CREATE_PRODUCT', userId: req.user?.userId, details: JSON.stringify({ productId: product.id }) },
    });
    res.status(201).json({ success: true, data: { product } });
  } catch (error) {
    logger.error('Product create error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ürün oluşturulamadı' } });
  }
});

router.patch('/products/:id', verifyCsrfToken, upload.single('image'), async (req, res) => {
  const { id } = req.params;
  try {
    const data: any = { ...req.body };
    if (data.price) data.price = parseFloat(data.price);
    if (data.oldPrice) data.oldPrice = parseFloat(data.oldPrice);
    if (data.stock) data.stock = parseInt(data.stock, 10);
    if (data.sortOrder) data.sortOrder = parseInt(data.sortOrder, 10);
    if (data.isNew !== undefined) data.isNew = data.isNew === 'true' || data.isNew === true;
    if (data.isFeatured !== undefined) data.isFeatured = data.isFeatured === 'true' || data.isFeatured === true;
    if (data.isActive !== undefined) data.isActive = data.isActive === 'true' || data.isActive === true;
    if (req.file) data.img = `/uploads/${req.file.filename}`;

    const product = await prisma.product.update({ where: { id }, data });
    await prisma.auditLog.create({
      data: { action: 'UPDATE_PRODUCT', userId: req.user?.userId, details: JSON.stringify({ productId: id }) },
    });
    res.json({ success: true, data: { product } });
  } catch (error) {
    logger.error('Product update error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ürün güncellenemedi' } });
  }
});

router.delete('/products/:id', verifyCsrfToken, async (req, res) => {
  const { id } = req.params;
  try {
    // Soft delete is preferred according to instructions
    await prisma.product.update({ where: { id }, data: { isActive: false } });
    await prisma.auditLog.create({
      data: { action: 'DISABLE_PRODUCT', userId: req.user?.userId, details: JSON.stringify({ productId: id }) },
    });
    res.json({ success: true, data: { message: 'Ürün pasife alındı' } });
  } catch (error) {
    logger.error('Product disable error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ürün pasife alınamadı' } });
  }
});

// ─────────────────────────────────────────────────────────
// Kurye Yönetimi (2.1)
// ─────────────────────────────────────────────────────────
router.get('/couriers', async (req, res) => {
  try {
    const couriers = await prisma.user.findMany({
      where: { role: 'COURIER' },
      select: { id: true, name: true, email: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: { couriers } });
  } catch (error) {
    logger.error('Couriers fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Kuryeler getirilemedi' } });
  }
});

router.post('/couriers', verifyCsrfToken, validate(createCourierSchema), async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'Bu email zaten kayıtlı' } });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword, role: role || 'COURIER' },
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
    });

    await prisma.auditLog.create({
      data: { action: 'CREATE_USER', userId: req.user?.userId, details: JSON.stringify({ newUserId: user.id, role: user.role }) },
    });

    res.status(201).json({ success: true, data: { user } });
  } catch (error) {
    logger.error('Courier create error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Kullanıcı oluşturulamadı' } });
  }
});

router.patch('/couriers/:id/status', verifyCsrfToken, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['ACTIVE', 'PASSIVE'].includes(status)) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Geçersiz durum değeri' } });
  }

  try {
    const user = await prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, name: true, email: true, status: true },
    });

    await prisma.auditLog.create({
      data: { action: 'UPDATE_USER_STATUS', userId: req.user?.userId, details: JSON.stringify({ targetUserId: id, status }) },
    });

    res.json({ success: true, data: { user } });
  } catch (error) {
    logger.error('Courier status update error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Durum güncellenemedi' } });
  }
});

// ─────────────────────────────────────────────────────────
// Müşteri Listesi (2.1) — Order tablosundan distinct
// ─────────────────────────────────────────────────────────
router.get('/customers', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const skip = (page - 1) * limit;

    // Customer tablosundan çek
    const customers = await prisma.customer.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { orders: true } },
      }
    });

    res.json({
      success: true,
      data: {
        customers: customers.map((c) => ({
          id: c.id,
          customerName: c.name,
          phone: c.phone,
          address: c.address,
          orderCount: c._count.orders,
          createdAt: c.createdAt,
        }))
      }
    });
  } catch (error) {
    logger.error('Customers fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Müşteriler getirilemedi' } });
  }
});

// ─────────────────────────────────────────────────────────
// Audit Logları (bonus)
// ─────────────────────────────────────────────────────────
router.get('/audit-logs', async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: { logs } });
  } catch (error) {
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Audit logları getirilemedi' } });
  }
});

export default router;
