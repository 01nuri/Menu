import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';

const router = Router();

// GET /api/v1/products — Public, pagination destekli
router.get('/', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
    const skip = (page - 1) * limit;
    const category = req.query.category as string | undefined;

    const where = category ? { category, isActive: true } : { isActive: true };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    const formattedProducts = products.map(p => ({
      ...p,
      price: Number(p.price),
      oldPrice: p.oldPrice ? Number(p.oldPrice) : null
    }));

    res.json({
      success: true,
      data: { products: formattedProducts, total, page, limit, totalPages: Math.ceil(total / limit) }
    });
  } catch (error) {
    logger.error('Products fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ürünler getirilemedi' } });
  }
});

// GET /api/v1/products/:slugOrId — Public
router.get('/:slugOrId', async (req, res) => {
  try {
    const { slugOrId } = req.params;
    const product = await prisma.product.findFirst({
      where: {
        OR: [
          { id: slugOrId },
          { slug: slugOrId }
        ],
        isActive: true
      }
    });

    if (!product) {
      return res.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Ürün bulunamadı' } });
    }

    res.json({
      success: true,
      data: {
        product: {
          ...product,
          price: Number(product.price),
          oldPrice: product.oldPrice ? Number(product.oldPrice) : null
        }
      }
    });
  } catch (error) {
    logger.error('Product fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ürün getirilemedi' } });
  }
});

export default router;
