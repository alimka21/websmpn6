import React from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap, Facebook, Instagram, Twitter, Youtube, Music2,
  MapPin, Mail, Phone, Globe,
} from 'lucide-react';
import { useSiteConfig } from '../hooks/useSiteConfig';

const QUICK_LINKS = [
  { to: '/berita',                     label: 'Berita' },
  { to: '/dokumen',                    label: 'Dokumen' },
  { to: '/dashboard-publik/kehadiran', label: 'Kehadiran' },
  { to: '/dashboard-publik/tugas',     label: 'Tugas & Nilai' },
  { to: '/login',                      label: 'Login Portal' },
];

const DEFAULT_TAGLINE = 'Pusat pendidikan terdepan yang mendidik generasi berprestasi.';

export default function SiteFooter() {
  const rawCfg = useSiteConfig();
  const cfg = { tagline: DEFAULT_TAGLINE, ...rawCfg };
  const namaSekolah = cfg.namaSekolah || 'Portal Sekolah';

  const socials = [
    { url: cfg.facebook,  label: 'Facebook',    Icon: Facebook },
    { url: cfg.instagram, label: 'Instagram',   Icon: Instagram },
    { url: cfg.twitter,   label: 'Twitter / X', Icon: Twitter },
    { url: cfg.youtube,   label: 'YouTube',     Icon: Youtube },
    { url: cfg.tiktok,    label: 'TikTok',      Icon: Music2 },
  ].filter(s => s.url && s.url.trim() !== '');

  return (
    <footer className="relative overflow-hidden bg-ink font-body text-bone-100">
      <div className="bg-kawung pointer-events-none absolute inset-0 text-white opacity-[0.03]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 px-6 py-14 max-w-7xl mx-auto relative">

        {/* Kolom 1: Brand */}
        <div className="space-y-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            {cfg.logoUrl ? (
              <img src={cfg.logoUrl} alt={namaSekolah} className="w-9 h-9 rounded-lg object-contain bg-bone-100/10 p-1" />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-bone-100/10 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-bone-300" />
              </div>
            )}
            <div className="flex flex-col">
              <span className="font-display font-extrabold text-lg leading-tight text-white">{namaSekolah}</span>
              {cfg.jenjang && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-bone-100/70">
                  Jenjang {cfg.jenjang}
                </span>
              )}
            </div>
          </div>

          {cfg.tagline && (
            <p className="text-sm text-bone-100/70 leading-relaxed">{cfg.tagline}</p>
          )}

          {socials.length > 0 && (
            <div className="flex gap-3 flex-wrap">
              {socials.map(({ url, label, Icon }) => (
                <a
                  key={label}
                  href={url ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="w-10 h-10 rounded-xl bg-bone-100/10 border border-bone-100/10 flex items-center justify-center hover:bg-navy-700 hover:border-navy-700 transition-colors"
                >
                  <Icon className="w-4 h-4" />
                </a>
              ))}
              {cfg.email && (
                <a
                  href={`mailto:${cfg.email}`}
                  aria-label="Email"
                  className="w-10 h-10 rounded-xl bg-bone-100/10 border border-bone-100/10 flex items-center justify-center hover:bg-navy-700 hover:border-navy-700 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Kolom 2: Tautan Cepat */}
        <div className="space-y-6 lg:col-span-3">
          <h4 className="font-display text-sm font-bold uppercase tracking-wider text-white">Tautan Cepat</h4>
          <ul className="space-y-3 text-sm text-bone-100/70">
            {QUICK_LINKS.map(l => (
              <li key={l.to}>
                <Link to={l.to} className="hover:text-white transition-colors">{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Kolom 3: Hubungi Kami */}
        <div className="space-y-6 lg:col-span-4">
          <h4 className="font-display text-sm font-bold uppercase tracking-wider text-white">Hubungi Kami</h4>
          <div className="space-y-5 text-sm text-bone-100/80">
            {cfg.alamat && (
              <div className="flex items-start gap-4">
                <MapPin className="w-4 h-4 text-bone-300 shrink-0 mt-0.5" />
                <span className="leading-relaxed whitespace-pre-wrap">{cfg.alamat}</span>
              </div>
            )}
            {cfg.telepon && (
              <div className="flex items-center gap-4">
                <Phone className="w-4 h-4 text-bone-300 shrink-0" />
                <a href={`tel:${cfg.telepon.replace(/[^\d+]/g, '')}`} className="hover:text-white transition-colors">
                  {cfg.telepon}
                </a>
              </div>
            )}
            {cfg.email && (
              <div className="flex items-center gap-4">
                <Mail className="w-4 h-4 text-bone-300 shrink-0" />
                <a href={`mailto:${cfg.email}`} className="hover:text-white transition-colors break-all">
                  {cfg.email}
                </a>
              </div>
            )}
            {cfg.whatsapp && (
              <div className="flex items-center gap-4">
                <Phone className="w-4 h-4 text-bone-300 shrink-0" />
                <a
                  href={`https://wa.me/${cfg.whatsapp.replace(/[^\d]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  WhatsApp: {cfg.whatsapp}
                </a>
              </div>
            )}
            {!cfg.alamat && !cfg.telepon && !cfg.email && !cfg.whatsapp && (
              <p className="text-bone-100/40 italic">Belum ada informasi kontak.</p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="relative max-w-7xl mx-auto px-6 py-6 border-t border-white/10">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-bone-100/60">
            &copy; {new Date().getFullYear()} {namaSekolah}. Semua hak dilindungi.
          </p>
          <p className="text-sm text-bone-100/60">Website resmi {namaSekolah}</p>
        </div>
      </div>
    </footer>
  );
}
