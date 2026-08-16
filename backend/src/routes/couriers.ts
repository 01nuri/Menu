import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { verifyCsrfToken } from '../middleware/csrf';
import { authenticate, requireCourier } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { updateCourierLocationSchema } from '../utils/schemas';
import { logger } from '../utils/logger';
import { redisSet } from '../utils/redis';
import { getIO } from '../websockets';

const router = Router();

// POST /api/v1/couriers/location — Sadece aktif kurye kendi konumunu günceller
router.post(
  '/location',
  authenticate,
  requireCourier,
  verifyCsrfToken,
  validate(updateCourierLocationSchema),
  async (req, res) => {
    const { lat, lng } = req.body;
    const courierId = req.user?.userId;

    if (!courierId) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Kurye kimliği bulunamadı' } });
    }

    const locationData = JSON.stringify({ lat, lng, lastUpdated: new Date().toISOString() });

    // TTL: 120 saniye — 2 dakika güncelleme olmazsa "çevrimdışı" sayılır
    await redisSet(`courier:${courierId}:location`, locationData, 120);

    // Socket.io ile canlı yayın yap
    try {
      const io = getIO();
      // Kuryenin aktif siparişlerini bul
      const activeOrders = await prisma.order.findMany({
        where: {
          courierId,
          status: { in: ['OUT_FOR_DELIVERY', 'ON_WAY'] }
        },
        select: { trackingToken: true }
      });

      activeOrders.forEach(order => {
        io.to(order.trackingToken).emit('courierLocationUpdate', { lat, lng, timestamp: new Date() });
      });
    } catch (e) {
      logger.error('Socket emit hatası:', e);
    }

    logger.info(`Kurye ${courierId} konumunu güncelledi: (${lat}, ${lng})`);
    res.json({ success: true, data: { message: 'Konum güncellendi' } });
  }
);

export default router;
