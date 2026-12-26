import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LogIn, Users, GraduationCap, CalendarCheck, ShieldCheck, ClipboardList,
  Newspaper, Menu, Home, Phone, ChevronDown, KeyRound, Loader2, Mail, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from './ui/dialog';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from './ui/sheet';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem,
} from './ui/dropdown-menu';
import api from '../lib/api';
import { simpanTokenAkses } from '../lib/aksesDashboard';
import { useSiteConfig } from '../hooks/useSiteConfig';

// id = id section di halaman depan
const MENU = [
  { label: 'Beranda', id: 'beranda', icon: Home },
  { label: 'Profil',  id: 'profil',  icon: Users },
  { label: 'Guru',    id: 'guru',    icon: GraduationCap },
  { label: 'Berita',  id: 'berita',  icon: Newspaper },
  { label: 'Kontak',  id: 'kontak',  icon: Phone },
];

const DASHBOARD_LINKS = [
  { to: '/dashboard-publik/kehadiran', icon: CalendarCheck, label: 'Dashboard Kehadiran' },
  { to: '/dashboard-publik/potensi',   icon: ShieldCheck,   label: 'Dashboard Potensi' },
  { to: '/dashboard-publik/tugas',     icon: ClipboardList, label: 'Dashboard Tugas' },
];

// Logo sekolah, atau ikon bila logo belum diunggah admin
export function Lambang({ logoUrl, nama, className }: { logoUrl?: string; nama: string; className: string }) {
  return logoUrl ? (
    <img src={logoUrl} alt={`Logo ${nama}`} className={`${className} shrink-0 rounded-full bg-white object-contain p-0.5`} />
  ) : (
    <span className={`${className} grid shrink-0 place-items-center rounded-full bg-navy-700 text-white`} aria-hidden="true">
      <GraduationCap className="h-1/2 w-1/2" />
    </span>
  );
}

