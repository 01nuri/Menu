import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { catchAsync } from '../utils/catchAsync';

const prisma = new PrismaClient();

export const getDashboardStats = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todaysOrders = await prisma.order.findMany({
    where: { createdAt: { gte: today }, deletedAt: null }
  });

  const revenue = todaysOrders.reduce((sum, order) => sum + Number(order.total), 0);
  const orderCount = todaysOrders.length;

  const statusCounts = todaysOrders.reduce((acc: any, order) => {
    acc[order.status] = (acc[order.status] || 0) + 1;
    return acc;
  }, {});

  res.status(200).json({
    status: 'success',
    data: {
      stats: {
        revenue,
        orderCount,
        statusCounts
      }
    }
  });
});

export const getAllOrders = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const orders = await prisma.order.findMany({
    where: { deletedAt: null },
    include: { items: true, courier: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100 // limit for now
  });

  res.status(200).json({ status: 'success', data: { orders } });
});

export const updateOrderStatus = catchAsync(async (req: any, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { status, courierId } = req.body;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return res.status(404).json({ status: 'fail', message: 'Sipariş bulunamadı' });

  const updatedOrder = await prisma.order.update({
    where: { id },
    data: {
      status,
      ...(courierId && { courierId })
    }
  });

  await prisma.orderHistory.create({
    data: {
      orderId: id,
      oldStatus: order.status,
      newStatus: status,
      changedById: req.user.id,
      note: 'Admin tarafından güncellendi'
    }
  });

  res.status(200).json({ status: 'success', data: { order: updatedOrder } });
});
