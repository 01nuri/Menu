'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function AccountPage() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchOrders();
    }
  }, [isAuthenticated]);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/customer/orders');
      setOrders(res.orders || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="container mx-auto px-6 max-w-7xl py-24 min-h-[60vh] flex justify-center items-center">
        <div className="w-16 h-16 border-4 border-brand-amber border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 max-w-7xl py-12 relative z-10">
      <div className="absolute top-20 right-20 w-96 h-96 bg-brand-amber/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <h1 className="text-4xl md:text-5xl font-black mb-12">Hesabım</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-4">
          <div className="glass-panel p-8 rounded-3xl sticky top-32 text-center">
            <div className="w-24 h-24 rounded-full bg-brand-amber/10 text-brand-amber flex items-center justify-center text-4xl mx-auto mb-6 border border-brand-amber/20 shadow-lg">
              <i className="fa-solid fa-user"></i>
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">{user?.name}</h3>
            <p className="text-text-muted mb-8">{user?.email}</p>

            <div className="h-px w-full bg-white/10 mb-8"></div>

            <button
              onClick={logout}
              className="w-full py-4 px-6 rounded-xl border border-danger/20 text-danger hover:bg-danger hover:text-white transition-colors flex items-center justify-center gap-2 font-medium"
            >
              <i className="fa-solid fa-sign-out-alt"></i> Çıkış Yap
            </button>
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold">Sipariş Geçmişim</h2>
            <div className="text-text-muted bg-white/5 px-4 py-2 rounded-full text-sm">
              <i className="fa-solid fa-box mr-2"></i> {orders.length} Sipariş
            </div>
          </div>

          {loading ? (
             <div className="flex justify-center p-12">
               <div className="w-8 h-8 border-4 border-brand-amber border-t-transparent rounded-full animate-spin"></div>
             </div>
          ) : orders.length === 0 ? (
            <div className="glass-panel p-16 text-center rounded-3xl">
              <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl text-text-muted">
                <i className="fa-solid fa-box-open"></i>
              </div>
              <p className="text-xl text-white mb-6">Henüz siparişiniz bulunmuyor.</p>
              <Link href="/products" className="btn-primary py-3 px-8 inline-block">Sipariş Ver</Link>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {orders.map(order => (
                <div key={order.id} className="glass-panel p-6 md:p-8 rounded-3xl border-l-4 border-l-brand-amber hover:-translate-y-1 transition-transform duration-300">
                  <div className="flex flex-wrap justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6 mb-6">
                    <div>
                      <div className="text-text-muted text-sm mb-1">Sipariş Numarası</div>
                      <strong className="text-xl font-black text-white">#{order.orderNumber.split('-')[2] || order.orderNumber.substring(0,8)}</strong>
                      <div className="text-text-muted text-sm mt-2">
                        <i className="fa-regular fa-calendar mr-2"></i>
                        {new Date(order.createdAt).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>
                    <div>
                      <span className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider ${
                        order.status === 'DELIVERED' ? 'bg-green-500/20 text-green-400 border border-green-500/20' :
                        order.status === 'CANCELLED' ? 'bg-danger/20 text-danger border border-danger/20' : 'bg-brand-amber/20 text-brand-amber border border-brand-amber/20'
                      }`}>
                        {order.status === 'RECEIVED' ? 'Hazırlanıyor' :
                         order.status === 'ON_WAY' ? 'Yolda' :
                         order.status === 'DELIVERED' ? 'Teslim Edildi' :
                         order.status === 'CANCELLED' ? 'İptal Edildi' : order.status}
                      </span>
                    </div>
                  </div>

                  <div className="mb-6 space-y-4">
                    {order.items.map((item: any) => (
                      <div key={item.id} className="flex justify-between items-center text-sm md:text-base">
                        <div className="flex items-center gap-3">
                          <div className="w-2 h-2 rounded-full bg-brand-ocean"></div>
                          <span className="text-white">{item.qty} {item.productName}</span>
                        </div>
                        <span className="text-text-muted">{(item.unitPriceAtOrder * item.qty).toFixed(2)} ₺</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-between items-center bg-bg-dark/50 p-4 rounded-xl border border-white/5">
                    <div>
                      <div className="text-text-muted text-sm">Toplam Tutar</div>
                      <div className="text-2xl font-black text-brand-amber">{order.total.toFixed(2)} ₺</div>
                    </div>

                    <Link href={`/track?code=${order.trackingToken}`} className="btn-primary py-2 px-6">
                      <i className="fa-solid fa-location-dot mr-2"></i> Takip Et
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
