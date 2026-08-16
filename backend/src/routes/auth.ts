import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { globalLimiter, loginLimiter, registerLimiter, refreshLimiter } from '../middleware/rateLimiter';
import { prisma } from '../utils/prisma';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { loginSchema, registerSchema } from '../utils/schemas';
import { generateCsrfToken } from '../middleware/csrf';
import { logger } from '../utils/logger';
import { sendSMS } from '../services/smsService';
import { sendEmail } from '../services/emailService';

const router = Router();

// Use limiters from rateLimiter.ts

// CSRF Token Endpoint
router.get('/csrf-token', generateCsrfToken);

// 2.4: Refresh Token Endpoint
router.post('/refresh', refreshLimiter, async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({ error: 'Refresh token bulunamadı' });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as { userId: string };

    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || user.status !== 'ACTIVE') {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz token' } });
    }

    // Hash the received refresh token to find it in the DB
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const session = await prisma.refreshSession.findFirst({
      where: { userId: user.id, tokenHash, revokedAt: null, expiresAt: { gt: new Date() } }
    });

    if (!session) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz veya süresi dolmuş refresh token' } });
    }

    // Yeni access token üret
    const accessToken = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: '15m' }
    );

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });

    res.json({ success: true, data: { message: 'Token yenilendi' } });
  } catch (error) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz veya süresi dolmuş refresh token' } });
  }
});

// Register Endpoint — Müşteri Kaydı
router.post('/register', registerLimiter, validate(registerSchema), async (req, res) => {
  const { name, email, password, phone } = req.body;

  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    const existingCustomer = await prisma.customer.findUnique({ where: { phone } });

    if (existingUser) {
      return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'Bu email adresi zaten kullanımda' } });
    }
    if (existingCustomer && existingCustomer.userId) {
      return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'Bu telefon numarası zaten kullanımda' } });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: { name, email, password: hashedPassword, role: 'CUSTOMER' }
      });

      if (existingCustomer) {
        await tx.customer.update({
          where: { phone },
          data: { userId: newUser.id, name }
        });
      } else {
        await tx.customer.create({
          data: { name, phone, userId: newUser.id }
        });
      }

      return newUser;
    });

    const accessToken = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: '15m' }
    );
    const refreshToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_REFRESH_SECRET!,
      { expiresIn: '7d' }
    );

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await prisma.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ip: req.ip || req.socket.remoteAddress,
        userAgent: req.headers['user-agent']
      }
    });

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', accessToken, { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 15 * 60 * 1000 });
    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });

    logger.info(`Yeni müşteri kayıt oldu: ${email}`);
    res.status(201).json({ success: true, data: { message: 'Kayıt başarılı', user: { id: user.id, name: user.name, email: user.email, role: user.role } } });
  } catch (error) {
    logger.error('Register error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Kayıt oluşturulamadı' } });
  }
});

// Login Endpoint — 2.2: Rate limit + hesap kilitleme + OTP
router.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz email veya şifre' } });
    }

    // Hesap kilitli mi kontrol et
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingMs = user.lockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60000);
      return res.status(423).json({
        success: false, error: { code: 'LOCKED', message: `Hesabınız geçici olarak kilitlendi. ${remainingMin} dakika sonra tekrar deneyin.` }
      });
    }

    const isValid = await bcrypt.compare(password, user.password);

    if (!isValid) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const updateData: any = { failedLoginAttempts: attempts };

      if (attempts >= 5) {
        updateData.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        logger.warn(`Hesap kilitlendi: ${email} (${attempts} başarısız deneme)`);
      }

      await prisma.user.update({ where: { id: user.id }, data: updateData });
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz email veya şifre' } });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Hesabınız aktif değil' } });
    }

    // Başarılı girişte sayacı sıfırla
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    // Check trusted device
    const trustedDeviceCookie = req.cookies?.trustedDevice;
    let isTrusted = false;
    if (trustedDeviceCookie) {
      const deviceHash = crypto.createHash('sha256').update(trustedDeviceCookie).digest('hex');
      const trustedRecord = await prisma.trustedDevice.findFirst({
        where: { userId: user.id, deviceHash, expiresAt: { gt: new Date() } }
      });
      if (trustedRecord) {
        isTrusted = true;
      }
    }

    if (isTrusted) {
      // Doğrudan giriş
      const accessToken = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '15m' });
      const refreshToken = jwt.sign({ userId: user.id }, process.env.JWT_REFRESH_SECRET!, { expiresIn: '7d' });
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      await prisma.refreshSession.create({
        data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), ip: req.ip || req.socket.remoteAddress, userAgent: req.headers['user-agent'] }
      });

      const isProd = process.env.NODE_ENV === 'production';
      res.cookie('accessToken', accessToken, { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 15 * 60 * 1000 });
      res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
      await prisma.auditLog.create({ data: { action: 'USER_LOGIN', userId: user.id, details: 'Trusted Device Login' } });

      return res.json({ success: true, data: { message: 'Giriş başarılı', user: { id: user.id, name: user.name, email: user.email, role: user.role } } });
    }

    // OTP Gerekli -> Geçici Token Dön
    const verificationToken = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '10m' });

    // Check if user has phone (for customer) or is courier/admin
    const customer = await prisma.customer.findUnique({ where: { userId: user.id } });

    return res.json({
      success: true,
      data: {
        requiresVerification: true,
        verificationToken,
        hasPhone: !!customer?.phone,
        email: user.email,
        phone: customer?.phone || null
      }
    });

  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Sunucu hatası' } });
  }
});

