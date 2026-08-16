import { z } from 'zod';

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Geçerli bir email giriniz'),
    password: z.string().min(6, 'Şifre en az 6 karakter olmalıdır')
  })
});

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'İsim en az 2 karakter olmalıdır'),
    email: z.string().email('Geçerli bir email giriniz'),
    password: z.string().min(6, 'Şifre en az 6 karakter olmalıdır'),
    phone: z.string().min(10, 'Geçerli bir telefon numarası giriniz')
  })
});

// 1.3: price ve total kaldırıldı — backend DB'den hesaplar
export const createOrderSchema = z.object({
  body: z.object({
    customerName: z.string().min(2, 'İsim en az 2 karakter olmalıdır'),
    address: z.string().min(10, 'Lütfen geçerli bir adres giriniz'),
    district: z.string().min(2, 'İlçe gereklidir'),
    phone: z.string().optional(),
    items: z.array(
      z.object({
        productId: z.string().min(1, 'Geçersiz ürün ID'),
        qty: z.number().positive('Miktar pozitif olmalıdır')
        // price burada YOK — sunucu DB'den alır
      })
    ).min(1, 'Sepet boş olamaz')
  })
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    status: z.enum(['RECEIVED', 'PREPARING', 'WAITING_FOR_COURIER', 'ASSIGNED', 'OUT_FOR_DELIVERY', 'ARRIVED', 'DELIVERED', 'CUSTOMER_NOT_FOUND', 'CANCELLED']),
    note: z.string().optional()
  }),
  params: z.object({
    id: z.string()
  })
});

export const updateCourierLocationSchema = z.object({
  body: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180)
  })
});

// 2.1: Ürün CRUD şemaları
export const createProductSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Ürün adı en az 2 karakter olmalıdır'),
    category: z.string().min(2, 'Kategori gereklidir'),
    desc: z.string().min(5, 'Açıklama en az 5 karakter olmalıdır'),
    price: z.number().positive('Fiyat pozitif olmalıdır'),
    oldPrice: z.number().positive().optional(),
    unit: z.string().min(1, 'Birim gereklidir'),
    img: z.string().url('Geçerli bir URL giriniz'),
    isNew: z.boolean().optional().default(false),
    discountText: z.string().optional(),
    rating: z.number().min(0).max(5).optional().default(4.8),
    stock: z.number().int().min(0, 'Stok sıfır veya pozitif olmalıdır').default(0)
  })
});

export const updateProductSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    category: z.string().min(2).optional(),
    desc: z.string().min(5).optional(),
    price: z.number().positive().optional(),
    oldPrice: z.number().positive().optional().nullable(),
    unit: z.string().min(1).optional(),
    img: z.string().url().optional(),
    isNew: z.boolean().optional(),
    discountText: z.string().optional().nullable(),
    rating: z.number().min(0).max(5).optional(),
    stock: z.number().int().min(0).optional()
  }),
  params: z.object({
    id: z.string()
  })
});

export const createCourierSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'İsim en az 2 karakter olmalıdır'),
    email: z.string().email('Geçerli bir email giriniz'),
    password: z.string().min(8, 'Şifre en az 8 karakter olmalıdır'),
    role: z.enum(['ADMIN', 'COURIER']).optional().default('COURIER')
  })
});

export const assignCourierSchema = z.object({
  body: z.object({
    courierId: z.string().min(1, 'Kurye ID gereklidir')
  }),
  params: z.object({
    id: z.string()
  })
});
