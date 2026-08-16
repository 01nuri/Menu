'use client';
import { useCart } from '@/context/CartContext';
import Image from 'next/image';
import { useState } from 'react';

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    desc?: string;
    price: number;
    img: string;
    category?: string;
    unit?: string;
  };
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const isKG = (product.unit || 'KG').toUpperCase() === 'KG';
  const [qty, setQty] = useState(isKG ? 1.0 : 1);
  const step = isKG ? 0.5 : 1;

  const handleQtyChange = (delta: number) => {
    const newQty = qty + delta;
    if (newQty >= (isKG ? 0.5 : 1)) {
      setQty(newQty);
    }
  };

  const handleAdd = () => {
    addToCart({
      productId: product.id,
      name: product.name,
      price: product.price,
      img: product.img || '/midye_dolma_izmir.jpg',
      qty: qty,
      unit: product.unit || 'KG'
    });
  };

  return (
    <div className="glass-card flex flex-col h-full group">
      <div className="relative w-full h-56 md:h-64 rounded-t-2xl overflow-hidden bg-bg-deep border-b border-white/10">
        <Image
          src={product.img || '/midye_dolma_izmir.jpg'}
          alt={product.name}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-110"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        <div className="absolute top-4 right-4 bg-bg-dark/80 backdrop-blur-md px-3 py-1 rounded-full border border-white/10 text-brand-amber font-bold shadow-lg">
          {product.price}₺ <span className="text-xs text-text-muted">/ {product.unit || 'KG'}</span>
        </div>
      </div>

      <div className="p-6 flex flex-col flex-1">
        <h4 className="text-xl font-bold text-white mb-2 group-hover:text-brand-amber transition-colors">{product.name}</h4>
        <p className="text-text-muted text-sm mb-6 flex-1 line-clamp-2">
          {product.desc || 'Günlük taze üretim, özel baharatlı Midyevim lezzeti.'}
        </p>

        <div className="flex flex-col gap-4 mt-auto">
          <div className="flex bg-bg-dark rounded-xl border border-white/10 p-1">
            <button className="flex-1 text-text-muted hover:text-white transition-colors py-2" onClick={() => handleQtyChange(-step)}>
              <i className="fa-solid fa-minus"></i>
            </button>
            <div className="flex-2 flex items-center justify-center font-bold text-white px-4">
              {isKG ? qty.toFixed(1) : qty} {product.unit || 'KG'}
            </div>
            <button className="flex-1 text-text-muted hover:text-white transition-colors py-2" onClick={() => handleQtyChange(step)}>
              <i className="fa-solid fa-plus"></i>
            </button>
          </div>

          <button className="btn-primary w-full py-3" onClick={handleAdd}>
            <i className="fa-solid fa-cart-plus mr-2"></i> Sepete Ekle
          </button>
        </div>
      </div>
    </div>
  );
}
