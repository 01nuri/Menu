'use client';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { io, Socket } from 'socket.io-client';

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') || 'https://api.midyevim.com';

export default function CourierDashboard() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyOrders();

    if ('geolocation' in navigator) {
      const watchId = navigator.geolocation.watchPosition(
        (position) => updateLocation(position.coords.latitude, position.coords.longitude),
        (error) => console.error('Konum alınamadı:', error),
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
      );

      // Socket.io for Courier
      const socket: Socket = io(API_BASE, { withCredentials: true, path: '/socket.io' });

      socket.on('connect', () => {
        // Fetch current user details to get their ID for room joining
        api.get('/auth/me').then(user => {
          if (user && user.id) {
            socket.emit('join_courier', user.id);
          }
        }).catch(err => console.error('Could not fetch user for socket room', err));
      });

      socket.on('new_assigned_order', (order) => {
        try {
          const audio = new Audio('/notification.mp3');
          audio.play().catch(() => {});
        } catch (e) {}
        alert(`📦 YENİ SİPARİŞ ATANDI!\n\nSipariş No: #${order.orderNumber?.split('-')[2] || order.id.slice(0,8)}`);
        fetchMyOrders();
      });

      return () => {
        navigator.geolocation.clearWatch(watchId);
        socket.disconnect();
      };
    }
  }, []);

  const updateLocation = async (lat: number, lng: number) => {
    try { await api.post('/couriers/location', { lat, lng }); } catch (e) { }
  };

  const fetchMyOrders = async () => {
    setLoading(true);
    try {
      const data = await api.get('/orders');
      if (data && data.orders) setOrders(data.orders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (id: string, newStatus: string) => {
    try {
      await api.patch(`/orders/${id}/status`, { status: newStatus });
      fetchMyOrders();
    } catch (err: any) {
      alert(err.message || 'Durum güncellenemedi');
    }
  };

  const getStatusColor = (status: string) => {
    if (status === 'DELIVERED') return 'bg-green-500/20 text-green-400 border-green-500/30';
    if (status === 'OUT_FOR_DELIVERY' || status === 'ON_WAY') return 'bg-brand-ocean/20 text-brand-ocean border-brand-ocean/30';
    if (status === 'ARRIVED') return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    return 'bg-brand-amber/20 text-brand-amber border-brand-amber/30';
  };

  return (
    <div className="container mx-auto px-6 max-w-5xl py-12 relative z-10 min-h-[70vh]">
      <div className="absolute top-20 right-20 w-96 h-96 bg-brand-ocean/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <div className="flex items-center gap-4 mb-10">
        <div className="w-16 h-16 rounded-2xl bg-brand-ocean/20 text-brand-ocean flex items-center justify-center text-3xl shadow-lg border border-brand-ocean/30">
          <i className="fa-solid fa-motorcycle"></i>
        </div>
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-white">Kurye Paneli</h1>
          <p className="text-text-muted">Aktif teslimatlarınızı buradan yönetin</p>
        </div>
      </div>

      <div className="glass-panel p-6 md:p-8 rounded-3xl">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-3">
            <i className="fa-solid fa-list-check text-brand-ocean"></i> Atanmış Siparişlerim
          </h2>
          <button onClick={fetchMyOrders} className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors" title="Yenile">
            <i className={`fa-solid fa-rotate-right ${loading ? 'animate-spin text-brand-ocean' : 'text-text-muted'}`}></i>
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center p-12">
            <div className="w-8 h-8 border-4 border-brand-ocean border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center p-12 border border-dashed border-white/10 rounded-2xl">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl text-text-muted">
              <i className="fa-solid fa-box-open"></i>
            </div>
            <p className="text-lg text-text-muted">Şu an size atanmış aktif bir sipariş bulunmuyor.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {orders.map(order => (
              <div key={order.id} className="bg-bg-dark rounded-2xl border border-white/10 overflow-hidden hover:border-brand-ocean/30 transition-colors shadow-lg">
                <div className="p-6 border-b border-white/5 flex flex-wrap justify-between items-start gap-4">
                  <div>
                    <div className="text-text-muted text-sm mb-1">Sipariş No</div>
                    <h3 className="text-xl font-bold font-mono text-white">#{order.orderNumber?.split('-')[2] || order.id.slice(0, 8)}</h3>
                    <div className="text-brand-amber font-black text-xl mt-2">{order.total.toFixed(2)} ₺</div>
                  </div>
                  <div className={`px-4 py-2 rounded-full text-sm font-bold uppercase tracking-wider border ${getStatusColor(order.status)}`}>
                    {order.status === 'OUT_FOR_DELIVERY' || order.status === 'ON_WAY' ? 'Yolda' :
                     order.status === 'ARRIVED' ? 'Adrese Ulaşıldı' :
                     order.status === 'DELIVERED' ? 'Teslim Edildi' :
                     order.status === 'RECEIVED' ? 'Hazırlanıyor' : order.status}
                  </div>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h4 className="font-bold text-white mb-2 flex items-center gap-2"><i className="fa-solid fa-user text-brand-ocean"></i> Müşteri Bilgileri</h4>
                    <div className="bg-bg-deep p-4 rounded-xl border border-white/5">
                      <div className="mb-2"><span className="text-text-muted text-sm block">Ad Soyad</span><span className="font-semibold">{order.guestName}</span></div>
                      <div className="mb-2">
                        <span className="text-text-muted text-sm block">Telefon</span>
                        <a href={`tel:${order.guestPhone}`} className="font-semibold text-brand-ocean hover:underline inline-flex items-center gap-2">
                          {order.guestPhone} <i className="fa-solid fa-phone text-xs"></i>
                        </a>
                      </div>
                      <div className="mb-3">
                        <span className="text-text-muted text-sm block">Adres</span>
                        <span className="font-medium text-sm leading-relaxed block mt-1">{order.guestAddress}</span>
                      </div>
                      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.guestAddress || '')}`} target="_blank" rel="noreferrer" className="w-full py-2 bg-brand-ocean/10 text-brand-ocean rounded-lg text-sm font-bold flex items-center justify-center gap-2 hover:bg-brand-ocean/20 transition-colors">
                        <i className="fa-solid fa-location-arrow"></i> Navigasyon Başlat
                      </a>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-bold text-white mb-2 flex items-center gap-2"><i className="fa-solid fa-basket-shopping text-brand-amber"></i> Sipariş İçeriği</h4>
                    <div className="bg-bg-deep p-4 rounded-xl border border-white/5 h-full">
                      <ul className="space-y-2">
                        {order.items.map((item: any) => (
                          <li key={item.id} className="flex items-center gap-3 text-sm">
                            <div className="w-1.5 h-1.5 rounded-full bg-brand-amber"></div>
                            <span className="font-bold text-white">{item.qty}</span>
                            <span className="text-text-muted">{item.productName}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-4 pt-4 border-t border-white/5 text-sm font-bold flex justify-between">
                        <span className="text-text-muted">Ödeme Tipi</span>
                        <span className={order.paymentMethod === 'CASH_ON_DELIVERY' ? 'text-green-500' : 'text-brand-ocean'}>
                          {order.paymentMethod === 'CASH_ON_DELIVERY' ? 'Nakit / Kapıda Ödeme' : 'Online Ödendi'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-bg-deep border-t border-white/5">
                  <div className="flex flex-wrap gap-4">
                    {['WAITING_FOR_COURIER', 'PREPARING', 'RECEIVED', 'ASSIGNED'].includes(order.status) && (
                      <button onClick={() => updateOrderStatus(order.id, 'ON_WAY')} className="flex-1 py-3 px-4 rounded-xl bg-brand-ocean text-white font-bold hover:bg-blue-600 transition-colors shadow-[0_0_15px_rgba(14,165,233,0.3)] flex justify-center items-center gap-2">
                        <i className="fa-solid fa-motorcycle"></i> Yola Çıktım
                      </button>
                    )}
                    {(order.status === 'OUT_FOR_DELIVERY' || order.status === 'ON_WAY') && (
                      <button onClick={() => updateOrderStatus(order.id, 'ARRIVED')} className="flex-1 py-3 px-4 rounded-xl bg-purple-500 text-white font-bold hover:bg-purple-600 transition-colors shadow-[0_0_15px_rgba(168,85,247,0.3)] flex justify-center items-center gap-2">
                        <i className="fa-solid fa-location-dot"></i> Adrese Ulaştım
                      </button>
                    )}
                    {order.status === 'ARRIVED' && (
                      <>
                        <button onClick={() => updateOrderStatus(order.id, 'DELIVERED')} className="flex-2 py-3 px-4 rounded-xl bg-green-500 text-white font-bold hover:bg-green-600 transition-colors shadow-[0_0_15px_rgba(34,197,94,0.3)] flex justify-center items-center gap-2">
                          <i className="fa-solid fa-check-double"></i> Teslim Edildi
                        </button>
                        <button onClick={() => updateOrderStatus(order.id, 'CUSTOMER_NOT_FOUND')} className="flex-1 py-3 px-4 rounded-xl bg-danger/20 text-danger border border-danger/30 font-bold hover:bg-danger/30 transition-colors flex justify-center items-center gap-2">
                          <i className="fa-solid fa-user-xmark"></i> Müşteri Yok
                        </button>
                      </>
                    )}
                    {order.status === 'DELIVERED' && (
                      <div className="flex-1 py-3 px-4 rounded-xl bg-white/5 text-text-muted font-bold text-center border border-white/10 flex justify-center items-center gap-2">
                        <i className="fa-solid fa-check"></i> Teslimat Tamamlandı
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
