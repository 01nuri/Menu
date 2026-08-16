'use client';
import { useState } from 'react';
import Image from 'next/image';
import { useCart } from '@/context/CartContext';
import { api } from '@/lib/api';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function CartPage() {
  const { items, updateQuantity, removeFromCart, totalAmount, clearCart } = useCart();
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [district, setDistrict] = useState('konak');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setLoading(true);
    setError('');

    const totalQtyKg = items.filter(i => (i.unit || 'KG').toUpperCase() === 'KG').reduce((sum, i) => sum + i.qty, 0);
    if (totalQtyKg > 0 && totalQtyKg < 1.0) {
      setError('Minimum sipariş miktarı 1 KG olmalıdır.');
      setLoading(false);
      return;
    }

    try {
      const orderData = {
        customerName,
        phone,
        address,
        district,
        items: items.map(i => ({ productId: i.productId, qty: i.qty }))
      };

      const res = await api.post('/orders', orderData);
      clearCart();
      router.push('/track?code=' + res.order.trackingToken);
    } catch (err: any) {
      setError(err.message || 'Sipariş verilemedi.');
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-6 max-w-7xl py-24 min-h-[60vh] flex justify-center items-center">
        <div className="glass-panel p-16 text-center max-w-lg w-full">
          <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl text-text-muted">
            <i className="fa-solid fa-cart-shopping"></i>
          </div>
          <h3 className="text-3xl font-black text-white mb-4">Sepetiniz Boş</h3>
          <p className="text-text-muted mb-8">Ege'nin taze lezzetlerini hemen sepetinize ekleyin.</p>
          <Link href="/products" className="btn-primary py-4 px-8 w-full text-lg">Ürünlere Git</Link>
        </div>
      </div>
    );
  }

  const freeDeliveryDistricts = ['konak', 'alsancak', 'göztepe', 'karataş', 'güzelyalı', 'bayraklı', 'bornova'];
  const deliveryFee = freeDeliveryDistricts.includes(district) ? 0 : 50;
  const finalTotal = totalAmount + deliveryFee;

  return (
    <div className="container mx-auto px-6 max-w-7xl py-12 relative z-10">
      <div className="absolute top-20 left-20 w-96 h-96 bg-brand-ocean/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <h1 className="text-4xl md:text-5xl font-black mb-12">Sepetim & Sipariş</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-7">
          <div className="glass-panel p-6 md:p-8 rounded-3xl">
            <div className="flex flex-col gap-6">
              {items.map(item => (
                <div key={item.productId} className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-2xl bg-bg-dark/50 border border-white/5 hover:border-white/10 transition-colors">
                  <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 shadow-lg">
                    <Image src={item.img || '/midye_dolma_izmir.jpg'} alt={item.name} fill className="object-cover" />
                  </div>

                  <div className="flex-1 text-center sm:text-left">
                    <h4 className="text-xl font-bold text-white mb-1">{item.name}</h4>
                    <div className="text-brand-amber font-black text-lg">{item.price.toFixed(2)} ₺ <span className="text-xs text-text-muted">/ {item.unit || 'KG'}</span></div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex bg-bg-deep rounded-xl border border-white/10 p-1">
                      <button onClick={() => updateQuantity(item.productId, item.qty - ((item.unit || 'KG').toUpperCase() === 'KG' ? 0.5 : 1))} className="w-10 h-10 flex items-center justify-center text-text-muted hover:text-white transition-colors"><i className="fa-solid fa-minus"></i></button>
                      <span className="w-16 flex items-center justify-center font-bold text-white">{(item.unit || 'KG').toUpperCase() === 'KG' ? item.qty.toFixed(1) : item.qty} {item.unit || 'KG'}</span>
                      <button onClick={() => updateQuantity(item.productId, item.qty + ((item.unit || 'KG').toUpperCase() === 'KG' ? 0.5 : 1))} className="w-10 h-10 flex items-center justify-center text-text-muted hover:text-white transition-colors"><i className="fa-solid fa-plus"></i></button>
                    </div>
                    <button onClick={() => removeFromCart(item.productId)} className="w-10 h-10 rounded-xl bg-danger/10 text-danger hover:bg-danger hover:text-white transition-colors flex items-center justify-center">
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="glass-panel p-8 rounded-3xl sticky top-32 border-t-4 border-t-brand-amber">
            <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
              <i className="fa-solid fa-file-invoice text-brand-amber"></i> Sipariş Özeti
            </h3>

            <div className="flex justify-between items-center mb-4 text-text-muted">
              <span>Ara Toplam</span>
              <span className="font-semibold text-white">{totalAmount.toFixed(2)} ₺</span>
            </div>

            <div className="flex justify-between items-center mb-6 text-text-muted">
              <span>Teslimat Ücreti</span>
              {deliveryFee === 0 ? (
                <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs font-bold uppercase tracking-wider">Ücretsiz</span>
              ) : (
                <span className="font-semibold text-white">{deliveryFee.toFixed(2)} ₺</span>
              )}
            </div>

            <div className="h-px w-full bg-white/10 mb-6"></div>

            <div className="flex justify-between items-end mb-8">
              <span className="text-xl font-medium">Toplam</span>
              <span className="text-4xl font-black text-brand-amber">{finalTotal.toFixed(2)} ₺</span>
            </div>

            <form onSubmit={handleCheckout} className="flex flex-col gap-4">
              {error && (
                <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-sm flex gap-3 items-start">
                  <i className="fa-solid fa-circle-exclamation mt-1"></i>
                  <span>{error}</span>
                </div>
              )}

              <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm flex items-center gap-3 mb-2">
                <i className="fa-solid fa-money-bill-wave text-xl"></i>
                <span className="font-medium">Sadece Kapıda Nakit Ödeme alınmaktadır.</span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Ad Soyad"
                  required
                  className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-amber transition-colors"
                  value={customerName} onChange={e => setCustomerName(e.target.value)}
                />
                <input
                  type="tel"
                  placeholder="Telefon (Örn: 0555...)"
                  required
                  className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-amber transition-colors"
                  value={phone} onChange={e => setPhone(e.target.value)}
                />
              </div>

              <select
                required
                className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-amber transition-colors appearance-none"
                value={district} onChange={e => setDistrict(e.target.value)}
              >
                <optgroup label="Merkez (Ücretsiz Teslimat)" className="bg-bg-deep text-white">
                  <option value="konak">Konak</option>
                  <option value="alsancak">Alsancak</option>
                  <option value="göztepe">Göztepe</option>
                  <option value="karataş">Karataş</option>
                  <option value="güzelyalı">Güzelyalı</option>
                  <option value="bayraklı">Bayraklı</option>
                  <option value="bornova">Bornova</option>
                </optgroup>
                <optgroup label="Uzak Bölge (+50 TL)" className="bg-bg-deep text-white">
                  <option value="buca">Buca</option>
                  <option value="balçova">Balçova</option>
                  <option value="narlıdere">Narlıdere</option>
                  <option value="gaziemir">Gaziemir</option>
                  <option value="karşıyaka">Karşıyaka</option>
                </optgroup>
              </select>

              <textarea
                placeholder="Açık Adresiniz (Mahalle, Sokak, Bina No, Kat, Daire)"
                required
                rows={3}
                className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-amber transition-colors resize-none"
                value={address} onChange={e => setAddress(e.target.value)}
              />

              <button type="submit" className="btn-primary w-full py-4 text-lg mt-2 flex items-center justify-center gap-2" disabled={loading}>
                {loading ? (
                  <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> İşleniyor...</>
                ) : (
                  <>Siparişi Tamamla <i className="fa-solid fa-check"></i></>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
