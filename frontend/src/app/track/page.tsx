'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { io, Socket } from 'socket.io-client';
import dynamic from 'next/dynamic';

const TrackingMap = dynamic(() => import('@/components/Map'), { ssr: false });

function TrackContent() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get('code');

  const [tokenInput, setTokenInput] = useState(tokenFromUrl || '');
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [courierLocation, setCourierLocation] = useState<{lat: number, lng: number} | null>(null);
  const [eta, setEta] = useState<{distance: string, time: string} | null>(null);

  useEffect(() => {
    if (tokenFromUrl) {
      handleSearch(tokenFromUrl);
    }
  }, [tokenFromUrl]);

  useEffect(() => {
    let socket: Socket;
    if (order && (order.status === 'ON_WAY' || order.status === 'OUT_FOR_DELIVERY')) {
      const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') || 'https://api.midyevim.com';
      socket = io(SOCKET_URL, {
        path: '/socket.io',
        transports: ['websocket']
      });

      socket.on('connect', () => {
        socket.emit('joinOrder', order.trackingToken);
      });

      socket.on('courierLocationUpdate', (data) => {
        setCourierLocation({ lat: data.lat, lng: data.lng });
      });

      socket.on('order_status_updated', (updatedOrder) => {
        setOrder(updatedOrder);
        // If delivered or cancelled, you can do something extra here if you want.
      });
    }

    return () => {
      if (socket) socket.disconnect();
    };
  }, [order]);

  const handleSearch = async (codeToSearch: string) => {
    if (!codeToSearch) return;
    setLoading(true);
    setError('');

    try {
      const data = await api.get(`/orders/track/${codeToSearch}`);
      setOrder(data.order);
      if (data.courierLocation) {
        setCourierLocation(data.courierLocation);
      }
    } catch (err: any) {
      setError(err.message || 'Sipariş bulunamadı.');
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  const getStatusInfo = (status: string) => {
    switch(status) {
      case 'RECEIVED': return { icon: 'fa-clock', color: 'text-brand-amber', bg: 'bg-brand-amber/20', text: 'Hazırlanıyor' };
      case 'ON_WAY':
      case 'OUT_FOR_DELIVERY': return { icon: 'fa-motorcycle', color: 'text-brand-ocean', bg: 'bg-brand-ocean/20', text: 'Yolda' };
      case 'DELIVERED': return { icon: 'fa-check', color: 'text-green-500', bg: 'bg-green-500/20', text: 'Teslim Edildi' };
      case 'CANCELLED': return { icon: 'fa-times', color: 'text-danger', bg: 'bg-danger/20', text: 'İptal Edildi' };
      default: return { icon: 'fa-circle-dot', color: 'text-white', bg: 'bg-white/10', text: status };
    }
  };

  const isTrackingActive = order?.status === 'ON_WAY' || order?.status === 'OUT_FOR_DELIVERY';

  return (
    <div className="container mx-auto px-6 max-w-7xl py-12 relative z-10">
      <div className="absolute top-0 right-0 w-96 h-96 bg-brand-ocean/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-black mb-4">Sipariş Takibi</h1>
        <p className="text-text-muted text-lg">Sipariş durumunuzu ve kuryenizi canlı olarak izleyin.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-4">
          <div className="glass-panel p-8 rounded-3xl sticky top-32">
            <h4 className="text-xl font-bold mb-6 flex items-center gap-2">
              <i className="fa-solid fa-magnifying-glass text-brand-ocean"></i> Sorgula
            </h4>

            <div className="flex flex-col gap-4">
              <input
                type="text"
                value={tokenInput}
                onChange={e => setTokenInput(e.target.value)}
                placeholder="Takip Kodu (Örn: MDY-1A2B)"
                className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-ocean transition-colors"
                onKeyDown={e => e.key === 'Enter' && handleSearch(tokenInput)}
              />
              <button className="btn-primary py-3 w-full" onClick={() => handleSearch(tokenInput)} disabled={loading}>
                {loading ? 'Bulunuyor...' : 'Siparişi Bul'}
              </button>
            </div>

            {error && (
              <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-sm flex gap-3 items-start mt-6">
                <i className="fa-solid fa-circle-exclamation mt-1"></i>
                <span>{error}</span>
              </div>
            )}

            {order && (
              <div className="mt-8 border-t border-white/10 pt-8">
                <div className="flex items-center gap-4 mb-6">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl ${getStatusInfo(order.status).bg} ${getStatusInfo(order.status).color}`}>
                    <i className={`fa-solid ${getStatusInfo(order.status).icon}`}></i>
                  </div>
                  <div>
                    <div className="text-text-muted text-sm">Sipariş Durumu</div>
                    <div className={`text-lg font-bold ${getStatusInfo(order.status).color}`}>{getStatusInfo(order.status).text}</div>
                  </div>
                </div>

                {eta && isTrackingActive && (
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="bg-bg-dark border border-white/5 p-4 rounded-2xl flex flex-col items-center justify-center text-center">
                      <i className="fa-solid fa-stopwatch text-2xl text-brand-amber mb-2"></i>
                      <div className="text-xs text-text-muted uppercase tracking-wider mb-1">Tahmini Süre</div>
                      <div className="text-xl font-bold">{eta.time}</div>
                    </div>
                    <div className="bg-bg-dark border border-white/5 p-4 rounded-2xl flex flex-col items-center justify-center text-center">
                      <i className="fa-solid fa-route text-2xl text-brand-ocean mb-2"></i>
                      <div className="text-xs text-text-muted uppercase tracking-wider mb-1">Kalan Mesafe</div>
                      <div className="text-xl font-bold">{eta.distance}</div>
                    </div>
                  </div>
                )}

                <div className="bg-bg-dark/50 rounded-xl p-4 border border-white/5 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-text-muted">Müşteri</span>
                    <span className="font-semibold">{order.guestName || order.customer?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-muted">Tarih</span>
                    <span className="font-semibold">{new Date(order.createdAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-3 mt-3">
                    <span className="text-text-muted">Tutar</span>
                    <span className="font-bold text-brand-amber">{order.total.toFixed(2)} ₺</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="glass-panel p-2 rounded-3xl h-[500px] md:h-[650px] relative overflow-hidden flex flex-col">
            <div className="p-6 pb-4 border-b border-white/10 flex justify-between items-center bg-bg-deep rounded-t-3xl">
              <div>
                <h4 className="text-xl font-bold">Canlı Kurye Haritası</h4>
                <p className="text-sm text-text-muted mt-1">
                  {isTrackingActive
                    ? 'Kuryeniz yolda, konumu canlı olarak güncellenmektedir.'
                    : 'Harita takibi kurye yola çıktığında aktif olur.'}
                </p>
              </div>
              {isTrackingActive && (
                <div className="flex items-center gap-2 px-3 py-1 bg-green-500/20 text-green-500 rounded-full text-xs font-bold animate-pulse">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div> CANLI
                </div>
              )}
            </div>

            <div className="flex-1 relative bg-bg-dark rounded-b-3xl overflow-hidden">
              {isTrackingActive ? (
                <TrackingMap
                  courierLocation={courierLocation}
                  customerAddress={order?.guestAddress}
                  onEtaCalculated={(distanceText, durationText) => setEta({ distance: distanceText, time: durationText })}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 z-10">
                  <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center text-4xl text-text-muted mb-6 shadow-inner">
                    <i className="fa-solid fa-map-location-dot"></i>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Harita Aktif Değil</h3>
                  <p className="text-text-muted max-w-sm">Kuryeniz siparişinizi teslim almak üzere yola çıktığında canlı takip haritası bu alanda görünecektir.</p>
                </div>
              )}

              {/* Decorative map pattern background when offline */}
              {!isTrackingActive && (
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'1\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")' }}></div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={
      <div className="container mx-auto px-6 py-24 min-h-[60vh] flex justify-center items-center">
        <div className="w-16 h-16 border-4 border-brand-ocean border-t-transparent rounded-full animate-spin"></div>
      </div>
    }>
      <TrackContent />
    </Suspense>
  );
}
