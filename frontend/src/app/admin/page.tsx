'use client';
import { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { io, Socket } from 'socket.io-client';

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') || 'https://api.midyevim.com';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'addProduct' | 'couriers' | 'customers'>('dashboard');
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Product form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Midye');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('100');
  const [unit, setUnit] = useState('Adet');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formLoading, setFormLoading] = useState(false);

  // Couriers state
  const [couriers, setCouriers] = useState<any[]>([]);
  const [courierName, setCourierName] = useState('');
  const [courierEmail, setCourierEmail] = useState('');
  const [courierPassword, setCourierPassword] = useState('');

  // Orders state
  const [orders, setOrders] = useState<any[]>([]);

  // Customers state
  const [customers, setCustomers] = useState<any[]>([]);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      fetchDashboard();
    } else if (activeTab === 'couriers') {
      fetchCouriers();
    } else if (activeTab === 'orders') {
      fetchOrders();
      fetchCouriers();
    } else if (activeTab === 'customers') {
      fetchCustomers();
    }
  }, [activeTab]);

  useEffect(() => {
    // Socket.io Real-Time connection for Admin
    const socket: Socket = io(API_BASE, { withCredentials: true });

    socket.on('connect', () => {
      console.log('Admin socket connected');
      // Request joining admin room. Backend allows it if role is admin (or we can just broadcast generally if admin is logged in)
      socket.emit('join_admin');
    });

    socket.on('new_order', (newOrder: any) => {
      console.log('New order received via Socket.IO!', newOrder);
      // Play a sound or alert
      try {
        const audio = new Audio('/notification.mp3'); // Optional sound
        audio.play().catch(() => {});
      } catch (e) {}

      alert(`🔔 YENİ SİPARİŞ GELDİ!\n\nSipariş No: #${newOrder.orderNumber?.split('-')[2] || newOrder.id.slice(0, 8)}\nMüşteri: ${newOrder.guestName}\nTutar: ${newOrder.total} ₺`);

      // Refresh the lists
      if (activeTab === 'orders') fetchOrders();
      if (activeTab === 'dashboard') fetchDashboard();
    });

    socket.on('order_status_updated', (order: any) => {
      console.log('Order status updated!', order);
      if (activeTab === 'orders') fetchOrders();
      if (activeTab === 'dashboard') fetchDashboard();
    });

    return () => {
      socket.disconnect();
    };
  }, [activeTab]);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const data = await api.get('/admin/dashboard');
      setDashboardData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOrders = async () => {
    try {
      const data = await api.get('/orders');
      if (data && data.orders) setOrders(data.orders);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCouriers = async () => {
    try {
      const data = await api.get('/admin/couriers');
      setCouriers(data.couriers || data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAssignCourier = async (orderId: string, courierId: string) => {
    if (!courierId) return;
    try {
      await api.patch(`/orders/${orderId}/assign`, { courierId });
      alert('Kurye başarıyla atandı');
      fetchOrders();
    } catch (err: any) {
      alert(err.message || 'Kurye atanamadı');
    }
  };

  const fetchCustomers = async () => {
    try {
      const data = await api.get('/admin/customers');
      setCustomers(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('category', category);
    formData.append('desc', desc);
    formData.append('price', price);
    formData.append('stock', stock);
    formData.append('unit', unit);
    if (file) formData.append('image', file);

    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.midyevim.com/api/v1';
      const token = document.cookie.split('; ').find(row => row.startsWith('accessToken='))?.split('=')[1];

      const response = await fetch(`${API_URL}/admin/products`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) throw new Error('Ürün eklenemedi');
      alert('Ürün başarıyla eklendi!');

      setName(''); setDesc(''); setPrice(''); setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      alert(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleAddCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/couriers', { name: courierName, email: courierEmail, password: courierPassword });
      alert('Kurye başarıyla oluşturuldu!');
      setCourierName(''); setCourierEmail(''); setCourierPassword('');
      fetchCouriers();
    } catch (err: any) {
      alert(err.message || 'Kurye oluşturulamadı');
    }
  };

  const toggleCourierStatus = async (id: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'ACTIVE' ? 'PASSIVE' : 'ACTIVE';
      await api.patch(`/admin/couriers/${id}/status`, { status: newStatus });
      fetchCouriers();
    } catch (err: any) {
      alert(err.message || 'Durum güncellenemedi');
    }
  };

  return (
    <div className="container mx-auto px-6 max-w-7xl py-12 relative z-10">
      <div className="absolute top-20 left-20 w-96 h-96 bg-brand-ocean/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <div className="flex justify-between items-center mb-12">
        <h1 className="text-4xl md:text-5xl font-black text-white">Yönetim Paneli</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-3">
          <div className="glass-panel p-4 rounded-3xl sticky top-32 flex flex-col gap-2">
            {[
              { id: 'dashboard', icon: 'fa-chart-pie', label: 'Gösterge Paneli' },
              { id: 'orders', icon: 'fa-list-check', label: 'Siparişler' },
              { id: 'addProduct', icon: 'fa-plus', label: 'Ürün Ekle' },
              { id: 'couriers', icon: 'fa-motorcycle', label: 'Kuryeler' },
              { id: 'customers', icon: 'fa-users', label: 'Müşteriler' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full text-left px-6 py-4 rounded-2xl font-semibold transition-all flex items-center gap-3 ${
                  activeTab === tab.id
                  ? 'bg-brand-ocean/20 text-brand-ocean border border-brand-ocean/30 shadow-[0_0_15px_rgba(14,165,233,0.15)]'
                  : 'text-text-muted hover:bg-white/5 hover:text-white'
                }`}
              >
                <i className={`fa-solid ${tab.icon} w-5`}></i> {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-9">
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold mb-6">Genel Durum</h2>
              {loading ? (
                <div className="flex justify-center p-12"><div className="w-8 h-8 border-4 border-brand-ocean border-t-transparent rounded-full animate-spin"></div></div>
              ) : dashboardData ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="glass-panel p-6 rounded-3xl border-t-4 border-t-blue-500 relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-blue-500/10 rounded-full blur-xl"></div>
                    <p className="text-text-muted text-sm font-medium mb-2">Bugünkü Siparişler</p>
                    <h2 className="text-4xl font-black text-white">{dashboardData.todayOrders}</h2>
                  </div>
                  <div className="glass-panel p-6 rounded-3xl border-t-4 border-t-green-500 relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-green-500/10 rounded-full blur-xl"></div>
                    <p className="text-text-muted text-sm font-medium mb-2">Toplam Ciro (Bugün)</p>
                    <h2 className="text-4xl font-black text-green-400">{dashboardData.totalRevenue?.toFixed(2) || '0.00'} ₺</h2>
                  </div>
                  <div className="glass-panel p-6 rounded-3xl border-t-4 border-t-brand-amber relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-brand-amber/10 rounded-full blur-xl"></div>
                    <p className="text-text-muted text-sm font-medium mb-2">Bekleyen Siparişler</p>
                    <h2 className="text-4xl font-black text-brand-amber">{dashboardData.pendingOrders}</h2>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-danger/10 border border-danger/20 text-danger rounded-xl">Veri alınamadı.</div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="glass-panel rounded-3xl p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Sipariş Yönetimi</h2>
                <div className="px-3 py-1 bg-white/10 rounded-lg text-sm">{orders.length} Sipariş</div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-text-muted text-sm uppercase tracking-wider">
                      <th className="p-4 font-semibold">Sipariş No</th>
                      <th className="p-4 font-semibold">Müşteri</th>
                      <th className="p-4 font-semibold">Tutar</th>
                      <th className="p-4 font-semibold">Durum</th>
                      <th className="p-4 font-semibold">Tarih</th>
                      <th className="p-4 font-semibold">Atama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {orders.map(o => (
                      <tr key={o.id} className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-mono font-bold">#{o.orderNumber?.split('-')[2] || o.id.slice(0, 8)}</td>
                        <td className="p-4">{o.guestName}</td>
                        <td className="p-4 font-bold text-brand-amber">{o.total.toFixed(2)} ₺</td>
                        <td className="p-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                            o.status === 'DELIVERED' ? 'bg-green-500/20 text-green-400' :
                            o.status === 'ON_WAY' ? 'bg-brand-ocean/20 text-brand-ocean' :
                            o.status === 'CANCELLED' ? 'bg-danger/20 text-danger' : 'bg-brand-amber/20 text-brand-amber'
                          }`}>
                            {o.status}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-text-muted">{new Date(o.createdAt).toLocaleString('tr-TR', {dateStyle:'short', timeStyle:'short'})}</td>
                        <td className="p-4">
                          {['RECEIVED', 'PREPARING'].includes(o.status) ? (
                            <select
                              onChange={(e) => handleAssignCourier(o.id, e.target.value)}
                              className="bg-bg-deep border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-ocean"
                              defaultValue=""
                            >
                              <option value="" disabled>Kurye Ata</option>
                              {couriers.filter(c => c.status === 'ACTIVE').map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          ) : o.courier ? (
                            <div className="flex items-center gap-2 text-sm text-brand-ocean font-medium">
                              <i className="fa-solid fa-motorcycle"></i> {o.courier.name}
                            </div>
                          ) : <span className="text-text-muted text-sm">-</span>}
                        </td>
                      </tr>
                    ))}
                    {orders.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-text-muted">Kayıtlı sipariş bulunmuyor.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'addProduct' && (
            <div className="glass-panel rounded-3xl p-8">
              <h2 className="text-2xl font-bold mb-8 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-ocean/20 text-brand-ocean flex items-center justify-center"><i className="fa-solid fa-plus"></i></div>
                Yeni Ürün Ekle
              </h2>

              <form onSubmit={handleAddProduct} className="flex flex-col gap-6 max-w-3xl">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">Ürün Adı</label>
                    <input type="text" required value={name} onChange={e => setName(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">Kategori</label>
                    <select value={category} onChange={e => setCategory(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none transition-colors">
                      <option value="Midye">Midye</option>
                      <option value="İçecek">İçecek</option>
                      <option value="Tatlı">Tatlı</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-muted mb-2">Açıklama</label>
                  <textarea required value={desc} onChange={e => setDesc(e.target.value)} rows={3} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none transition-colors resize-none" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">Fiyat (₺)</label>
                    <input type="number" step="0.01" required value={price} onChange={e => setPrice(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">Stok (KG/Adet)</label>
                    <input type="number" required value={stock} onChange={e => setStock(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">Birim</label>
                    <input type="text" required value={unit} onChange={e => setUnit(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none transition-colors" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-muted mb-2">Ürün Görseli</label>
                  <input type="file" accept="image/*" ref={fileInputRef} onChange={e => setFile(e.target.files ? e.target.files[0] : null)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-ocean/20 file:text-brand-ocean hover:file:bg-brand-ocean/30 transition-colors" />
                </div>

                <div className="pt-4 mt-2 border-t border-white/10">
                  <button type="submit" className="btn-primary py-3 px-8" disabled={formLoading}>
                    {formLoading ? 'Ekleniyor...' : 'Ürünü Ekle'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'couriers' && (
            <div className="flex flex-col gap-8">
              <div className="glass-panel rounded-3xl p-8 border-t-4 border-t-brand-ocean">
                <h3 className="text-xl font-bold mb-6">Yeni Kurye Hesabı Oluştur</h3>
                <form onSubmit={handleAddCourier} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">Ad Soyad</label>
                    <input type="text" required value={courierName} onChange={e => setCourierName(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">E-posta</label>
                    <input type="email" required value={courierEmail} onChange={e => setCourierEmail(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-muted mb-2">Şifre</label>
                    <input type="password" required value={courierPassword} onChange={e => setCourierPassword(e.target.value)} className="w-full bg-bg-dark border border-white/10 rounded-xl px-4 py-3 focus:border-brand-ocean focus:outline-none" />
                  </div>
                  <button type="submit" className="btn-primary py-3 px-6 h-[50px]">Oluştur</button>
                </form>
              </div>

              <div className="glass-panel rounded-3xl p-6">
                <h3 className="text-xl font-bold mb-6">Kayıtlı Kuryeler</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-text-muted text-sm uppercase tracking-wider">
                        <th className="p-4 font-semibold">Ad Soyad</th>
                        <th className="p-4 font-semibold">E-posta</th>
                        <th className="p-4 font-semibold">Durum</th>
                        <th className="p-4 font-semibold">Kayıt Tarihi</th>
                        <th className="p-4 font-semibold">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {couriers.map(c => (
                        <tr key={c.id} className="hover:bg-white/5 transition-colors">
                          <td className="p-4 font-medium">{c.name}</td>
                          <td className="p-4 text-text-muted">{c.email}</td>
                          <td className="p-4">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${c.status === 'ACTIVE' ? 'bg-green-500/20 text-green-400' : 'bg-white/10 text-text-muted'}`}>
                              {c.status === 'ACTIVE' ? 'Aktif' : 'Pasif'}
                            </span>
                          </td>
                          <td className="p-4 text-sm text-text-muted">{new Date(c.createdAt).toLocaleDateString('tr-TR')}</td>
                          <td className="p-4">
                            <button onClick={() => toggleCourierStatus(c.id, c.status)} className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${c.status === 'ACTIVE' ? 'bg-danger/20 text-danger hover:bg-danger hover:text-white' : 'bg-green-500/20 text-green-400 hover:bg-green-500 hover:text-white'}`}>
                              {c.status === 'ACTIVE' ? 'Pasife Al' : 'Aktifleştir'}
                            </button>
                          </td>
                        </tr>
                      ))}
                      {couriers.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-text-muted">Kayıtlı kurye bulunmuyor.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'customers' && (
            <div className="glass-panel rounded-3xl p-6">
              <h2 className="text-2xl font-bold mb-6">Müşteri Listesi</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-text-muted text-sm uppercase tracking-wider">
                      <th className="p-4 font-semibold">Ad Soyad</th>
                      <th className="p-4 font-semibold">Telefon</th>
                      <th className="p-4 font-semibold">Açık Adres</th>
                      <th className="p-4 font-semibold">Sipariş Sayısı</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {customers.map(c => (
                      <tr key={c.id} className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-medium">{c.customerName}</td>
                        <td className="p-4 font-mono text-sm">{c.phone}</td>
                        <td className="p-4 text-sm text-text-muted max-w-[300px] truncate">{c.address}</td>
                        <td className="p-4">
                          <span className="w-8 h-8 rounded-full bg-brand-ocean/20 text-brand-ocean flex items-center justify-center font-bold">
                            {c.orderCount}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {customers.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-text-muted">Kayıtlı müşteri bulunmuyor.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
