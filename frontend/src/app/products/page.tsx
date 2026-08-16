'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import ProductCard from '@/components/ProductCard';

export default function ProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await api.get('/products');
        if (res.products && res.products.length > 0) {
          setProducts(res.products);
        }
      } catch (err: any) {
        setError(err.message || 'Ürünler yüklenemedi.');
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  if (loading) {
    return (
      <div className="container mx-auto px-6 max-w-7xl py-24 min-h-[60vh] flex justify-center items-center">
        <div className="w-16 h-16 border-4 border-brand-amber border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-6 max-w-7xl py-24 min-h-[60vh] flex justify-center items-center">
        <div className="glass-panel p-8 text-center text-red-400 border-red-500/20">
          <i className="fa-solid fa-circle-exclamation text-4xl mb-4"></i>
          <p className="text-lg">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 max-w-7xl py-12 relative z-10">
      <div className="absolute top-0 right-0 w-96 h-96 bg-brand-amber/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <div className="mb-12">
        <h1 className="text-4xl md:text-5xl font-black mb-4">Tüm Ürünlerimiz</h1>
        <p className="text-text-muted text-lg max-w-2xl">
          Ege'nin en taze günlük üretim zeytinyağlı midye dolmaları. İstediğiniz kilogramda hemen sipariş verin.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {products.map(product => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {products.length === 0 && (
        <div className="glass-panel text-center p-16 text-text-muted mt-12">
          <i className="fa-solid fa-basket-shopping text-4xl mb-4"></i>
          <p className="text-xl">Henüz ürün bulunmamaktadır.</p>
        </div>
      )}
    </div>
  );
}
