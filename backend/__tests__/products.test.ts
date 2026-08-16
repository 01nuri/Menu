import request from 'supertest';
import express from 'express';
import productsRouter from '../src/routes/products';
import { prisma } from '../src/utils/prisma';

jest.mock('../src/utils/prisma', () => ({
  prisma: {
    product: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    }
  }
}));

const app = express();
app.use(express.json());
app.use('/api/v1/products', productsRouter);

describe('Products API', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should return a list of products', async () => {
    const mockProducts = [
      { id: '1', name: 'Midye', price: 300, oldPrice: null, stock: 1000, category: 'Midye', status: 'ACTIVE' }
    ];
    (prisma.product.findMany as jest.Mock).mockResolvedValue(mockProducts);
    (prisma.product.count as jest.Mock).mockResolvedValue(1);

    const res = await request(app).get('/api/v1/products');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.products).toEqual(mockProducts);
    expect(res.body.data.total).toBe(1);
    expect(prisma.product.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.product.count).toHaveBeenCalledTimes(1);
  });

  it('should return 404 for non-existent product', async () => {
    (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);

    const res = await request(app).get('/api/v1/products/invalid-id');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('PRODUCT_NOT_FOUND');
  });
});
