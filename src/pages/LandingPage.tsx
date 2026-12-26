import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  LogIn, ArrowRight, Users, GraduationCap, BookOpen, Building2,
  Eye, Target, CalendarCheck, ShieldCheck,
  FileText, ClipboardList, MapPin, Clock, ExternalLink, Newspaper,
  Briefcase, Menu, Calendar, Compass, Lightbulb,
  Home, Phone, ChevronDown, KeyRound, Loader2,
  BadgeCheck, Mail, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '../components/ui/dialog';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '../components/ui/sheet';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem,
} from '../components/ui/dropdown-menu';
import { Avatar, AvatarImage, AvatarFallback } from '../components/ui/avatar';
import { Skeleton } from '../components/ui/skeleton';
import SiteFooter from '../components/SiteFooter';
import api from '../lib/api';
import { useSiteConfig } from '../hooks/useSiteConfig';

const ICON_MAP: Record<string, React.ElementType> = {
  FileText, CalendarCheck, GraduationCap, ClipboardList, Newspaper,
  ShieldCheck, Users, BookOpen, Briefcase, Target, Compass, Lightbulb,
  Calendar, Eye,
};

interface Berita {
  id: string; judul: string; slug: string;
  ringkasan: string | null; imageUrl: string | null; publishedAt: string | null; kategori?: string | null;
}
interface DokumenItem { id: string; judul: string; linkDrive: string }
interface AgendaItem  { id: string; judul: string; waktu: string; lokasi: string | null }

interface FiturItem  { icon: string; title: string; desc: string }
interface GuruProfil { id: string; nama: string; mataPelajaran: string; fotoUrl: string | null }

// Jumlah guru yang tampil sebelum tombol "Semua guru" ditekan
const GURU_AWAL = 8;

const DASHBOARD_LINKS = [
  { to: '/dashboard-publik/kehadiran', icon: CalendarCheck, label: 'Dashboard Kehadiran' },
  { to: '/dashboard-publik/potensi',   icon: ShieldCheck,   label: 'Dashboard Potensi' },
  { to: '/dashboard-publik/tugas',     icon: ClipboardList, label: 'Dashboard Tugas' },
];

const TOMBOL_TERANG = 'inline-flex items-center gap-2 rounded-full bg-bone-200 px-6 py-3 font-semibold text-ink shadow-lg shadow-ink/25 transition hover:bg-white';
const TOMBOL_GARIS  = 'inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3 font-semibold text-white transition hover:bg-white/10';
const TAUTAN        = 'inline-flex items-center gap-1 text-sm font-semibold text-navy-700 hover:text-ink';