/** Header semua halaman publik: bilah info, menu, menu ponsel, dan modal kode akses. */
export default function SiteHeader() {
  const [mobileOpen, setMobileOpen]       = useState(false);
  const [activeSection, setActiveSection] = useState('beranda');
  const [scrolled, setScrolled]           = useState(false);
  const [aksesModal, setAksesModal]       = useState<{ open: boolean; jenis: 'guru' | 'siswa' | 'lapor' | null }>({ open: false, jenis: null });
  const [kodeInput, setKodeInput]         = useState('');
  const [aksesLoading, setAksesLoading]   = useState(false);
  const kodeRef                           = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const diBeranda = pathname === '/';
  const aktif = diBeranda ? activeSection : pathname.startsWith('/berita') ? 'berita' : '';

  const cfg        = useSiteConfig();
  const schoolName = cfg.namaSekolah || 'Portal Sekolah';

  // Di halaman depan cukup gulir; dari halaman lain pindah dulu ke halaman depan
  const bukaBagian = (id: string) => {
    if (diBeranda) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    else if (id === 'berita') navigate('/berita');
    else navigate(id === 'beranda' ? '/' : `/#${id}`);
  };

  const bukaModalAkses = (jenis: 'guru' | 'siswa' | 'lapor') => {
    setKodeInput('');
    setAksesModal({ open: true, jenis });
    setMobileOpen(false);
    setTimeout(() => kodeRef.current?.focus(), 100);
  };

  // Halaman berkode akses mengirim pengunjung ke sini dengan state.akses
  useEffect(() => {
    if (!state?.akses) return;
    bukaModalAkses(state.akses);
    navigate(pathname, { replace: true, state: null });
  }, [state]);

  const verifikasiKode = async () => {
    if (kodeInput.length !== 6) {
      toast.error('Kode akses harus 6 karakter');
      return;
    }
    setAksesLoading(true);
    try {
      const r = await api.post('/api/presensi/verify-akses', { jenis: aksesModal.jenis, kode: kodeInput });
      if (aksesModal.jenis === 'lapor') {
        sessionStorage.setItem('lapor_ok', '1');
        setAksesModal({ open: false, jenis: null });
        navigate('/lapor');
      } else {
        // Kiosk siswa diperiksa server lewat token; kiosk guru masih memakai penanda di browser
        if (aksesModal.jenis === 'siswa') simpanTokenAkses('siswa', r.token);
        else sessionStorage.setItem('presensi_guru_ok', '1');
        setAksesModal({ open: false, jenis: null });
        navigate(`/presensi/${aksesModal.jenis}`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Kode akses salah');
    } finally {
      setAksesLoading(false);
    }
  };

  useEffect(() => {
    const SECTIONS = ['kontak', 'berita', 'guru', 'profil', 'beranda'];
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
      if (!diBeranda) return;
      for (const id of SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 120) { setActiveSection(id); break; }
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [diBeranda]);

  const navLink = (active: boolean) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-navy-50 hover:text-navy-700 ${
      active ? 'text-navy-700 font-semibold' : 'text-ink/75'
    }`;

  return (
    <>
      {/* ══════════ BILAH INFORMASI ══════════ */}
      <div className="hidden bg-ink text-xs text-bone-100/80 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-2">
          <div className="flex items-center gap-5">
            {cfg.telepon && (
              <a href={`tel:${cfg.telepon.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 hover:text-white">
                <Phone className="h-3.5 w-3.5 text-bone-300" /> {cfg.telepon}
              </a>
            )}
            {cfg.email && (
              <a href={`mailto:${cfg.email}`} className="inline-flex items-center gap-1.5 hover:text-white">
                <Mail className="h-3.5 w-3.5 text-bone-300" /> {cfg.email}
              </a>
            )}
          </div>
          <span className="truncate">{cfg.tagline || `Website resmi ${schoolName}`}</span>
        </div>
      </div>

      {/* ══════════ HEADER ══════════ */}
      <header className={`sticky top-0 z-40 border-b border-bone-200 bg-bone-50/95 backdrop-blur transition-shadow ${scrolled ? 'shadow-lg shadow-ink/5' : ''}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
          <button onClick={() => bukaBagian('beranda')} className="flex min-w-0 items-center gap-3 text-left">
            <Lambang logoUrl={cfg.logoUrl} nama={schoolName} className="h-11 w-11" />
            <span className="min-w-0">
              <span className="block truncate font-display text-base font-extrabold leading-tight text-ink sm:text-lg">{schoolName}</span>
              {cfg.jenjang && <span className="block truncate text-xs text-ink/60">Jenjang {cfg.jenjang}</span>}
            </span>
          </button>

          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Navigasi utama">
            {MENU.map(n => (
              <button key={n.id} onClick={() => bukaBagian(n.id)} className={navLink(aktif === n.id)}>{n.label}</button>
            ))}
            <button onClick={() => bukaModalAkses('lapor')} className={navLink(false)}>Lapor</button>

            {/* ── Dropdown Dashboard ── */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={`${navLink(false)} inline-flex items-center gap-1`}>Dashboard <ChevronDown className="h-3.5 w-3.5" /></button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[230px] rounded-xl p-1.5">
                {DASHBOARD_LINKS.map(({ to, icon: Icon, label }) => (
                  <DropdownMenuItem key={to} asChild>
                    <Link to={to} className="flex items-center gap-3 rounded-lg py-2 font-medium">
                      <Icon className="h-4 w-4 shrink-0 text-navy-700" /> {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* ── Dropdown Presensi ── */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={`${navLink(false)} inline-flex items-center gap-1`}>Presensi <ChevronDown className="h-3.5 w-3.5" /></button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[190px] rounded-xl p-1.5">
                <DropdownMenuItem onSelect={() => bukaModalAkses('guru')} className="flex cursor-pointer items-center gap-3 rounded-lg py-2 font-medium">
                  <GraduationCap className="h-4 w-4 text-navy-700" /> Presensi Guru
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => bukaModalAkses('siswa')} className="flex cursor-pointer items-center gap-3 rounded-lg py-2 font-medium">
                  <Users className="h-4 w-4 text-navy-700" /> Presensi Siswa
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link to="/login" className="hidden items-center gap-2 whitespace-nowrap rounded-full bg-navy-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-900 sm:inline-flex">
              <LogIn className="h-4 w-4" /> Login Portal
            </Link>
            <button onClick={() => setMobileOpen(true)} aria-label="Buka menu" className="grid h-10 w-10 place-items-center rounded-lg text-ink hover:bg-navy-50 xl:hidden">
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      {/* ══════════ MOBILE MENU → Sheet ══════════ */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="font-body w-[300px] p-0 flex flex-col bg-surface" showCloseButton>
          <SheetHeader className="px-5 pt-5 pb-4 border-b border-outline-variant/30">
            <SheetTitle className="text-primary font-extrabold tracking-tight text-lg flex items-center gap-2">
              {cfg.logoUrl && <img src={cfg.logoUrl} alt={schoolName} className="w-7 h-7 rounded object-contain" />}
              {schoolName}
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
            {MENU.map(n => {
              const NavIcon = n.icon;
              return (
                <button
                  key={n.label}
                  onClick={() => { setMobileOpen(false); bukaBagian(n.id); }}
                  className={`flex items-center gap-3 w-full text-left text-sm font-semibold py-2.5 px-3 rounded-lg transition-colors ${
                    aktif === n.id
                      ? 'bg-primary/10 text-primary'
                      : 'text-on-surface-variant hover:text-primary hover:bg-surface-container'
                  }`}
                >
                  <NavIcon className="w-4 h-4 shrink-0" /> {n.label}
                </button>
              );
            })}

            <div className="border-t border-outline-variant/30 pt-3 mt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant px-3 mb-1">Dashboard</p>
              {DASHBOARD_LINKS.map(({ to, icon: Icon, label }) => (
                <Link
                  key={to} to={to}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 w-full text-sm font-semibold py-2.5 px-3 rounded-lg transition-colors text-on-surface-variant hover:text-primary hover:bg-surface-container"
                >
                  <Icon className="w-4 h-4 shrink-0" /> {label}
                </Link>
              ))}
            </div>

            <div className="border-t border-outline-variant/30 pt-3 mt-3">
              <button
                onClick={() => bukaModalAkses('lapor')}
                className="flex items-center gap-3 w-full text-left text-sm font-semibold py-2.5 px-3 rounded-lg transition-colors text-on-surface-variant hover:text-primary hover:bg-surface-container"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" /> Lapor Potensi
              </button>
            </div>

            <div className="border-t border-outline-variant/30 pt-3 mt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant px-3 mb-1">Presensi</p>
              <button
                onClick={() => bukaModalAkses('guru')}
                className="flex items-center gap-3 w-full text-left text-sm font-semibold py-2.5 px-3 rounded-lg transition-colors text-on-surface-variant hover:text-primary hover:bg-surface-container"
              >
                <GraduationCap className="w-4 h-4 shrink-0" /> Presensi Guru
              </button>
              <button
                onClick={() => bukaModalAkses('siswa')}
                className="flex items-center gap-3 w-full text-left text-sm font-semibold py-2.5 px-3 rounded-lg transition-colors text-on-surface-variant hover:text-primary hover:bg-surface-container"
              >
                <Users className="w-4 h-4 shrink-0" /> Presensi Siswa
              </button>
            </div>
          </div>

          <div className="px-4 pb-5 pt-3 border-t border-outline-variant/30">
            <Button onClick={() => { setMobileOpen(false); navigate('/login'); }} className="w-full gap-2 h-11 rounded-xl">
              <LogIn className="w-4 h-4" /> Login Portal
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ══════════ MODAL KODE AKSES → Shadcn Dialog ══════════ */}
      <Dialog
        open={aksesModal.open}
        onOpenChange={(open) => !open && setAksesModal({ open: false, jenis: null })}
      >
        <DialogContent className="font-body max-w-sm rounded-2xl p-6 gap-0" showCloseButton={false}>
          <DialogHeader className="mb-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-primary-container flex items-center justify-center shrink-0 shadow-md shadow-primary/25">
                <KeyRound className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <DialogTitle className="text-base text-left">
                  {aksesModal.jenis === 'lapor' ? 'Kode Akses Lapor' : 'Kode Akses Presensi'}
                </DialogTitle>
                <p className="text-xs text-left text-on-surface-variant mt-0.5">
                  {aksesModal.jenis === 'guru' ? 'Presensi Guru' : aksesModal.jenis === 'siswa' ? 'Presensi Siswa' : 'Lapor Potensi Siswa'}
                </p>
              </div>
              <button
                className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant transition-colors"
                onClick={() => setAksesModal({ open: false, jenis: null })}
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </DialogHeader>

          <div className="space-y-2 mb-5">
            <label className="text-sm font-semibold text-on-surface">Masukkan kode akses 6 karakter</label>
            <input
              ref={kodeRef}
              type="text"
              maxLength={6}
              value={kodeInput}
              onChange={e => setKodeInput(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && verifikasiKode()}
              placeholder="Contoh: ABC123"
              className="w-full px-4 py-3.5 rounded-xl border border-outline-variant bg-surface text-on-surface text-center text-xl font-mono tracking-[0.4em] placeholder:tracking-normal placeholder:text-sm placeholder:font-sans placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setAksesModal({ open: false, jenis: null })}
              className="flex-1 px-4 py-2.5 rounded-xl border border-outline-variant text-sm font-semibold text-on-surface-variant hover:bg-surface-container transition-colors"
            >
              Batal
            </button>
            <button
              onClick={verifikasiKode}
              disabled={aksesLoading || kodeInput.length !== 6}
              className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {aksesLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              {aksesLoading ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
