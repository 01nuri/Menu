import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';
import crypto from 'crypto';

const prisma = new PrismaClient();

export const createOrder = catchAsync(async (req: any, res: Response, next: NextFunction) => {
  const { items, address, phone, notes } = req.body;
  const user = req.user;

  if (!items || items.length === 0) {
    return next(new AppError('Sepetiniz boş', 400));
  }

  if (!address || !phone) {
    return next(new AppError('Adres ve telefon zorunludur', 400));
  }

  // Calculate totals and validate minimum 1 KG (1000g), steps of 500g
  let subtotal = 0;
  const validatedItems = [];

  for (const item of items) {
    if (item.qty < 500 || item.qty % 500 !== 0) {
      return next(new AppError('Miktar 500 gramın katları olmalıdır', 400));
    }

    const product = await prisma.product.findUnique({ where: { id: item.productId } });
    if (!product || !product.isActive || product.deletedAt) {
      return next(new AppError(`Ürün bulunamadı: ${item.productId}`, 404));
    }

    const itemTotal = Number(product.price) * (item.qty / 1000);
    subtotal += itemTotal;

    validatedItems.push({
      product: { connect: { id: product.id } },
      productName: product.name,
      qty: item.qty,
      unitPriceAtOrder: Number(product.price)
    });
  }

  const totalGrams = validatedItems.reduce((acc, item) => acc + item.qty, 0);
  if (totalGrams < 1000) {
    return next(new AppError('Minimum sipariş miktarı 1 KG olmalıdır', 400));
  }

  const deliveryFee = 0; // Or logic from BusinessSettings
  const total = subtotal + deliveryFee;

  const orderNumber = 'MDY-' + Date.now().toString().slice(-6);

  let customerId = null;
  if (user && user.role === 'CUSTOMER') {
    const customer = await prisma.customer.findUnique({ where: { userId: user.id } });
    if (customer) customerId = customer.id;
  }

  const newOrder = await prisma.order.create({
    data: {
      orderNumber,
      trackingToken: crypto.randomBytes(16).toString('hex'),
      customerId,
      guestName: user ? user.name : 'Misafir',
      guestPhone: phone,
      guestAddress: address,
      subtotal,
      deliveryFee,
      total,
      notes,
      items: {
        create: validatedItems
      },
      history: {
        create: {
          newStatus: 'RECEIVED',
          note: 'Sipariş alındı'
        }
      }
    },
    include: {
      items: true
    }
  });

  res.status(201).json({
    status: 'success',
    data: { order: newOrder }
  });
});

export const getMyOrders = catchAsync(async (req: any, res: Response, next: NextFunction) => {
  const customer = await prisma.customer.findUnique({ where: { userId: req.user.id } });
  if (!customer) return res.status(200).json({ status: 'success', data: { orders: [] } });

  const orders = await prisma.order.findMany({
    where: { customerId: customer.id, deletedAt: null },
    include: { items: true },
    orderBy: { createdAt: 'desc' }
  });

  res.status(200).json({ status: 'success', data: { orders } });
});

export const trackOrder = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const { trackingToken } = req.params;

  const order = await prisma.order.findUnique({
    where: { trackingToken },
    include: { items: true, history: { orderBy: { createdAt: 'asc' } }, courier: { select: { name: true } } }
  });

  if (!order) return next(new AppError('Sipariş bulunamadı', 404));

  res.status(200).json({ status: 'success', data: { order } });
});
