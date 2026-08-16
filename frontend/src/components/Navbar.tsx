'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useState, useEffect } from 'react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-bg-deep/80 backdrop-blur-xl border-b border-white/10 shadow-lg py-4' : 'bg-transparent py-6'}`}>
      <div className="container mx-auto px-6 max-w-7xl flex justify-between items-center">
        <Link href="/" className="text-2xl font-black tracking-tight text-white flex items-center gap-2 group">
          <i className="fa-solid fa-anchor text-brand-amber transition-transform group-hover:scale-110 duration-300"></i>
          <span>Midyevim</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-8">
          <Link href="/products" className="text-text-primary hover:text-brand-amber transition-colors font-medium">Ürünler</Link>
          <Link href="/about" className="text-text-primary hover:text-brand-amber transition-colors font-medium">Hakkımızda</Link>
          <Link href="/track" className="text-text-primary hover:text-brand-amber transition-colors font-medium">Takip</Link>

          <div className="h-6 w-px bg-white/20 mx-2"></div>

          <Link href="/cart" className="flex items-center gap-2 text-white bg-white/10 hover:bg-white/20 transition-colors px-4 py-2 rounded-xl font-medium border border-white/10">
            <i className="fa-solid fa-cart-shopping"></i> Sepet
          </Link>

          {user ? (
            <div className="flex items-center gap-6">
              {user.role === 'ADMIN' && <Link href="/admin" className="text-brand-ocean hover:text-white transition-colors font-medium">Admin</Link>}
              {user.role === 'COURIER' && <Link href="/courier" className="text-brand-amber hover:text-white transition-colors font-medium">Kurye</Link>}
              {user.role === 'CUSTOMER' && <Link href="/account" className="text-text-primary hover:text-brand-amber transition-colors font-medium">Hesabım</Link>}
              <button onClick={logout} className="text-text-muted hover:text-danger transition-colors font-medium flex items-center gap-2">
                Çıkış <i className="fa-solid fa-right-from-bracket"></i>
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-primary px-6 py-2">
              Giriş Yap
            </Link>
          )}
        </nav>

        {/* Mobile Hamburger */}
        <button
          className="md:hidden text-2xl text-white focus:outline-none"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          <i className={`fa-solid ${isMobileMenuOpen ? 'fa-xmark' : 'fa-bars'}`}></i>
        </button>
      </div>

      {/* Mobile Nav Dropdown */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-full left-0 right-0 bg-bg-deep/95 backdrop-blur-xl border-b border-white/10 p-6 flex flex-col gap-6 shadow-2xl">
          <Link href="/products" className="text-lg text-white font-medium" onClick={() => setIsMobileMenuOpen(false)}>Ürünler</Link>
          <Link href="/about" className="text-lg text-white font-medium" onClick={() => setIsMobileMenuOpen(false)}>Hakkımızda</Link>
          <Link href="/track" className="text-lg text-white font-medium" onClick={() => setIsMobileMenuOpen(false)}>Sipariş Takibi</Link>
          <Link href="/cart" className="text-lg text-brand-amber font-medium" onClick={() => setIsMobileMenuOpen(false)}>Sepete Git</Link>

          <div className="h-px w-full bg-white/10"></div>

          {user ? (
            <>
              {user.role === 'ADMIN' && <Link href="/admin" className="text-lg text-brand-ocean font-medium" onClick={() => setIsMobileMenuOpen(false)}>Admin Paneli</Link>}
              {user.role === 'COURIER' && <Link href="/courier" className="text-lg text-brand-amber font-medium" onClick={() => setIsMobileMenuOpen(false)}>Kurye Paneli</Link>}
              {user.role === 'CUSTOMER' && <Link href="/account" className="text-lg text-white font-medium" onClick={() => setIsMobileMenuOpen(false)}>Hesabım</Link>}
              <button onClick={() => { logout(); setIsMobileMenuOpen(false); }} className="text-lg text-danger font-medium text-left">Çıkış Yap</button>
            </>
          ) : (
            <Link href="/login" className="btn-primary px-6 py-3 text-center" onClick={() => setIsMobileMenuOpen(false)}>Giriş Yap</Link>
          )}
        </div>
      )}
    </header>
  );
}