// Inisial dari dua kata pertama, tanpa gelar di belakang koma
const inisial = (nama: string) =>
  nama.replace(/,.*$/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const DEFAULT_FITUR: FiturItem[] = [
  { icon: 'BookOpen',    title: 'Perpustakaan Digital',  desc: 'Akses ribuan judul buku digital dan modul pembelajaran kapanpun dan dimanapun tanpa batas fisik gedung.' },
  { icon: 'Calendar',    title: 'Kalender Akademik',     desc: 'Pantau jadwal ujian, libur sekolah, dan acara penting lainnya secara real-time lewat notifikasi terintegrasi.' },
  { icon: 'ShieldCheck', title: 'Akses Portal',          desc: 'Login terpusat untuk siswa, guru, dan orang tua untuk melihat nilai, absensi, dan tagihan sekolah secara transparan.' },
];

const DEFAULT_MISI = [
  'Menyelenggarakan pembelajaran berbasis teknologi dan industri terkini yang adaptif.',
  'Membangun karakter siswa melalui nilai-nilai integritas dan akhlak mulia.',
  'Menjalin kemitraan strategis dengan dunia industri dan dunia kerja.',
  'Mengembangkan kurikulum yang responsif terhadap perubahan tuntutan pasar kerja global.',
  'Meningkatkan kompetensi pendidik dan tenaga kependidikan secara berkelanjutan.',
];

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

const formatTanggal = (iso: string | null) => {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

// Animasi muncul saat elemen masuk viewport
function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({ eyebrow, title, desc, center }: { eyebrow: string; title: string; desc?: string; center?: boolean }) {
  return (
    <div className={`max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-navy-600">
        <span className="h-px w-6 bg-current" /> {eyebrow}
      </p>
      <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{title}</h2>
      {desc && <p className="mt-3 leading-relaxed text-ink/70">{desc}</p>}
    </div>
  );
}

// Logo sekolah, atau ikon bila logo belum diunggah admin
function Lambang({ logoUrl, nama, className }: { logoUrl?: string; nama: string; className: string }) {
  return logoUrl ? (
    <img src={logoUrl} alt={`Logo ${nama}`} className={`${className} shrink-0 rounded-full bg-white object-contain p-0.5`} />
  ) : (
    <span className={`${className} grid shrink-0 place-items-center rounded-full bg-navy-700 text-white`} aria-hidden="true">
      <GraduationCap className="h-1/2 w-1/2" />
    </span>
  );
}

function Kosong({ icon: Icon, judul, teks }: { icon: React.ElementType; judul: string; teks: string }) {
  return (
    <div className="mt-12 rounded-3xl border border-dashed border-bone-300 bg-white py-16 text-center">
      <Icon className="mx-auto mb-3 h-12 w-12 text-navy-300" />
      <p className="font-display font-bold text-ink">{judul}</p>
      <p className="mt-1 text-sm text-ink/60">{teks}</p>
    </div>
  );
}

function KartuBerita({ item, utama }: { item: Berita; utama?: boolean; key?: React.Key }) {
  return (
    <Link
      to={`/berita/${item.slug}`}
      className={`group overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-bone-200 transition hover:shadow-xl ${utama ? 'block' : 'flex gap-5 p-4'}`}
    >
      <div className={`shrink-0 overflow-hidden ${utama ? 'aspect-[16/9]' : 'h-28 w-28 rounded-2xl sm:w-44'}`}>
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="relative grid h-full w-full place-items-center bg-gradient-to-br from-navy-700 to-navy-950">
            <div className="bg-kawung absolute inset-0 text-white opacity-15" />
            <Newspaper className="h-10 w-10 text-white/70" />
          </div>
        )}
      </div>
      <div className={utama ? 'p-7' : 'min-w-0 py-1'}>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/60">
          <span className="font-semibold uppercase tracking-wider text-navy-600">{item.kategori || 'Berita'}</span>
          {item.publishedAt && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {formatTanggal(item.publishedAt)}</span>}
        </p>
        <h3 className={`mt-2 font-display font-bold leading-snug text-ink group-hover:text-navy-700 ${utama ? 'text-2xl' : 'line-clamp-2 text-lg'}`}>{item.judul}</h3>
        {utama && item.ringkasan && <p className="mt-3 line-clamp-3 leading-relaxed text-ink/70">{item.ringkasan}</p>}
      </div>
    </Link>
  );
}

export default function LandingPage() {
  const [beritaList, setBeritaList]         = useState<Berita[]>([]);
  const [isLoadingBerita, setIsLoadingBerita] = useState(true);
  const [dokumenList, setDokumenList]        = useState<DokumenItem[]>([]);
  const [agendaList, setAgendaList]          = useState<AgendaItem[]>([]);
  const [mobileOpen, setMobileOpen]          = useState(false);
  const [activeSection, setActiveSection]    = useState('beranda');
  const [scrolled, setScrolled]              = useState(false);
  const [aksesModal, setAksesModal]          = useState<{ open: boolean; jenis: 'guru' | 'siswa' | 'lapor' | null }>({ open: false, jenis: null });
  const [kodeInput, setKodeInput]            = useState('');
  const [aksesLoading, setAksesLoading]      = useState(false);
  const kodeRef                              = useRef<HTMLInputElement>(null);
  const [guruProfil, setGuruProfil]          = useState<GuruProfil[]>([]);
  const [isLoadingGuru, setIsLoadingGuru]    = useState(true);
  const [semuaGuru, setSemuaGuru]            = useState(false);
  const [logoMitra, setLogoMitra]            = useState<{ id: string; nama: string; imageUrl: string; linkUrl: string | null }[]>([]);
  const [logoGagal, setLogoGagal]            = useState<Set<string>>(new Set());
  const navigate = useNavigate();

  const bukaModalAkses = (jenis: 'guru' | 'siswa' | 'lapor') => {
    setKodeInput('');
    setAksesModal({ open: true, jenis });
    setMobileOpen(false);
    setTimeout(() => kodeRef.current?.focus(), 100);
  };

  const verifikasiKode = async () => {
    if (kodeInput.length !== 6) {
      toast.error('Kode akses harus 6 karakter');
      return;
    }
    setAksesLoading(true);
    try {
      await api.post('/api/presensi/verify-akses', { jenis: aksesModal.jenis, kode: kodeInput });
      if (aksesModal.jenis === 'lapor') {
        sessionStorage.setItem('lapor_ok', '1');
        setAksesModal({ open: false, jenis: null });
        navigate('/lapor');
      } else {
        sessionStorage.setItem(`presensi_${aksesModal.jenis}_ok`, '1');
        setAksesModal({ open: false, jenis: null });
        navigate(`/presensi/${aksesModal.jenis}`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Kode akses salah');
    } finally {
      setAksesLoading(false);
    }
  };

  const cfg        = useSiteConfig();
  const schoolName = cfg.namaSekolah || 'Portal Sekolah';

  useEffect(() => {
    const SECTIONS = ['kontak', 'berita', 'guru', 'profil', 'beranda'];
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
      for (const id of SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 120) { setActiveSection(id); break; }
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    api.get('/api/berita?limit=4')
      .then((r: any) => setBeritaList(r.data || r.items || (Array.isArray(r) ? r : [])))
      .catch(() => {})
      .finally(() => setIsLoadingBerita(false));
    api.get('/api/dokumen?limit=5').then((r: any) => setDokumenList(Array.isArray(r) ? r : [])).catch(() => {});
    api.get('/api/agenda?limit=5').then((r: any) => setAgendaList(Array.isArray(r) ? r : [])).catch(() => {});
    api.get('/api/profil-guru')
      .then((r: any) => setGuruProfil(Array.isArray(r) ? r : []))
      .catch(() => {})
      .finally(() => setIsLoadingGuru(false));
    api.get('/api/logo-mitra').then((r: any) => setLogoMitra(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  const fiturItems: FiturItem[] = (() => {
    try {
      const p = cfg.fiturUnggulan ? JSON.parse(cfg.fiturUnggulan) : [];
      return Array.isArray(p) && p.length > 0 ? p : DEFAULT_FITUR;
    } catch { return DEFAULT_FITUR; }
  })();

  const misiLines = cfg.misi
    ? cfg.misi.split('\n').map(s => s.trim()).filter(Boolean)
    : DEFAULT_MISI;

  const namaKepsek = cfg.kepsekNama || cfg.kepsekJabatan || 'Kepala Sekolah';

  const stats = [
    { icon: Users,         value: cfg.statSiswaValue  || '—',  label: cfg.statSiswaLabel  || 'Siswa Aktif' },
    { icon: GraduationCap, value: cfg.statGuruValue   || '—',  label: cfg.statGuruLabel   || 'Tenaga Pendidik' },
    { icon: BookOpen,      value: cfg.statTahunValue  || '—',  label: cfg.statTahunLabel  || 'Berdiri Sejak' },
    { icon: Building2,     value: cfg.statRombelValue || '24', label: cfg.statRombelLabel || 'Rombel' },
  ];

  // Logo yang file-nya gagal dimuat disembunyikan, bukan tampil sebagai teks alt
  const logoTampil = logoMitra.filter(l => !logoGagal.has(l.id));
  const logoMarquee = logoTampil.length >= 4;

  const navLink = (active: boolean) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-navy-50 hover:text-navy-700 ${
      active ? 'text-navy-700 font-semibold' : 'text-ink/75'
    }`;

  const wilayah = cfg.alamat?.replace(/\s*\n\s*/g, ', ');
  const identitas = [
    { label: 'Jenjang', value: cfg.jenjang },
    { label: cfg.statTahunLabel || 'Berdiri Sejak', value: cfg.statTahunValue },
    { label: 'Alamat', value: wilayah, lebar: true },
    { label: cfg.kepsekJabatan || 'Kepala Sekolah', value: cfg.kepsekNama, lebar: true },
  ].filter(i => i.value);

  const aksesCepat = [
    { icon: Building2,     title: 'Profil Sekolah',    text: 'Visi, misi & sambutan',  aksi: () => scrollTo('profil') },
    { icon: Newspaper,     title: 'Berita & Kegiatan', text: 'Kabar terbaru sekolah',  aksi: () => navigate('/berita') },
    { icon: FileText,      title: 'Dokumen Sekolah',   text: 'Unduhan untuk umum',     aksi: () => navigate('/dokumen') },
    { icon: GraduationCap, title: 'Guru & Staf',       text: 'Kenali pendidik kami',   aksi: () => scrollTo('guru') },
  ];

  const kontak = [
    { icon: MapPin, label: 'Alamat',   value: cfg.alamat,   href: undefined },
    { icon: Phone,  label: 'Telepon',  value: cfg.telepon,  href: `tel:${cfg.telepon?.replace(/[^\d+]/g, '')}` },
    { icon: Phone,  label: 'WhatsApp', value: cfg.whatsapp, href: `https://wa.me/${cfg.whatsapp?.replace(/[^\d]/g, '')}` },
    { icon: Mail,   label: 'Email',    value: cfg.email,    href: `mailto:${cfg.email}` },
  ].filter(k => k.value);

  const [beritaUtama, ...beritaLain] = beritaList;
  const adaDokumenAgenda = dokumenList.length > 0 || agendaList.length > 0;

  return (
    <div className="tema-navi bg-bone-50 font-body text-ink/80 antialiased selection:bg-navy-200 selection:text-ink">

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
          <button onClick={() => scrollTo('beranda')} className="flex min-w-0 items-center gap-3 text-left">
            <Lambang logoUrl={cfg.logoUrl} nama={schoolName} className="h-11 w-11" />
            <span className="min-w-0">
              <span className="block truncate font-display text-base font-extrabold leading-tight text-ink sm:text-lg">{schoolName}</span>
              {cfg.jenjang && <span className="block truncate text-xs text-ink/60">Jenjang {cfg.jenjang}</span>}
            </span>
          </button>

          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Navigasi utama">
            {[
              { label: 'Beranda', id: 'beranda' },
              { label: 'Profil',  id: 'profil' },
              { label: 'Guru',    id: 'guru' },
              { label: 'Berita',  id: 'berita' },
              { label: 'Kontak',  id: 'kontak' },
            ].map(n => (
              <button key={n.id} onClick={() => scrollTo(n.id)} className={navLink(activeSection === n.id)}>{n.label}</button>
            ))}
            <button onClick={() => bukaModalAkses('lapor')} className={navLink(false)}>Lapor</button>

            {/* ── Dropdown Dashboard ── */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={`${navLink(false)} inline-flex items-center gap-1`}>Dashboard <ChevronDown className="h-3.5 w-3.5" /></button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="tema-navi min-w-[230px] rounded-xl p-1.5">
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
              <DropdownMenuContent align="start" className="tema-navi min-w-[190px] rounded-xl p-1.5">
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
        <SheetContent side="left" className="tema-navi font-body w-[300px] p-0 flex flex-col bg-surface" showCloseButton>
          <SheetHeader className="px-5 pt-5 pb-4 border-b border-outline-variant/30">
            <SheetTitle className="text-primary font-extrabold tracking-tight text-lg flex items-center gap-2">
              {cfg.logoUrl && <img src={cfg.logoUrl} alt={schoolName} className="w-7 h-7 rounded object-contain" />}
              {schoolName}
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
            {[
              { label: 'Beranda',     id: 'beranda',  icon: Home },
              { label: 'Profil',      id: 'profil',   icon: Users },
              { label: 'Daftar Guru', id: 'guru',     icon: GraduationCap },
              { label: 'Berita',      id: 'berita',   icon: Newspaper },
              { label: 'Kontak',      id: 'kontak',   icon: Phone },
            ].map(n => {
              const NavIcon = n.icon;
              return (
                <button
                  key={n.label}
                  onClick={() => { scrollTo(n.id); setMobileOpen(false); }}
                  className={`flex items-center gap-3 w-full text-left text-sm font-semibold py-2.5 px-3 rounded-lg transition-colors ${
                    activeSection === n.id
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

      {/* ══════════ HERO ══════════ */}
      <section id="beranda" className="relative isolate scroll-mt-24 overflow-hidden bg-navy-950 text-white">
        {cfg.heroImageUrl && (
          <img src={cfg.heroImageUrl} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        )}
        <div className={`absolute inset-0 -z-10 bg-gradient-to-br from-navy-700 via-navy-900 to-ink ${cfg.heroImageUrl ? 'opacity-90' : ''}`} />
        <div className="bg-kawung absolute inset-0 -z-10 text-white opacity-[0.05]" />
        <div className="absolute -right-32 -top-40 -z-10 h-[34rem] w-[34rem] rounded-full bg-navy-300/20 blur-3xl" />
        <div className="absolute -bottom-48 -left-24 -z-10 h-96 w-96 rounded-full bg-bone-200/10 blur-3xl" />

        <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 pb-32 pt-14 lg:grid-cols-12 lg:pb-40 lg:pt-24">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7"
          >
            {cfg.heroBadge && (
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-sm font-medium backdrop-blur">
                <BadgeCheck className="h-5 w-5 text-bone-300" /> {cfg.heroBadge}
              </p>
            )}
            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">
              {cfg.heroTitle || schoolName}
            </h1>
            {(cfg.heroSubtitle || cfg.tagline) && (
              <p className="mt-3 font-display text-2xl font-bold text-bone-300 text-balance sm:text-3xl">{cfg.heroSubtitle || cfg.tagline}</p>
            )}
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-bone-100/85">
              {cfg.deskripsi || 'Platform digital terintegrasi untuk seluruh ekosistem pendidikan sekolah.'}
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <button onClick={() => scrollTo('profil')} className={TOMBOL_TERANG}>
                Kenali Sekolah Kami <ArrowRight className="h-4 w-4" />
              </button>
              <Link to="/berita" className={TOMBOL_GARIS}>
                <Newspaper className="h-5 w-5" /> Berita & Kegiatan
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5"
          >
            <div className="relative mx-auto max-w-md rounded-[2rem] border border-white/10 bg-white/[0.07] p-8 shadow-2xl backdrop-blur">
              <div className="absolute -top-px left-12 right-12 h-px bg-gradient-to-r from-transparent via-bone-300 to-transparent" />
              <div className="mx-auto grid h-40 w-40 place-items-center rounded-full bg-white p-3 shadow-xl ring-8 ring-white/10">
                <Lambang logoUrl={cfg.logoUrl} nama={schoolName} className="h-full w-full text-4xl" />
              </div>
              <p className="mt-6 text-center text-xs font-semibold uppercase tracking-[0.25em] text-bone-300">Identitas Sekolah</p>
              {identitas.length > 0 ? (
                <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  {identitas.map(i => (
                    <div key={i.label} className={i.lebar ? 'col-span-2' : ''}>
                      <dt className="text-navy-200/80">{i.label}</dt>
                      <dd className="mt-0.5 font-semibold text-white">{i.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-4 text-center font-display text-lg font-bold">{schoolName}</p>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ══════════ AKSES CEPAT ══════════ */}
      <section className="relative z-10 mx-auto -mt-16 max-w-7xl px-6">
        <div className="grid gap-4 rounded-3xl bg-white p-3 shadow-xl shadow-ink/10 ring-1 ring-bone-200 sm:grid-cols-2 lg:grid-cols-4">
          {aksesCepat.map(({ icon: Icon, title, text, aksi }) => (
            <button key={title} onClick={aksi} className="group flex items-center gap-4 rounded-2xl p-4 text-left transition hover:bg-bone-100">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700 transition group-hover:bg-navy-700 group-hover:text-white">
                <Icon className="h-6 w-6" />
              </span>
              <span>
                <span className="block font-display font-bold text-ink">{title}</span>
                <span className="block text-sm text-ink/60">{text}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div id="profil" className="scroll-mt-20">
        {/* ══════════ SAMBUTAN ══════════ */}
        <section className="mx-auto max-w-7xl px-6 py-24">
          <div className="grid items-center gap-14 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <div className="relative mx-auto max-w-sm">
                <div className="absolute -left-4 -top-4 h-full w-full rounded-[2rem] bg-bone-300" />
                <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-700 to-navy-950">
                  {cfg.kepsekFotoUrl ? (
                    <img src={cfg.kepsekFotoUrl} alt={`Foto ${namaKepsek}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
                  ) : (
                    <>
                      <div className="bg-kawung absolute inset-0 text-white opacity-10" />
                      <span className="absolute inset-0 grid place-items-center font-display text-7xl font-extrabold text-white/90">{inisial(namaKepsek)}</span>
                    </>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 px-6 pb-5 pt-14">
                    <p className="font-display text-lg font-bold text-white">{namaKepsek}</p>
                    {cfg.kepsekNama && <p className="text-sm text-bone-300">{cfg.kepsekJabatan || 'Kepala Sekolah'}</p>}
                  </div>
                </div>
              </div>
            </Reveal>
            <Reveal delay={0.1} className="lg:col-span-7">
              <SectionHeading eyebrow="Sambutan" title="Sambutan Kepala Sekolah" />
              <span className="mt-8 block h-12 font-display text-7xl leading-none text-navy-700" aria-hidden="true">“</span>
              <div className="whitespace-pre-line text-lg leading-relaxed text-ink/75">
                {cfg.kepsekSambutan || `Selamat datang di website resmi ${schoolName}.`}
              </div>
              <div className="mt-8 flex items-center gap-4 border-t border-bone-200 pt-6">
                <span className="h-10 w-1 rounded-full bg-navy-700" />
                <div>
                  <p className="font-display font-bold text-ink">{namaKepsek}</p>
                  {cfg.kepsekNama && <p className="text-sm text-ink/60">{cfg.kepsekJabatan || 'Kepala Sekolah'}</p>}
                </div>
              </div>
            </Reveal>
          </div>

          {/* Statistik */}
          <dl className="mt-20 grid grid-cols-2 gap-y-8 rounded-3xl bg-ink px-6 py-10 text-white lg:grid-cols-4 lg:divide-x lg:divide-white/10">
            {stats.map(({ icon: Icon, value, label }) => (
              <div key={label} className="flex flex-col items-center px-4 text-center">
                <Icon className="h-6 w-6 text-bone-300" />
                <dd className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{value}</dd>
                <dt className="mt-1 text-sm text-bone-100/70">{label}</dt>
              </div>
            ))}
          </dl>
        </section>

        {/* ══════════ KEUNGGULAN ══════════ */}
        <section id="fitur" className="mx-auto max-w-7xl px-6 pb-24">
          <SectionHeading eyebrow="Keunggulan" title="Mengapa Memilih Kami" desc="Hal-hal yang kami utamakan dalam mendidik dan melayani siswa." center />
          <div className={`mt-14 grid gap-6 sm:grid-cols-2 ${fiturItems.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
            {fiturItems.map((item, i) => {
              const Icon = ICON_MAP[item.icon] || BookOpen;
              return (
                <Reveal key={i} delay={(i % 3) * 0.08} className="h-full">
                  <article className="group relative h-full overflow-hidden rounded-3xl border border-bone-200 bg-white p-8 transition hover:-translate-y-1 hover:border-navy-200 hover:shadow-xl hover:shadow-ink/5">
                    <span className="absolute right-6 top-4 font-display text-6xl font-extrabold text-bone-200 transition group-hover:text-navy-100" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-navy-600 to-navy-900 text-white shadow-lg shadow-navy-900/25">
                      <Icon className="h-7 w-7" />
                    </span>
                    <h3 className="relative mt-6 font-display text-xl font-bold text-ink">{item.title}</h3>
                    {item.desc && <p className="relative mt-3 leading-relaxed text-ink/70">{item.desc}</p>}
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* ══════════ VISI & MISI ══════════ */}
        <section className="relative overflow-hidden bg-bone-100 py-24">
          <div className="bg-kawung pointer-events-none absolute inset-0 text-navy-700 opacity-[0.035]" />
          <div className="relative mx-auto max-w-7xl px-6">
            <SectionHeading eyebrow="Profil Sekolah" title="Visi & Misi" desc="Arah dan komitmen kami dalam mendidik generasi yang berkarakter dan berprestasi." center />
            <div className="mt-14 grid gap-6 lg:grid-cols-5">
              {cfg.visi && (
                <Reveal className="lg:col-span-2">
                  <div className="relative isolate h-full overflow-hidden rounded-3xl bg-navy-800 p-8 text-white sm:p-10">
                    {cfg.profilImageUrl && (
                      <>
                        <img src={cfg.profilImageUrl} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />
                        <div className="absolute inset-0 -z-10 bg-navy-900/85" />
                      </>
                    )}
                    <div className="bg-kawung absolute inset-0 -z-10 text-white opacity-10" />
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-bone-200 text-ink"><Eye className="h-6 w-6" /></span>
                    <h3 className="mt-6 font-display text-sm font-bold uppercase tracking-[0.2em] text-bone-300">Visi</h3>
                    <p className="mt-3 whitespace-pre-line font-display text-2xl font-bold leading-snug">{cfg.visi}</p>
                  </div>
                </Reveal>
              )}
              <Reveal delay={0.08} className={cfg.visi ? 'lg:col-span-3' : 'lg:col-span-5'}>
                <div className="h-full rounded-3xl bg-white p-8 shadow-sm ring-1 ring-bone-200 sm:p-10">
                  <h3 className="font-display text-sm font-bold uppercase tracking-[0.2em] text-navy-700">Misi</h3>
                  <ol className="mt-6 space-y-5">
                    {misiLines.map((item, i) => (
                      <li key={i} className="flex gap-4">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-50 font-display text-sm font-bold text-navy-700 ring-1 ring-navy-100">{i + 1}</span>
                        <span className="pt-1 leading-relaxed text-ink/80">{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </Reveal>
            </div>
          </div>
        </section>
      </div>

      {/* ══════════ GURU ══════════ */}
      <section id="guru" className="mx-auto max-w-7xl scroll-mt-20 px-6 py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading eyebrow="Guru & Tenaga Pendidik" title="Pendidik yang Membimbing Siswa" />
          {guruProfil.length > GURU_AWAL && (
            <button onClick={() => setSemuaGuru(v => !v)} aria-expanded={semuaGuru} className={TAUTAN}>
              {semuaGuru ? 'Tampilkan lebih sedikit' : `Semua guru (${guruProfil.length})`}
              <ChevronDown className={`h-4 w-4 transition-transform ${semuaGuru ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
        {isLoadingGuru ? (
          <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="mx-auto aspect-square w-full max-w-44 rounded-3xl" />)}
          </div>
        ) : guruProfil.length === 0 ? (
          <Kosong icon={GraduationCap} judul="Data guru belum tersedia" teks="Profil tenaga pendidik akan segera ditampilkan." />
        ) : (
          <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {(semuaGuru ? guruProfil : guruProfil.slice(0, GURU_AWAL)).map(guru => (
              <figure key={guru.id} className="group text-center">
                <Avatar className="mx-auto aspect-square h-auto w-full max-w-44 rounded-3xl bg-gradient-to-br from-navy-600 to-navy-950 shadow-lg shadow-ink/10 ring-4 ring-white">
                  <AvatarImage src={guru.fotoUrl ?? undefined} alt={`Foto ${guru.nama}`} className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
                  <AvatarFallback className="relative h-full w-full rounded-none bg-transparent">
                    <span className="bg-kawung absolute inset-0 text-white opacity-10" />
                    <span className="font-display text-4xl font-extrabold text-white/90">{inisial(guru.nama)}</span>
                  </AvatarFallback>
                </Avatar>
                <figcaption className="mt-4">
                  <p className="font-display font-bold leading-snug text-ink">{guru.nama}</p>
                  {guru.mataPelajaran && <p className="mt-0.5 text-sm text-ink/60">{guru.mataPelajaran}</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* ══════════ BERITA ══════════ */}
      <section id="berita" className="scroll-mt-20 bg-bone-100 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading eyebrow="Berita & Kegiatan" title="Kabar Terbaru dari Sekolah" />
            <Link to="/berita" className={TAUTAN}>Semua berita <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {isLoadingBerita ? (
            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              <Skeleton className="aspect-[16/11] rounded-3xl" />
              <div className="grid content-start gap-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-36 rounded-3xl" />)}
              </div>
            </div>
          ) : !beritaUtama ? (
            <Kosong icon={Newspaper} judul="Belum ada berita" teks="Berita dan pengumuman sekolah akan tampil di sini." />
          ) : (
            <div className="mt-12 grid items-start gap-6 lg:grid-cols-2">
              <KartuBerita item={beritaUtama} utama />
              {beritaLain.length > 0 && (
                <div className="grid content-start gap-4">
                  {beritaLain.map(item => <KartuBerita key={item.id} item={item} />)}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ══════════ DOKUMEN & AGENDA ══════════ */}
      {adaDokumenAgenda && (
        <section className="mx-auto max-w-7xl px-6 pt-24">
          <div className={`grid gap-12 ${dokumenList.length > 0 && agendaList.length > 0 ? 'lg:grid-cols-2' : ''}`}>
            {agendaList.length > 0 && (
              <div className="min-w-0">
                <SectionHeading eyebrow="Kegiatan" title="Agenda Sekolah" />
                <ul className="mt-10 divide-y divide-bone-200 overflow-hidden rounded-3xl ring-1 ring-bone-200">
                  {agendaList.map(item => {
                    const d = new Date(item.waktu);
                    return (
                      <li key={item.id} className="flex items-center gap-5 bg-white p-5">
                        <span className="grid h-16 w-16 shrink-0 place-content-center rounded-2xl bg-navy-50 text-center leading-none text-navy-700">
                          <span className="font-display text-2xl font-extrabold">{d.getDate()}</span>
                          <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wider">{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display font-bold text-ink">{item.judul}</h3>
                          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink/60">
                            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                            {item.lokasi && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {item.lokasi}</span>}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {dokumenList.length > 0 && (
              <div className="min-w-0">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <SectionHeading eyebrow="Unduhan" title="Dokumen Sekolah" />
                  <Link to="/dokumen" className={TAUTAN}>Semua <ArrowRight className="h-4 w-4" /></Link>
                </div>
                <ul className="mt-10 divide-y divide-bone-200 overflow-hidden rounded-3xl ring-1 ring-bone-200">
                  {dokumenList.map(doc => (
                    <li key={doc.id}>
                      <a href={doc.linkDrive} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-5 bg-white p-5 transition hover:bg-bone-100">
                        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-navy-50 text-navy-700 transition group-hover:bg-navy-700 group-hover:text-white"><FileText className="h-6 w-6" /></span>
                        <span className="min-w-0 flex-1 font-display font-bold text-ink">{doc.judul}</span>
                        <ExternalLink className="h-5 w-5 shrink-0 text-ink/40" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ══════════ AJAKAN ══════════ */}
      <section className={`mx-auto max-w-7xl px-6 pb-16 ${adaDokumenAgenda ? 'pt-24' : 'pt-16'}`}>
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-700 to-ink px-8 py-12 text-white sm:px-14">
          <div className="bg-kawung absolute inset-0 text-white opacity-[0.07]" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-bone-300">Portal Sekolah</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Semua layanan sekolah dalam satu portal</h2>
              <p className="mt-3 text-lg text-bone-100/85">Ujian online, nilai, presensi, dan informasi akademik untuk siswa, guru, dan admin.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/login" className={TOMBOL_TERANG}><LogIn className="h-5 w-5" /> Masuk Portal</Link>
              <Link to="/dashboard-publik/kehadiran" className={TOMBOL_GARIS}><CalendarCheck className="h-5 w-5" /> Lihat Kehadiran</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════ LOGO MITRA ══════════ */}
      {logoTampil.length > 0 && (
        <section className="py-12 border-y border-bone-200 bg-white overflow-hidden">
          <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-ink/60 mb-8">Didukung Oleh</p>
          <div className={logoMarquee ? '[mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]' : ''}>
            <div className={logoMarquee ? 'flex w-max animate-marquee' : 'flex flex-wrap justify-center px-4'}>
              {(logoMarquee ? [...logoTampil, ...logoTampil] : logoTampil).map((logo, idx) => {
                const img = (
                  <img
                    src={logo.imageUrl} alt={logo.nama} title={logo.nama}
                    onError={() => setLogoGagal(prev => new Set(prev).add(logo.id))}
                    className="h-12 md:h-14 w-auto object-contain grayscale opacity-60 hover:grayscale-0 hover:opacity-100 transition-all duration-300"
                  />
                );
                return (
                  <div key={`${logo.id}-${idx}`} className="px-8 md:px-12 flex items-center shrink-0">
                    {logo.linkUrl ? <a href={logo.linkUrl} target="_blank" rel="noopener noreferrer">{img}</a> : img}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ══════════ KONTAK ══════════ */}
      <section id="kontak" className="scroll-mt-20 bg-bone-100 py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <SectionHeading eyebrow="Kontak" title="Hubungi & Kunjungi Kami" desc="Untuk informasi dan layanan sekolah, silakan hubungi kami." />
            {kontak.length > 0 ? (
              <ul className="mt-10 space-y-4">
                {kontak.map(({ icon: Icon, label, value, href }) => (
                  <li key={label} className="flex gap-4 rounded-2xl bg-white p-5 ring-1 ring-bone-200">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700"><Icon className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      <p className="text-sm text-ink/60">{label}</p>
                      {href
                        ? <a href={href} className="break-words font-medium text-ink hover:text-navy-700">{value}</a>
                        : <p className="whitespace-pre-line font-medium text-ink">{value}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-10 text-ink/60">Belum ada informasi kontak.</p>
            )}
          </div>
          <div className="min-h-80 overflow-hidden rounded-3xl bg-white ring-1 ring-bone-200 lg:col-span-3">
            {cfg.mapsEmbedUrl ? (
              <iframe src={cfg.mapsEmbedUrl} className="h-full min-h-80 w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" title={`Peta lokasi ${schoolName}`} />
            ) : (
              <div className="relative grid h-full min-h-80 place-items-center text-center">
                <div className="bg-kawung absolute inset-0 text-navy-700 opacity-[0.06]" />
                <div className="relative">
                  <MapPin className="mx-auto h-12 w-12 text-navy-700" />
                  <p className="mt-3 text-sm text-ink/60">Peta lokasi belum tersedia.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <SiteFooter />

      {/* ══════════ MODAL KODE AKSES → Shadcn Dialog ══════════ */}
      <Dialog
        open={aksesModal.open}
        onOpenChange={(open) => !open && setAksesModal({ open: false, jenis: null })}
      >
        <DialogContent className="tema-navi font-body max-w-sm rounded-2xl p-6 gap-0" showCloseButton={false}>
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
    </div>
  );
}
