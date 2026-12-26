import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Newspaper } from 'lucide-react';
import HeroIlustrasi from '../components/HeroIlustrasi';
import PublicLayout from '../components/PublicLayout';

export default function NotFoundPage() {
  return (
    <PublicLayout>
      <section className="relative isolate overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-navy-700 via-navy-900 to-navy-950" />
        <div className="bg-kawung absolute inset-0 -z-10 text-white opacity-[0.05]" />
        <HeroIlustrasi className="absolute inset-x-0 bottom-0 -z-10 h-80 w-full lg:h-[27.5rem]" />
        <div className="mx-auto max-w-7xl px-6 pb-80 pt-16 text-center lg:pb-96">
          <p className="font-display text-8xl font-extrabold tracking-tight text-bone-300 sm:text-9xl">404</p>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Halaman Tidak Ditemukan</h1>
          <p className="mx-auto mt-3 max-w-md text-lg text-bone-100/85">Maaf, halaman yang Anda cari tidak ada atau telah dipindahkan.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/" className="inline-flex items-center gap-2 rounded-full bg-bone-200 px-6 py-3 font-semibold text-ink shadow-lg shadow-ink/25 transition hover:bg-white">
              Kembali ke Beranda <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/berita" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3 font-semibold text-white transition hover:bg-white/10">
              <Newspaper className="h-5 w-5" /> Lihat Berita
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
