'use client';
import { useState, useRef, useEffect, KeyboardEvent, ClipboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Step 2 Data
  const [verificationToken, setVerificationToken] = useState('');
  const [hasPhone, setHasPhone] = useState(false);
  const [userPhone, setUserPhone] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [selectedMethod, setSelectedMethod] = useState<'SMS' | 'EMAIL' | null>(null);

  // Step 3 Data
  const [otp, setOtp] = useState<string[]>(Array(6).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [countdown, setCountdown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const router = useRouter();

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/forgot-password-request', { email });
      if (res?.requiresVerification) {
        setVerificationToken(res.verificationToken);
        setHasPhone(res.hasPhone);
        setUserPhone(res.phone || '');
        setUserEmail(res.email || email);
        setStep(2);
      }
    } catch (err: any) {
      setError(err.message || 'Bir hata oluştu. E-posta adresinizi kontrol edin.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendCode = async (method: 'SMS' | 'EMAIL') => {
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/send-verification-code', {
        verificationToken,
        method
      });
      setSelectedMethod(method);
      setCountdown(60);
      setStep(3);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      setError(err.message || 'Kod gönderilemedi.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    if (value.length > 1) {
      const pastedData = value.slice(0, 6).split('');
      for (let i = 0; i < pastedData.length; i++) {
        if (index + i < 6) newOtp[index + i] = pastedData[i];
      }
      setOtp(newOtp);
      const nextFocus = Math.min(index + pastedData.length, 5);
      inputRefs.current[nextFocus]?.focus();
    } else {
      newOtp[index] = value;
      setOtp(newOtp);
      if (value && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }
    }
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pastedData) {
      const newOtp = [...otp];
      for (let i = 0; i < pastedData.length; i++) {
        newOtp[i] = pastedData[i];
      }
      setOtp(newOtp);
      inputRefs.current[Math.min(pastedData.length, 5)]?.focus();
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length !== 6) {
      setError('Lütfen 6 haneli kodu eksiksiz girin.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Yeni şifreniz en az 6 karakter olmalıdır.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password-reset', {
        verificationToken,
        code,
        newPassword
      });
      setSuccess('Şifreniz başarıyla sıfırlandı. Lütfen yeni şifrenizle giriş yapın.');
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (err: any) {
      setError(err.message || 'Geçersiz doğrulama kodu veya sunucu hatası.');
      setOtp(Array(6).fill(''));
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-6 max-w-7xl py-16 relative z-10 min-h-[70vh] flex items-center justify-center">
      <div className="absolute top-20 right-1/4 w-96 h-96 bg-brand-amber/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <div className="glass-panel p-8 md:p-12 rounded-3xl w-full max-w-md relative overflow-hidden border-t-4 border-t-brand-amber shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-brand-amber/10 text-brand-amber rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 border border-brand-amber/20">
            {step === 1 && <i className="fa-solid fa-key"></i>}
            {step === 2 && <i className="fa-solid fa-shield-halved"></i>}
            {step === 3 && <i className="fa-solid fa-lock"></i>}
          </div>
          <h2 className="text-3xl font-black text-white">
            Şifremi Unuttum
          </h2>
          <p className="text-text-muted mt-2">
            {step === 1 && 'Şifrenizi sıfırlamak için kayıtlı e-posta adresinizi girin.'}
            {step === 2 && 'Güvenliğiniz için bir doğrulama yöntemi seçin.'}
            {step === 3 && `${selectedMethod === 'SMS' ? 'Telefonunuza' : 'E-posta adresinize'} gönderilen 6 haneli kodu ve yeni şifrenizi girin.`}
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-sm flex gap-3 items-start mb-6 animate-pulse">
            <i className="fa-solid fa-circle-exclamation mt-1"></i>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-4 rounded-xl bg-success/10 border border-success/20 text-success text-sm flex gap-3 items-start mb-6">
            <i className="fa-solid fa-check-circle mt-1"></i>
            <span>{success}</span>
          </div>
        )}

        {/* STEP 1: REQUEST */}
        {step === 1 && !success && (
          <form onSubmit={handleRequestSubmit} className="flex flex-col gap-5">
            <div>
              <label className="block text-sm font-medium text-text-muted mb-2">E-posta Adresi</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-muted">
                  <i className="fa-regular fa-envelope"></i>
                </div>
                <input
                  type="email"
                  required
                  className="w-full bg-bg-dark border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white focus:outline-none focus:border-brand-amber transition-colors"
                  placeholder="ornek@email.com"
                  value={email} onChange={e => setEmail(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="btn-primary w-full py-4 text-lg mt-4 flex justify-center items-center gap-2" disabled={loading}>
              {loading ? (
                <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Gönderiliyor...</>
              ) : (
                <>Devam Et <i className="fa-solid fa-arrow-right"></i></>
              )}
            </button>

            <Link href="/login" className="mt-2 text-sm text-center text-text-muted hover:text-white transition-colors block w-full">
              <i className="fa-solid fa-arrow-left mr-2"></i> Giriş Sayfasına Dön
            </Link>
          </form>
        )}

        {/* STEP 2: CHOOSE VERIFICATION METHOD */}
        {step === 2 && !success && (
          <div className="flex flex-col gap-4">
            {hasPhone && (
              <button
                onClick={() => handleSendCode('SMS')}
                disabled={loading}
                className="w-full bg-bg-dark border border-white/10 hover:border-brand-amber rounded-xl p-4 flex items-center justify-between transition-colors text-left group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-brand-amber/10 text-brand-amber flex items-center justify-center text-xl">
                    <i className="fa-solid fa-comment-sms"></i>
                  </div>
                  <div>
                    <h4 className="text-white font-semibold">SMS ile Doğrula</h4>
                    <p className="text-xs text-text-muted mt-1">{userPhone.slice(0, 3)}***{userPhone.slice(-2)} numarasına kod gönder</p>
                  </div>
                </div>
                <i className="fa-solid fa-chevron-right text-text-muted group-hover:text-brand-amber transition-colors"></i>
              </button>
            )}

            <button
              onClick={() => handleSendCode('EMAIL')}
              disabled={loading}
              className="w-full bg-bg-dark border border-white/10 hover:border-brand-amber rounded-xl p-4 flex items-center justify-between transition-colors text-left group"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-brand-amber/10 text-brand-amber flex items-center justify-center text-xl">
                  <i className="fa-regular fa-envelope"></i>
                </div>
                <div>
                  <h4 className="text-white font-semibold">E-posta ile Doğrula</h4>
                  <p className="text-xs text-text-muted mt-1">{userEmail.split('@')[0].slice(0, 2)}***@{userEmail.split('@')[1]} adresine kod gönder</p>
                </div>
              </div>
              <i className="fa-solid fa-chevron-right text-text-muted group-hover:text-brand-amber transition-colors"></i>
            </button>

            <button onClick={() => setStep(1)} className="mt-2 text-sm text-text-muted hover:text-white transition-colors">
              <i className="fa-solid fa-arrow-left mr-2"></i> Geri Dön
            </button>
          </div>
        )}

        {/* STEP 3: ENTER OTP AND NEW PASSWORD */}
        {step === 3 && !success && (
          <form onSubmit={handleResetPassword} className="flex flex-col gap-6">
            <div>
              <label className="block text-sm font-medium text-text-muted mb-2 text-center">Doğrulama Kodu</label>
              <div className="flex justify-between gap-2" onPaste={handleOtpPaste}>
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => { inputRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    className="w-12 h-14 bg-bg-dark border border-white/10 rounded-xl text-center text-xl text-white font-bold focus:outline-none focus:border-brand-amber focus:ring-1 focus:ring-brand-amber transition-colors"
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-muted mb-2">Yeni Şifre</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-muted">
                  <i className="fa-solid fa-lock"></i>
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="w-full bg-bg-dark border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white focus:outline-none focus:border-brand-amber transition-colors"
                  placeholder="En az 6 karakter"
                  value={newPassword} onChange={e => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary w-full py-4 text-lg flex justify-center items-center gap-2"
              disabled={loading || otp.join('').length !== 6 || newPassword.length < 6}
            >
              {loading ? (
                <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Güncelleniyor...</>
              ) : (
                <>Şifreyi Güncelle <i className="fa-solid fa-check"></i></>
              )}
            </button>

            <div className="text-center mt-2">
              {countdown > 0 ? (
                <p className="text-sm text-text-muted">
                  Tekrar kod göndermek için <span className="text-brand-amber font-mono">{countdown}</span> saniye bekleyin.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSendCode(selectedMethod!)}
                  disabled={loading}
                  className="text-sm text-brand-amber hover:underline transition-all"
                >
                  Kodu Tekrar Gönder
                </button>
              )}
            </div>

            <button type="button" onClick={() => setStep(2)} className="mt-2 text-sm text-center text-text-muted hover:text-white transition-colors block w-full">
              Yöntem Değiştir
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