// Resend Code
router.post('/resend-code', async (req, res) => {
  res.redirect(307, '/api/v1/auth/send-verification-code');
});
// Send Verification Code
router.post('/send-verification-code', async (req, res) => {
  const { verificationToken, method } = req.body; // method = 'SMS' | 'EMAIL'

  if (!verificationToken || !method || !['SMS', 'EMAIL'].includes(method)) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Geçersiz parametreler' } });
  }

  try {
    const decoded = jwt.verify(verificationToken, process.env.JWT_SECRET!) as { userId: string };
    const userId = decoded.userId;

    const user = await prisma.user.findUnique({ where: { id: userId }, include: { customer: true } });
    if (!user) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Kullanıcı bulunamadı' } });

    // Rate Limiting
    const now = new Date();
    const oneMinAgo = new Date(now.getTime() - 60 * 1000);
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const codesLastMin = await prisma.verificationCode.count({ where: { userId, createdAt: { gte: oneMinAgo } } });
    if (codesLastMin >= 3) {
      return res.status(429).json({ success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Çok fazla kod istediniz. Lütfen 1 dakika bekleyin.' } });
    }

    const codesLastHour = await prisma.verificationCode.count({ where: { userId, createdAt: { gte: oneHourAgo } } });
    if (codesLastHour >= 10) {
      return res.status(429).json({ success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Saatlik kod limitine ulaştınız. Lütfen daha sonra tekrar deneyin.' } });
    }

    // Generate 6 digit random code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = await bcrypt.hash(code, 12);
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes

    await prisma.verificationCode.create({
      data: { userId, codeHash, method, expiresAt }
    });

    if (method === 'SMS') {
      const phone = user.customer?.phone;
      if (!phone) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Sistemde kayıtlı telefon numaranız bulunmuyor' } });
      await sendSMS(phone, code);
    } else {
      await sendEmail(user.email, code);
    }

    res.json({ success: true, data: { message: 'Doğrulama kodu gönderildi' } });
  } catch (error) {
    logger.error('Send Verification error:', error);
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz token veya sunucu hatası' } });
  }
});

// Verify Code
router.post('/verify-code', async (req, res) => {
  const { verificationToken, code, rememberMe } = req.body;

  if (!verificationToken || !code) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Token ve kod gereklidir' } });
  }

  try {
    const decoded = jwt.verify(verificationToken, process.env.JWT_SECRET!) as { userId: string };
    const userId = decoded.userId;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Kullanıcı bulunamadı' } });

    // Check account lock
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingMs = user.lockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60000);
      return res.status(423).json({
        success: false, error: { code: 'LOCKED', message: `Hesabınız geçici olarak kilitlendi. ${remainingMin} dakika sonra tekrar deneyin.` }
      });
    }

    const verificationRecord = await prisma.verificationCode.findFirst({
      where: { userId, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' }
    });

    if (!verificationRecord) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Geçerli bir doğrulama kodu bulunamadı. Lütfen yeni kod isteyin.' } });
    }

    const isValid = await bcrypt.compare(code, verificationRecord.codeHash);

    if (!isValid) {
      // Increase verification attempts
      const newAttempts = verificationRecord.attempts + 1;
      await prisma.verificationCode.update({ where: { id: verificationRecord.id }, data: { attempts: newAttempts } });

      const userAttempts = (user.failedLoginAttempts || 0) + 1;
      const updateData: any = { failedLoginAttempts: userAttempts };

      if (userAttempts >= 5) {
        updateData.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        logger.warn(`Hesap kilitlendi (OTP): ${user.email} (${userAttempts} başarısız deneme)`);
      }
      await prisma.user.update({ where: { id: user.id }, data: updateData });

      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Geçersiz doğrulama kodu' } });
    }

    // Success! Mark code used
    await prisma.verificationCode.update({ where: { id: verificationRecord.id }, data: { usedAt: new Date() } });
    await prisma.user.update({ where: { id: user.id }, data: { failedLoginAttempts: 0, lockedUntil: null } });

    // Generate real tokens
    const accessToken = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '15m' });
    const refreshToken = jwt.sign({ userId: user.id }, process.env.JWT_REFRESH_SECRET!, { expiresIn: '7d' });
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    await prisma.refreshSession.create({
      data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), ip: req.ip || req.socket.remoteAddress, userAgent: req.headers['user-agent'] }
    });

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', accessToken, { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 15 * 60 * 1000 });
    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });

    if (rememberMe) {
      const deviceToken = crypto.randomBytes(32).toString('hex');
      const deviceHash = crypto.createHash('sha256').update(deviceToken).digest('hex');
      await prisma.trustedDevice.create({
        data: { userId: user.id, deviceHash, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), ip: req.ip, userAgent: req.headers['user-agent'] }
      });
      res.cookie('trustedDevice', deviceToken, { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: 30 * 24 * 60 * 60 * 1000 });
    }

    await prisma.auditLog.create({ data: { action: 'USER_LOGIN_VERIFIED', userId: user.id, details: `OTP via ${verificationRecord.method}` } });

    logger.info(`Kullanıcı 2FA ile giriş yaptı: ${user.email} (${user.role})`);
    res.json({
      success: true,
      data: {
        message: 'Giriş başarılı',
        user: { id: user.id, name: user.name, email: user.email, role: user.role }
      }
    });
  } catch (error) {
    logger.error('Verify code error:', error);
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz token veya sunucu hatası' } });
  }
});

