import React from 'react';
import { NavLink } from 'react-router-dom';
import { CalendarCheck, ClipboardList, ShieldCheck } from 'lucide-react';
import PublicLayout, { PageHeader } from '../../components/PublicLayout';

const TAB = [
  { to: '/dashboard-publik/kehadiran', icon: CalendarCheck, label: 'Kehadiran' },
  { to: '/dashboard-publik/potensi',   icon: ShieldCheck,   label: 'Potensi' },
  { to: '/dashboard-publik/tugas',     icon: ClipboardList, label: 'Tugas & Nilai' },
];

// Kelas bersama untuk ketiga dashboard publik
export const KARTU  = 'rounded-3xl bg-white shadow-sm ring-1 ring-bone-200';
export const KOLOM  = 'w-full rounded-xl border border-bone-300 bg-bone-50 px-3 py-2.5 text-sm text-ink outline-none transition focus:border-navy-700 focus:ring-4 focus:ring-navy-700/10 disabled:opacity-50';
export const LABEL  = 'mb-1 block text-xs font-semibold text-ink/60';
export const TOMBOL = 'inline-flex items-center justify-center gap-2 rounded-full bg-navy-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50';

/** Pita judul + tab pindah dashboard; isi menimpa bagian bawah pita. */
export default function DashboardPublikLayout({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <PublicLayout>
      <PageHeader title={title} desc={desc} jejak={[{ label: title }]}>
        <nav aria-label="Pilih dashboard" className="mt-8 flex flex-wrap gap-2">
          {TAB.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                isActive ? 'bg-bone-200 text-ink' : 'border border-white/20 text-white hover:bg-white/10'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
      </PageHeader>
      <div className="relative z-10 mx-auto -mt-12 max-w-7xl space-y-6 px-4 pb-20 sm:px-6">{children}</div>
    </PublicLayout>
  );
}

/** Kartu angka ringkas. `warna` = kelas latar dan teks ikon. */
export function KartuAngka({ icon: Icon, label, value, warna }: { icon: React.ElementType; label: string; value: number; warna: string; key?: React.Key }) {
  return (
    <div className={`${KARTU} flex items-center gap-4 p-5`}>
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${warna}`}><Icon className="h-5 w-5" /></span>
      <div>
        <p className="font-display text-2xl font-extrabold leading-tight text-ink">{value}</p>
        <p className="text-xs text-ink/60">{label}</p>
      </div>
    </div>
  );
}
