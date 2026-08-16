'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/auth/register', { name, email, phone, password });
      // Redirect to login after successful registration
      router.push('/login');
    } catch (err: any) {
      setError(err.message || 'Kayıt olunamadı. Lütfen bilgilerinizi kontrol edin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-6 max-w-7xl py-12 relative z-10 min-h-[70vh] flex items-center justify-center">
      <div className="absolute top-20 right-1/4 w-96 h-96 bg-brand-ocean/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <div className="glass-panel p-8 md:p-12 rounded-3xl w-full max-w-md relative overflow-hidden border-t-4 border-t-brand-ocean shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-brand-ocean/10 text-brand-ocean rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 border border-brand-ocean/20">
            <i className="fa-solid fa-user-plus"></i>
          </div>
          <h2 className="text-3xl font-black text-white">Hesap Oluştur</h2>
          <p className="text-text-muted mt-2">Midyevim ailesine katılın.</p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-sm flex gap-3 items-start mb-6">
            <i className="fa-solid fa-circle-exclamation mt-1"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleRegister} className="flex flex-col gap-4">
          <div>
            <label className="block text-sm font-medium text-text-muted mb-2">Ad Soyad</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-muted">
                <i className="fa-regular fa-user"></i>
              </div>
              <input
                type="text"
                required
                className="w-full bg-bg-dark border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white focus:outline-none focus:border-brand-ocean transition-colors"
                placeholder="Örn: Ahmet Yılmaz"
                value={name} onChange={e => setName(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-muted mb-2">Telefon</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-muted">
                <i className="fa-solid fa-phone"></i>
              </div>
              <input
                type="tel"
                required
                className="w-full bg-bg-dark border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white focus:outline-none focus:border-brand-ocean transition-colors"
                placeholder="Örn: 05551234567"
                value={phone} onChange={e => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-muted mb-2">E-posta Adresi</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-muted">
                <i className="fa-regular fa-envelope"></i>
              </div>
              <input
                type="email"
                required
                className="w-full bg-bg-dark border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white focus:outline-none focus:border-brand-ocean transition-colors"
                placeholder="ornek@email.com"
                value={email} onChange={e => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-muted mb-2">Şifre</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-muted">
                <i className="fa-solid fa-lock"></i>
              </div>
              <input
                type="password"
                required
                className="w-full bg-bg-dark border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white focus:outline-none focus:border-brand-ocean transition-colors"
                placeholder="••••••••"
                value={password} onChange={e => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="relative overflow-hidden rounded-xl font-semibold flex items-center justify-center transition-all duration-300 active:scale-95 bg-gradient-to-r from-brand-ocean to-blue-600 text-white shadow-[0_0_20px_rgba(14,165,233,0.3)] hover:shadow-[0_0_30px_rgba(14,165,233,0.5)] w-full py-4 text-lg mt-4 gap-2" disabled={loading}>
            {loading ? (
              <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Kaydediliyor...</>
            ) : (
              <>Kayıt Ol <i className="fa-solid fa-arrow-right"></i></>
            )}
          </button>
        </form>

        <div className="mt-8 text-center text-sm text-text-muted">
          Zaten hesabınız var mı? <Link href="/login" className="text-brand-ocean font-semibold hover:underline ml-1">Giriş Yap</Link>
        </div>
      </div>
    </div>
  );
}
