import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';
import crypto from 'crypto';

const prisma = new PrismaClient();

const signToken = (id: string, role: string) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'secret', {
    expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as jwt.SignOptions['expiresIn']
  });
};

const createSendToken = async (user: any, statusCode: number, req: Request, res: Response) => {
  const token = signToken(user.id, user.role);

  // Create Refresh Token
  const refreshToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

  await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    }
  });

  const cookieOptions = {
    expires: new Date(Date.now() + 15 * 60 * 1000), // 15 mins
    httpOnly: true,
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    sameSite: 'strict' as const
  };

  const refreshCookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true,
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    sameSite: 'strict' as const,
    path: '/api/auth/refresh'
  };

  res.cookie('accessToken', token, cookieOptions);
  res.cookie('refreshToken', refreshToken, refreshCookieOptions);

  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: { user }
  });
};

export const register = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password || !phone) {
    return next(new AppError('Lütfen tüm alanları doldurun', 400));
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return next(new AppError('Bu email adresi zaten kullanılıyor', 400));
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: 'CUSTOMER',
      customer: {
        create: { name, phone }
      }
    }
  });

  await createSendToken(user, 201, req, res);
});

export const login = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Email ve şifre gereklidir', 400));
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || user.deletedAt || !(await bcrypt.compare(password, user.password))) {
    return next(new AppError('Hatalı email veya şifre', 401));
  }

  if (user.status !== 'ACTIVE') {
    return next(new AppError('Hesabınız aktif değil', 403));
  }

  await createSendToken(user, 200, req, res);
});

export const logout = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const refreshToken = req.cookies.refreshToken;

  if (refreshToken) {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await prisma.refreshSession.updateMany({
      where: { tokenHash },
      data: { revokedAt: new Date() }
    });
  }

  res.cookie('accessToken', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true
  });
  res.cookie('refreshToken', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
    path: '/api/auth/refresh'
  });

  res.status(200).json({ status: 'success' });
});

export const getMe = catchAsync(async (req: any, res: Response, next: NextFunction) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, name: true, email: true, role: true, customer: { select: { phone: true } } }
  });

  const formattedUser = user ? { ...user, phone: user.customer?.phone } : null;

  res.status(200).json({
    status: 'success',
    data: { user: formattedUser }
  });
});
