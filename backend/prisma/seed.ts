import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // 1.7: Şifreler hardcoded değil — env'den okunuyor
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const courierPassword = process.env.SEED_COURIER_PASSWORD;

  if (!adminPassword) {
    throw new Error('SEED_ADMIN_PASSWORD env değişkeni tanımlı değil. Seed çalıştırılamıyor.');
  }
  if (!courierPassword) {
    throw new Error('SEED_COURIER_PASSWORD env değişkeni tanımlı değil. Seed çalıştırılamıyor.');
  }

  // 1. Admin Kullanıcı
  const hashedAdminPass = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.user.upsert({
    where: { email: 'ntasyagan01@gmail.com' },
    update: { password: hashedAdminPass }, // Şifreyi güncelle
    create: {
      email: 'ntasyagan01@gmail.com',
      password: hashedAdminPass,
      role: 'ADMIN',
      name: 'Super Admin',
    },
  });
  console.log('Admin oluşturuldu:', admin.email);

  // 2. Örnek Kurye
  const hashedCourierPass = await bcrypt.hash(courierPassword, 12);
  const courier = await prisma.user.upsert({
    where: { email: 'kurye1@midyevim.com' },
    update: {},
    create: {
      email: 'kurye1@midyevim.com',
      password: hashedCourierPass,
      role: 'COURIER',
      name: 'Ahmet Yılmaz',
    },
  });
  console.log('Kurye oluşturuldu:', courier.email);

  // 3. Ürünler (sadece Midye Dolma)
  const existingProducts = await prisma.product.count();
  if (existingProducts === 0) {
    const products = [
      {
        name: 'Acılı Midye Dolma',
        slug: 'acili-midye-dolma',
        category: 'Midye',
        desc: 'Özel acı soslu Ege midyesi',
        price: 350,
        oldPrice: 400,
        unit: 'kg',
        img: '/uploads/acili_midye_dolma.jpg',
        isNew: true,
        isFeatured: true,
        stock: 50000, // 50 KG
        sortOrder: 1,
      },
      {
        name: 'Klasik Midye Dolma',
        slug: 'klasik-midye-dolma',
        category: 'Midye',
        desc: 'Klasik baharatlı İzmir midyesi',
        price: 300,
        unit: 'kg',
        img: '/uploads/klasik_midye_dolma.jpg',
        isFeatured: true,
        stock: 75000, // 75 KG
        sortOrder: 2,
      }
    ];

    for (const p of products) {
      await prisma.product.create({ data: p });
    }
    console.log(`${products.length} ürün oluşturuldu.`);
  } else {
    console.log(`Ürünler zaten mevcut (${existingProducts} adet), atlanıyor.`);
  }

  // 4. Default Business Settings
  await prisma.businessSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      storeOpen: true,
      minimumOrderGrams: 1000,
      closeZoneDeliveryFee: 0,
      mediumZoneDeliveryFee: 50,
      estimatedDeliveryMinutes: 45
    }
  });
  console.log('Business settings oluşturuldu.');

  console.log('Seed tamamlandı.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
