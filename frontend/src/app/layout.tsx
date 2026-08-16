import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";

import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Midyevim — Ege'nin En Taze Gurme Midye Dolması",
  description: "Ege'nin en taze denizden sıcak çekim zeytinyağlı gurme midye dolması. İzmir'in en sevilen midye dolma markası. 25-35 dakikada kapınızda.",
  manifest: '/manifest.json',
  openGraph: {
    title: "Midyevim — Ege'nin En Taze Gurme Midye Dolması",
    description: "İzmir'in en sevilen midye dolma markası. 25-35 dakikada kapınızda.",
    url: 'https://midyevim.com',
    siteName: 'Midyevim',
    locale: 'tr_TR',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const localBusinessSchema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "name": "Midyevim",
    "image": "https://midyevim.com/images/midye_dolma_izmir.jpg",
    "description": "İzmir'in en taze gurme midye dolması.",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "İzmir",
      "addressCountry": "TR"
    },
    "priceRange": "₺₺"
  };

  return (
    <html lang="tr" className={inter.className}>
      <head>
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
        {process.env.NEXT_PUBLIC_GA_ID && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}></script>
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}');
                `,
              }}
            />
          </>
        )}
      </head>
      <body className="bg-bg-deep text-text-primary min-h-screen flex flex-col font-sans antialiased">
        <AuthProvider>
          <Navbar />

          <main className="flex-grow pt-24 pb-16">
            <CartProvider>
              {children}
            </CartProvider>
          </main>
        </AuthProvider>

        <footer className="bg-bg-dark border-t border-white/10 pt-16 pb-8 mt-auto">
          <div className="container mx-auto px-6 max-w-7xl">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
              <div className="col-span-1 md:col-span-2">
                <h3 className="text-2xl font-black tracking-tight mb-4 text-white">Midyevim</h3>
                <p className="text-text-muted leading-relaxed max-w-sm">
                  Ege'nin en taze, denizden sıcak çekim zeytinyağlı gurme midye dolması. İzmir'in her köşesine 25-35 dakikada ulaştırıyoruz.
                </p>
              </div>

              <div>
                <h4 className="text-white font-bold mb-6">Kurumsal</h4>
                <ul className="space-y-4 text-text-muted">
                  <li><Link href="/about" className="hover:text-brand-amber transition-colors">Hakkımızda</Link></li>
                  <li><Link href="/track" className="hover:text-brand-amber transition-colors">Sipariş Takibi</Link></li>
                  <li><Link href="/admin" className="hover:text-brand-amber transition-colors">Yönetici Paneli</Link></li>
                  <li><Link href="/courier" className="hover:text-brand-amber transition-colors">Kurye Paneli</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="text-white font-bold mb-6">İletişim</h4>
                <ul className="space-y-4 text-text-muted">
                  <li className="flex items-center gap-3">
                    <i className="fa-brands fa-whatsapp text-green-500"></i>
                    <span>0552 023 96 26</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <i className="fa-solid fa-envelope text-brand-ocean"></i>
                    <span>info@midyevim.com</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <i className="fa-solid fa-location-dot text-brand-amber"></i>
                    <span>Konak / İzmir</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center text-sm text-text-muted">
              <p>&copy; {new Date().getFullYear()} Midyevim. Tüm hakları saklıdır.</p>
              <div className="flex gap-6 mt-4 md:mt-0">
                <Link href="/about" className="hover:text-white transition-colors">Gizlilik Politikası</Link>
                <Link href="/about" className="hover:text-white transition-colors">Kullanım Koşulları</Link>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
