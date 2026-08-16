import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

// Basit CSRF Token üretme fonksiyonu (cookie'ye yazılacak ve header'dan beklenecek)
export const generateCsrfToken = (req: Request, res: Response) => {
  const token = crypto.randomBytes(32).toString('hex');
  // Token cookie'ye SameSite=Lax olarak kaydedilir, Frontend bunu JS ile okuyamaz (HttpOnly değil, okumasına izin vermeliyiz ki header'a eklesin)
  // Veya Backend'de sadece state olarak tutup, frontend'e JSON ile dönebiliriz.
  // Modern yaklaşım: Token JSON olarak döner, Frontend bunu hafızada (memory) tutar ve isteklerinde x-csrf-token header ile yollar.
  // Çift doğrulama (Double Submit Cookie) için cookie'ye de yazabiliriz.
  res.cookie('csrfToken', token, {
    httpOnly: false, // Frontend JS ile okuyup header'a ekleyecek
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000,
  });
  return res.json({ csrfToken: token });
};

// İsteklerde CSRF token doğrulaması
export const verifyCsrfToken = (req: Request, res: Response, next: NextFunction) => {
  // GET, HEAD, OPTIONS istekleri CSRF'den muaf
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const headerToken = req.headers['x-csrf-token'];
  const cookieToken = req.cookies?.csrfToken;

  if (!headerToken || !cookieToken || headerToken !== cookieToken) {
    return res.status(403).json({ error: 'CSRF token doğrulaması başarısız.' });
  }

  // Ek Güvenlik: Origin / Referer kontrolü
  const origin = req.headers.origin;

  if (origin) {
    const isAllowed = origin === process.env.FRONTEND_URL ||
                      origin === 'https://midyevim.com' ||
                      origin === 'https://www.midyevim.com' ||
                      origin === 'http://localhost:3000';
    if (!isAllowed) {
       return res.status(403).json({ error: 'Geçersiz Origin.' });
    }
  }

  next();
};
