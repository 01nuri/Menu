import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = Router();

router.use(authenticate);

router.get('/profile', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: { customer: true }
    });

    if (!user) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Kullanıcı bulunamadı' } });

    res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        customerDetails: user.customer || null
      }
    });
  } catch (error) {
    logger.error('Customer profile fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Sunucu hatası' } });
  }
});

router.get('/orders', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: { customer: true }
    });

    if (!user || !user.customer) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Müşteri profili bulunamadı' } });
    }

    const orders = await prisma.order.findMany({
      where: { customerId: user.customer.id },
      orderBy: { createdAt: 'desc' },
      include: {
        items: { include: { product: { select: { name: true, img: true } } } },
        history: { orderBy: { createdAt: 'desc' } }
      }
    });

    res.json({ success: true, data: { orders } });
  } catch (error) {
    logger.error('Customer orders fetch error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Siparişler getirilemedi' } });
  }
});

export default router;
