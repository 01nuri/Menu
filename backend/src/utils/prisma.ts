import { PrismaClient } from '@prisma/client';

// 2.5: Production'da sadece warn+error logla, dev'de tüm sorgular
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'production'
    ? ['warn', 'error']
    : ['query', 'info', 'warn', 'error'],
});
