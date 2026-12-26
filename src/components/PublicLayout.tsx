import React, { useEffect } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';

/** Kerangka semua halaman publik: tema navi, header, dan footer. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { pathname, hash } = useLocation();
  const navType = useNavigationType();

  // Mulai dari atas saat membuka tautan; tombol Kembali browser tidak diganggu
  useEffect(() => {
    if (navType !== 'POP' && !hash) window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="tema-navi flex min-h-screen flex-col bg-bone-50 font-body text-ink/80 antialiased selection:bg-navy-200 selection:text-ink">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  desc?: string;
  /** Jejak halaman setelah "Beranda"; item tanpa `to` adalah halaman aktif */
  jejak: { label: string; to?: string }[];
  children?: React.ReactNode;
  className?: string;
}

/** Pita judul navi bermotif kawung di bagian atas halaman publik. */
export function PageHeader({ title, desc, jejak, children, className = '' }: PageHeaderProps) {
  return (
    <section className="relative isolate overflow-hidden bg-navy-950 text-white">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-navy-700 via-navy-900 to-navy-950" />
      <div className="bg-kawung absolute inset-0 -z-10 text-white opacity-[0.06]" />
      <div className="absolute -right-24 -top-32 -z-10 h-96 w-96 rounded-full bg-navy-300/20 blur-3xl" />
      <div className={`mx-auto max-w-7xl px-6 pb-24 pt-12 md:pt-16 ${className}`}>
        <nav aria-label="Jejak halaman">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-bone-100/70">
            <li><Link to="/" className="hover:text-white">Beranda</Link></li>
            {jejak.map(j => (
              <li key={j.label} className="inline-flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                {j.to
                  ? <Link to={j.to} className="hover:text-white">{j.label}</Link>
                  : <span aria-current="page" className="text-bone-300">{j.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="mt-5 max-w-4xl font-display text-3xl font-extrabold leading-tight tracking-tight text-balance sm:text-4xl lg:text-5xl">{title}</h1>
        {desc && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-bone-100/85">{desc}</p>}
        {children}
      </div>
    </section>
  );
}

interface KosongProps {
  icon: React.ElementType;
  judul: string;
  teks: string;
  className?: string;
  children?: React.ReactNode;
}

/** Keadaan kosong di halaman publik; `children` untuk tombol. */
export function Kosong({ icon: Icon, judul, teks, className = '', children }: KosongProps) {
  return (
    <div className={`rounded-3xl border border-dashed border-bone-300 bg-white px-6 py-16 text-center ${className}`}>
      <Icon className="mx-auto mb-3 h-12 w-12 text-navy-300" />
      <p className="font-display font-bold text-ink">{judul}</p>
      <p className="mt-1 text-sm text-ink/60">{teks}</p>
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}

/** Keadaan memuat di halaman publik. */
export function Memuat({ teks }: { teks: string }) {
  return (
    <div className="flex flex-col items-center py-24 text-center" role="status">
      <div className="mb-3 h-8 w-8 animate-spin rounded-full border-4 border-navy-200 border-t-navy-700" />
      <p className="text-ink/60">{teks}</p>
    </div>
  );
}
