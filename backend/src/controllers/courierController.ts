import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';

const prisma = new PrismaClient();

export const getActiveOrders = catchAsync(async (req: any, res: Response, next: NextFunction) => {
  const courierId = req.user.id;

  const orders = await prisma.order.findMany({
    where: {
      courierId,
      status: { in: ['COURIER_ASSIGNED', 'ON_THE_WAY', 'NEARBY'] },
      deletedAt: null
    },
    include: { items: true }
  });

  res.status(200).json({ status: 'success', data: { orders } });
});

export const updateOrderStatus = catchAsync(async (req: any, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { status, note } = req.body;
  const courierId = req.user.id;

  const order = await prisma.order.findUnique({ where: { id, courierId } });
  if (!order) return next(new AppError('Bu sipariş size ait değil veya bulunamadı', 404));

  const updatedOrder = await prisma.order.update({
    where: { id },
    data: { status }
  });

  await prisma.orderHistory.create({
    data: {
      orderId: id,
      oldStatus: order.status,
      newStatus: status,
      changedById: courierId,
      note: note || 'Kurye tarafından güncellendi'
    }
  });

  res.status(200).json({ status: 'success', data: { order: updatedOrder } });
});

export const updateLocation = catchAsync(async (req: any, res: Response, next: NextFunction) => {
  const { latitude, longitude } = req.body;
  const courierId = req.user.id;

  await prisma.courierLocation.upsert({
    where: { courierId },
    update: { latitude, longitude, lastUpdated: new Date() },
    create: { courierId, latitude, longitude }
  });

  res.status(200).json({ status: 'success' });
});
