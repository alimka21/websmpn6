import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Newspaper } from 'lucide-react';

export interface BeritaRingkas {
  id: string;
  slug: string;
  judul: string;
  ringkasan: string | null;
  imageUrl: string | null;
  publishedAt: string | null;
  createdAt?: string;
  kategori?: string | null;
  penulis?: string | null;
}

export const formatTanggal = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

interface KartuBeritaProps {
  item: BeritaRingkas;
  /** utama = kartu besar, baris = gambar di samping, grid = kartu tegak di daftar */
  varian?: 'utama' | 'baris' | 'grid';
  key?: React.Key;
}

export default function KartuBerita({ item, varian = 'baris' }: KartuBeritaProps) {
  const baris = varian === 'baris';
  const utama = varian === 'utama';
  const tanggal = formatTanggal(item.publishedAt ?? item.createdAt);

  return (
    <Link
      to={`/berita/${item.slug}`}
      className={`group overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-bone-200 transition hover:shadow-xl ${
        baris ? 'flex gap-5 p-4' : utama ? 'block' : 'flex h-full flex-col hover:-translate-y-1'
      }`}
    >
      <div className={`shrink-0 overflow-hidden ${baris ? 'h-28 w-28 rounded-2xl sm:w-44' : 'aspect-[16/9]'}`}>
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="relative grid h-full w-full place-items-center bg-gradient-to-br from-navy-700 to-navy-950">
            <div className="bg-kawung absolute inset-0 text-white opacity-15" />
            <Newspaper className="h-10 w-10 text-white/70" />
          </div>
        )}
      </div>
      <div className={baris ? 'min-w-0 py-1' : utama ? 'p-7' : 'flex flex-1 flex-col p-6'}>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/60">
          <span className="font-semibold uppercase tracking-wider text-navy-600">{item.kategori || 'Berita'}</span>
          {tanggal && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {tanggal}</span>}
        </p>
        <h3 className={`mt-2 font-display font-bold leading-snug text-ink group-hover:text-navy-700 ${utama ? 'text-2xl' : 'line-clamp-2 text-lg'}`}>{item.judul}</h3>
        {!baris && item.ringkasan && <p className="mt-3 line-clamp-3 leading-relaxed text-ink/70">{item.ringkasan}</p>}
        {varian === 'grid' && item.penulis && <p className="mt-auto pt-4 text-xs text-ink/60">Oleh {item.penulis}</p>}
      </div>
    </Link>
  );
}
