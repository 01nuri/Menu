import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

interface JwtPayload {
  userId: string;
  role: 'ADMIN' | 'COURIER' | 'CUSTOMER';
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies?.accessToken;
    if (!token) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Yetkisiz erişim. Token bulunamadı.' } });
    }

    // 2.3: Fallback kaldırıldı — JWT_SECRET'in varlığı server.ts başlangıcında garanti edildi
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
    req.user = decoded;
    next();
  } catch (error) {
    logger.warn('Token doğrulama hatası:', error);
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz veya süresi dolmuş token.' } });
  }
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'ADMIN') {
    return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Bu işlem için admin yetkisi gerekiyor.' } });
  }
  next();
};

export const requireCourier = (req: Request, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'COURIER' && req.user?.role !== 'ADMIN') {
    return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Bu işlem için kurye yetkisi gerekiyor.' } });
  }
  next();
};
