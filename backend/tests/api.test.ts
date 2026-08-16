jest.mock('../src/utils/prisma', () => {
  const { mockDeep } = require('jest-mock-extended');
  return {
    prisma: mockDeep()
  };
});
jest.mock('uuid', () => ({ v4: () => '123456789' }));

import request from 'supertest';
process.env.JWT_SECRET = 'test'; process.env.JWT_REFRESH_SECRET = 'test';
import { app } from '../src/server';
import { prisma } from '../src/utils/prisma';

const prismaMock = prisma as any;

describe('Midyevim Backend API Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/health', () => {
    it('should return 200 and healthy status', async () => {
      prismaMock.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  describe('GET /api/v1/products', () => {
    it('should return a list of active products', async () => {
      prismaMock.product.findMany.mockResolvedValueOnce([
        {
          id: '1',
          name: 'Midye Dolma 1KG',
          slug: 'midye-1kg',
          category: 'midye',
          desc: 'Taze',
          price: 350 as any,
          oldPrice: null,
          unit: '1000g',
          img: 'img.jpg',
          isNew: false,
          isActive: true,
          isFeatured: true,
          sortOrder: 1,
          discountText: null,
          rating: 5 as any,
          stock: 10000,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null
        }
      ]);

      const res = await request(app).get('/api/v1/products');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.products.length).toBe(1);
      expect(res.body.data.products[0].name).toBe('Midye Dolma 1KG');
    });
  });
});