// Forgot Password Request
router.post('/forgot-password-request', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'E-posta adresi gereklidir' } });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE') {
      // Return a generic success to prevent email enumeration, but internally do nothing.
      // But for better UX let's return error if user not found, depending on security requirements. Let's return error.
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Bu e-posta adresine ait hesap bulunamadı' } });
    }

    const verificationToken = jwt.sign({ userId: user.id, role: user.role, type: 'FORGOT_PASSWORD' }, process.env.JWT_SECRET!, { expiresIn: '10m' });
    const customer = await prisma.customer.findUnique({ where: { userId: user.id } });

    return res.json({
      success: true,
      data: {
        requiresVerification: true,
        verificationToken,
        hasPhone: !!customer?.phone,
        email: user.email,
        phone: customer?.phone || null
      }
    });
  } catch (error) {
    logger.error('Forgot password request error:', error);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Sunucu hatası' } });
  }
});

// Forgot Password Reset
router.post('/forgot-password-reset', async (req, res) => {
  const { verificationToken, code, newPassword } = req.body;

  if (!verificationToken || !code || !newPassword) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Token, kod ve yeni şifre gereklidir' } });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Yeni şifre en az 6 karakter olmalıdır' } });
  }

  try {
    const decoded = jwt.verify(verificationToken, process.env.JWT_SECRET!) as { userId: string, type?: string };
    if (decoded.type !== 'FORGOT_PASSWORD') {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Geçersiz token türü' } });
    }
    const userId = decoded.userId;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Kullanıcı bulunamadı' } });

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingMs = user.lockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60000);
      return res.status(423).json({
        success: false, error: { code: 'LOCKED', message: `Hesabınız geçici olarak kilitlendi. ${remainingMin} dakika sonra tekrar deneyin.` }
      });
    }

    const verificationRecord = await prisma.verificationCode.findFirst({
      where: { userId, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' }
    });

    if (!verificationRecord) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Geçerli bir doğrulama kodu bulunamadı. Lütfen yeni kod isteyin.' } });
    }

    const isValid = await bcrypt.compare(code, verificationRecord.codeHash);

    if (!isValid) {
      const newAttempts = verificationRecord.attempts + 1;
      await prisma.verificationCode.update({ where: { id: verificationRecord.id }, data: { attempts: newAttempts } });

      const userAttempts = (user.failedLoginAttempts || 0) + 1;
      const updateData: any = { failedLoginAttempts: userAttempts };

      if (userAttempts >= 5) {
        updateData.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await prisma.user.update({ where: { id: user.id }, data: updateData });

      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Geçersiz doğrulama kodu' } });
    }

    // Success! Update password and clear sessions
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.verificationCode.update({ where: { id: verificationRecord.id }, data: { usedAt: new Date() } });
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword, failedLoginAttempts: 0, lockedUntil: null }
    });

    // Revoke all existing refresh sessions
    await prisma.refreshSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() }
    });

    await prisma.auditLog.create({ data: { action: 'USER_PASSWORD_RESET', userId: user.id, details: 'Password reset via OTP' } });
    logger.info(`Kullanıcı şifresini sıfırladı: ${user.email}`);

    res.json({
      success: true,
      data: { message: 'Şifreniz başarıyla güncellendi' }
    });
  } catch (error) {
    logger.error('Reset password error:', error);
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Geçersiz token veya sunucu hatası' } });
  }
});

// Logout
router.post('/logout', async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (refreshToken) {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await prisma.refreshSession.updateMany({
      where: { tokenHash },
      data: { revokedAt: new Date() }
    });
  }

  res.clearCookie('accessToken');
  res.clearCookie('refreshToken');
  res.json({ success: true, data: { message: 'Çıkış yapıldı' } });
});

// /me — Mevcut kullanıcı bilgisi (frontend oturum kontrolü için)
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, name: true, email: true, role: true, status: true },
    });
    if (!user) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Kullanıcı bulunamadı' } });
    res.json({ success: true, data: user }); // Directly pass user in data, so api.ts returns user directly
  } catch (error) {
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Sunucu hatası' } });
  }
});

export default router;
