'use client';
import Image from 'next/image';

export default function AboutPage() {
  return (
    <div className="container mx-auto px-6 max-w-7xl py-12 relative z-10">
      <div className="absolute top-20 right-20 w-96 h-96 bg-brand-ocean/10 rounded-full blur-[120px] pointer-events-none -z-10"></div>

      <div className="text-center max-w-3xl mx-auto mb-16">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-amber/10 text-brand-amber font-semibold text-sm mb-6 border border-brand-amber/20">
          <i className="fa-solid fa-leaf"></i>
          <span>Günlük Taze Üretim</span>
        </div>
        <h1 className="text-5xl md:text-6xl font-black text-white mb-6 tracking-tight">Hakkımızda</h1>
        <p className="text-xl text-text-muted leading-relaxed">
          İzmir'in eşsiz midye dolma lezzetini, en yüksek hijyen standartlarıyla ve sıcak çekim zeytinyağlı özel tarifimizle sofralarınıza taşıyoruz.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-24 items-center">
        <div className="order-2 md:order-1 space-y-6">
          <h2 className="text-3xl font-bold text-white mb-4">Marka Hikayemiz</h2>
          <p className="text-text-muted leading-relaxed text-lg">
            Midyevim, deniz ürünlerine olan tutkumuz ve Ege'nin zengin mutfak kültürünü en saf haliyle sunma arzumuzla doğdu. Yılların verdiği tecrübeyle hazırladığımız özel baharat harmanımız, midyelerimize o unutulmaz tadı veriyor.
          </p>
          <p className="text-text-muted leading-relaxed text-lg">
            Sıradan bir sokak lezzeti olan midye dolmayı, restoran kalitesinde, steril ortamlarda ve tamamen şeffaf bir üretim süreciyle yeniden tanımlıyoruz.
          </p>
        </div>
        <div className="order-1 md:order-2 relative h-96 rounded-3xl overflow-hidden glass-panel">
          <Image
            src="/about_kitchen.jpg"
            alt="Midyevim Üretim"
            fill
            className="object-cover transition-transform duration-700 hover:scale-105"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-24">
        <div className="glass-panel p-8 rounded-3xl text-center hover:-translate-y-2 transition-transform duration-300 border-t-4 border-t-green-500">
          <div className="w-16 h-16 bg-green-500/20 text-green-500 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6">
            <i className="fa-solid fa-check-shield"></i>
          </div>
          <h3 className="text-xl font-bold text-white mb-3">Maksimum Hijyen</h3>
          <p className="text-text-muted">Tüm üretim tesisimiz düzenli olarak denetlenmekte ve gıda güvenliği standartlarının en üst seviyesinde hizmet vermektedir.</p>
        </div>

        <div className="glass-panel p-8 rounded-3xl text-center hover:-translate-y-2 transition-transform duration-300 border-t-4 border-t-brand-amber">
          <div className="w-16 h-16 bg-brand-amber/20 text-brand-amber rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6">
            <i className="fa-solid fa-clock-rotate-left"></i>
          </div>
          <h3 className="text-xl font-bold text-white mb-3">Günlük Üretim</h3>
          <p className="text-text-muted">Dondurulmuş ürün kullanmıyoruz. Her sabah taze olarak çıkarılan midyelerimiz, aynı gün içerisinde tüketiciyle buluşur.</p>
        </div>

        <div className="glass-panel p-8 rounded-3xl text-center hover:-translate-y-2 transition-transform duration-300 border-t-4 border-t-brand-ocean">
          <div className="w-16 h-16 bg-brand-ocean/20 text-brand-ocean rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6">
            <i className="fa-solid fa-bolt"></i>
          </div>
          <h3 className="text-xl font-bold text-white mb-3">Hızlı Teslimat</h3>
          <p className="text-text-muted">İzmir'in dört bir yanına özel kurye ağımızla 25-35 dakika içerisinde sıcak ve taze teslimat garantisi veriyoruz.</p>
        </div>
      </div>

      <div className="glass-panel rounded-3xl overflow-hidden mb-12">
        <div className="grid grid-cols-1 lg:grid-cols-2">
          <div className="p-12 flex flex-col justify-center">
            <h2 className="text-3xl font-bold text-white mb-8">İletişim & Lokasyon</h2>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-brand-amber text-xl shrink-0">
                  <i className="fa-solid fa-location-dot"></i>
                </div>
                <div>
                  <h4 className="font-bold text-white mb-1">Adres</h4>
                  <p className="text-text-muted">Konak, İzmir / Türkiye</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-green-500 text-xl shrink-0">
                  <i className="fa-brands fa-whatsapp"></i>
                </div>
                <div>
                  <h4 className="font-bold text-white mb-1">Telefon / WhatsApp</h4>
                  <a href="tel:05520239626" className="text-brand-ocean hover:underline text-lg font-mono font-medium">0552 023 96 26</a>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center text-brand-ocean text-xl shrink-0">
                  <i className="fa-solid fa-clock"></i>
                </div>
                <div>
                  <h4 className="font-bold text-white mb-1">Çalışma Saatleri</h4>
                  <p className="text-text-muted">Her gün: 11:00 - 02:00</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative h-[400px] lg:h-auto bg-bg-dark">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d100003.35928343166!2d27.06945037048705!3d38.4175396558231!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x14bbd862a762cacd%3A0x628cbba1a59ce878!2zS29uYWsvxLB6bWly!5e0!3m2!1str!2str!4v1700000000000!5m2!1str!2str"
              width="100%"
              height="100%"
              style={{ border: 0, filter: 'invert(90%) hue-rotate(180deg) contrast(80%)' }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            ></iframe>
          </div>
        </div>
      </div>
    </div>
  );
}
