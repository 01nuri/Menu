import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { catchAsync } from '../utils/catchAsync';

const prisma = new PrismaClient();

export const getAllProducts = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const products = await prisma.product.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: { createdAt: 'desc' }
  });

  const formattedProducts = products.map(p => ({
    ...p,
    price: Number(p.price),
    oldPrice: p.oldPrice ? Number(p.oldPrice) : null
  }));

  res.status(200).json({
    status: 'success',
    results: formattedProducts.length,
    data: { products: formattedProducts }
  });
});

export const getProduct = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id, deletedAt: null }
  });

  if (!product) {
    return res.status(404).json({ status: 'fail', message: 'Ürün bulunamadı' });
  }

  res.status(200).json({
    status: 'success',
    data: {
      product: {
        ...product,
        price: Number(product.price),
        oldPrice: product.oldPrice ? Number(product.oldPrice) : null
      }
    }
  });
});
