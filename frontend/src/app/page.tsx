'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

interface Product {
  id: string;
  name: string;
  price: number;
  img: string;
}

export default function Home() {
  const [heroKg, setHeroKg] = useState(1.0);
  const [product, setProduct] = useState<Product | null>(null);
  const { addToCart } = useCart();
  const router = useRouter();

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await api.get('/products');
        if (res.products && res.products.length > 0) {
          setProduct(res.products[0]);
        }
      } catch (err) {
        console.error('Failed to fetch products', err);
      }
    };
    fetchProduct();
  }, []);

  const handleHeroKgChange = (delta: number) => {
    const newKg = heroKg + delta;
    if (newKg >= 1.0) {
      setHeroKg(newKg);
    }
  };

  const addHeroToCart = () => {
    if (!product) {
      alert("Ürün bilgisi yüklenemedi, lütfen tekrar deneyin.");
      return;
    }

    addToCart({
      productId: product.id,
      name: product.name,
      price: product.price,
      img: product.img || '/midye.jpg',
      qty: heroKg
    });
    router.push('/cart');
  };

  return (
    <>
      <section className="container mx-auto px-6 max-w-7xl relative">
        <div className="absolute top-20 left-10 w-72 h-72 bg-brand-amber/20 rounded-full blur-[100px] pointer-events-none -z-10"></div>
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-brand-ocean/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

        <div className="glass-panel rounded-[2.5rem] overflow-hidden p-8 md:p-16 mb-20 relative border-white/5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

            <div className="order-2 lg:order-1 z-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-amber/10 text-brand-amber font-semibold text-sm mb-8 border border-brand-amber/20">
                <i className="fa-solid fa-star text-xs"></i>
                <span>İzmir'in En Çok Tercih Edileni</span>
              </div>

              <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-[1.1] mb-6">
                Denizden<br/>
                Sıcak Çekim<br/>
                <span className="text-gradient">Gurme Midye</span>
              </h1>

              <p className="text-lg md:text-xl text-text-muted mb-10 max-w-lg leading-relaxed">
                Özel baharat harmanımız ve taze günlük midyelerimizle hazırlanan eşsiz Ege lezzeti.
                Sıcak, limonlu ve tam kıvamında.
              </p>

              <div className="flex flex-wrap items-center gap-6">
                <Link href="/products" className="btn-primary px-8 py-4 text-lg">
                  Tüm Ürünler <i className="fa-solid fa-arrow-right ml-2"></i>
                </Link>
                <div className="flex items-center gap-4 bg-white/5 px-6 py-4 rounded-xl border border-white/10">
                  <div className="w-12 h-12 rounded-full bg-brand-ocean/20 flex items-center justify-center text-brand-ocean text-xl">
                    <i className="fa-solid fa-fish-fins"></i>
                  </div>
                  <div>
                    <div className="font-bold text-white leading-tight">Günlük</div>
                    <div className="text-sm text-text-muted">Taze Üretim</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="order-1 lg:order-2 relative flex justify-center z-10">
              <div className="relative anim-float">
                <Image
                  src="/midye_hero.jpg"
                  width={600}
                  height={600}
                  className="rounded-full w-[300px] h-[300px] md:w-[450px] md:h-[450px] object-cover shadow-[0_0_50px_rgba(0,0,0,0.5)] border-4 border-white/10"
                  alt="Premium Midye"
                  priority
                />

                {/* Hero Quick Add Card */}
                <div className="absolute -bottom-10 -left-4 md:-left-12 glass-card p-6 w-[280px] md:w-[320px] shadow-2xl">
                  <div className="flex items-center gap-2 text-brand-amber text-sm font-bold mb-3">
                    <i className="fa-solid fa-fire"></i> En Çok Tercih Edilen
                  </div>
                  <div className="flex justify-between items-end mb-5">
                    <h4 className="font-bold text-lg leading-tight text-white">{product?.name || "İzmir Midye Dolma"}</h4>
                    <div className="text-right">
                      <div className="text-xl font-black text-brand-amber">{product?.price || 350}₺</div>
                      <div className="text-xs text-text-muted">/ kilogram</div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="flex flex-1 bg-bg-dark rounded-xl border border-white/10 p-1">
                      <button className="flex-1 text-text-muted hover:text-white transition-colors" onClick={() => handleHeroKgChange(-0.5)}>-</button>
                      <span className="flex-2 flex items-center justify-center font-bold text-white px-2">{heroKg.toFixed(1)} KG</span>
                      <button className="flex-1 text-text-muted hover:text-white transition-colors" onClick={() => handleHeroKgChange(0.5)}>+</button>
                    </div>
                    <button className="btn-primary flex-1 py-2" onClick={addHeroToCart} disabled={!product}>
                      <i className="fa-solid fa-cart-plus"></i> Ekle
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 max-w-7xl mb-24 relative z-20">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="glass-panel rounded-2xl p-8 text-center border-t-2 border-t-brand-amber/50 hover:-translate-y-2 transition-transform duration-300">
            <h2 className="text-4xl md:text-5xl font-black text-brand-amber mb-2">2000+</h2>
            <p className="text-text-muted font-medium">Mutlu Müşteri Yorumu</p>
          </div>
          <div className="glass-panel rounded-2xl p-8 text-center border-t-2 border-t-brand-ocean/50 hover:-translate-y-2 transition-transform duration-300">
            <h2 className="text-4xl md:text-5xl font-black text-brand-ocean mb-2">25dk</h2>
            <p className="text-text-muted font-medium">Ortalama Teslimat Süresi</p>
          </div>
          <div className="glass-panel rounded-2xl p-8 text-center border-t-2 border-t-green-500/50 hover:-translate-y-2 transition-transform duration-300">
            <h2 className="text-4xl md:text-5xl font-black text-green-500 mb-2">100%</h2>
            <p className="text-text-muted font-medium">Günlük Taze Üretim</p>
          </div>
          <div className="glass-panel rounded-2xl p-8 text-center border-t-2 border-t-purple-500/50 hover:-translate-y-2 transition-transform duration-300">
            <h2 className="text-4xl md:text-5xl font-black text-purple-500 mb-2">4.9</h2>
            <p className="text-text-muted font-medium">Google İşletme Puanı</p>
          </div>
        </div>
      </section>
    </>
  );
}
