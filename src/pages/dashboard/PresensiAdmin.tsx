import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import {
  Settings, Users, GraduationCap, Save, Trash2, Edit2, X,
  ChevronLeft, ChevronRight, Search, RefreshCw, MapPin, Clock,
  Image as ImageIcon, Download, KeyRound, Eye, EyeOff, Shuffle,
  ClipboardList, CalendarCheck, AlertTriangle, CheckCircle, ChevronDown, ShieldCheck,
} from 'lucide-react';
import InputAbsensi from './guru/InputAbsensi';
import { Button } from '../../components/ui/button';
import { ErrorState } from '../../components/ui/ErrorState';
import api from '../../lib/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Pengaturan {
  id?: string;
  latitudeSekolah: number;
  longitudeSekolah: number;
  radiusMeter: number;
  jamMasukDefault: string;
  jamPulangDefault: string;
  jamAutoCheckoutTrigger: string;
  jamAutoCheckoutWaktu: string;
  timezone: string;
}

interface PengaturanForm {
  koordinatSekolah: string; // Combined "lat, lng" format
  radiusMeter: number;
  jamMasukDefault: string;
  jamPulangDefault: string;
  jamAutoCheckoutTrigger: string;
  jamAutoCheckoutWaktu: string;
  timezone: string;
}

interface PresensiGuruRow {
  no: number; id: string; nama: string; nip: string;
  tanggal: string; waktuDatang: string | null; waktuPulang: string | null;
  durasi: number | null; autoCheckout: boolean; autoAbsent: boolean;
  fotoDatang: string | null; fotoPulang: string | null;
  keterlambatan: number; totalJam: number;
}

interface PresensiSiswaRow {
  no: number; id: string; nis: string; nama: string; kelas: string;
  tanggal: string; waktuDatang: string;
}

interface AbsensiRow {
  id: string; tanggal: string; status: string; keterangan: string | null; autoAbsent: boolean;
  siswa: { nama: string; nis: string; kelas: string };
  guru: { nama: string } | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const TZ_LABELS: Record<string, string> = {
  'Asia/Jakarta':  'WIB — Waktu Indonesia Barat (UTC+7)',
  'Asia/Makassar': 'WITA — Waktu Indonesia Tengah (UTC+8)',
  'Asia/Jayapura': 'WIT — Waktu Indonesia Timur (UTC+9)',
};

const fmtTime = (d: string | null, tz = 'Asia/Jakarta') =>
  d ? new Date(d).toLocaleTimeString('id-ID', { timeZone: tz, hour: '2-digit', minute: '2-digit' }) : '—';

const fmtDate = (d: string | null, tz = 'Asia/Jakarta') =>
  d ? new Date(d).toLocaleDateString('id-ID', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const fmtDurasi = (m: number | null) => {
  if (m === null) return '—';
  const h = Math.floor(m / 60), min = m % 60;
  return h > 0 ? `${h}j ${min}m` : `${min}m`;
};

// Konversi UTC ISO → "YYYY-MM-DDTHH:mm" dalam timezone sekolah untuk input datetime-local
const toDatetimeLocal = (d: string | null, tz = 'Asia/Jakarta') => {
  if (!d) return '';
  const local = new Date(d).toLocaleString('en-CA', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  return local.replace(', ', 'T').replace(/(\d{2}):(\d{2}).*/, '$1:$2');
};

const nowYear = new Date().getFullYear();
const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

// ── Sub-component: FotoThumb ──────────────────────────────────────────────────

function FotoThumb({ src, label }: { src: string | null; label: string }) {
  const [open, setOpen] = useState(false);
  if (!src) return <span className="text-on-surface-variant/40 text-sm">—</span>;
  return (
    <>
      <button onClick={() => setOpen(true)} className="group relative" title={`Lihat ${label}`}>
        <img src={src} alt={label} className="w-10 h-10 rounded-lg object-cover border border-bone-200 group-hover:scale-110 transition-transform" />
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <ImageIcon className="w-2.5 h-2.5 text-white" />
        </span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] m-0! bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <img src={src} alt={label} className="max-w-sm max-h-[80vh] rounded-2xl shadow-2xl object-contain" />
        </div>
      )}
    </>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

type Tab = 'pengaturan' | 'guru' | 'siswa' | 'absensi';

export default function PresensiAdmin() {
  const [tab, setTab] = useState<Tab>('guru');
  // Gagal memuat harus beda tampilan dengan data kosong
  const [gagalGuru, setGagalGuru] = useState(false);
  const [gagalSiswa, setGagalSiswa] = useState(false);
  const [gagalAbsensi, setGagalAbsensi] = useState(false);

  // ── Pengaturan state ─────────────────────────────────────────────────────
  const [cfg, setCfg] = useState<Pengaturan>({
    latitudeSekolah: 0, longitudeSekolah: 0, radiusMeter: 100,
    jamMasukDefault: '07:00', jamPulangDefault: '15:30',
    jamAutoCheckoutTrigger: '18:00', jamAutoCheckoutWaktu: '14:50',
    timezone: 'Asia/Jakarta',
  });
  const [cfgForm, setCfgForm] = useState<PengaturanForm>({
    koordinatSekolah: '',
    radiusMeter: 100,
    jamMasukDefault: '07:00',
    jamPulangDefault: '15:30',
    jamAutoCheckoutTrigger: '',
    jamAutoCheckoutWaktu: '',
    timezone: 'Asia/Jakarta',
  });
  const [savingCfg, setSavingCfg] = useState(false);

  // ── Kode Akses state ─────────────────────────────────────────────────────
  const [kodeGuru, setKodeGuru]           = useState('');
  const [kodeSiswa, setKodeSiswa]         = useState('');
  const [kodeLapor, setKodeLapor]         = useState('');
  const [kodeDashboard, setKodeDashboard] = useState('');
  const [showKodeGuru, setShowKodeGuru]   = useState(false);
  const [showKodeSiswa, setShowKodeSiswa] = useState(false);
  const [showKodeLapor, setShowKodeLapor] = useState(false);
  const [showKodeDashboard, setShowKodeDashboard] = useState(false);
  const [savingKode, setSavingKode]       = useState(false);
  const [loadingKode, setLoadingKode]     = useState(false);

  // ── Guru presensi state ──────────────────────────────────────────────────
  const [guruRows, setGuruRows]     = useState<PresensiGuruRow[]>([]);
  const [guruTotal, setGuruTotal]   = useState(0);
  const [guruPage, setGuruPage]     = useState(1);
  const [guruPages, setGuruPages]   = useState(1);
  const [loadingGuru, setLoadingGuru] = useState(false);
  const [guruTanggal, setGuruTanggal] = useState('');
  const [guruBulan, setGuruBulan]   = useState(String(new Date().getMonth() + 1));
  const [guruTahun, setGuruTahun]   = useState(String(nowYear));
  const [guruMode, setGuruMode]     = useState<'hari' | 'bulan'>('hari');
  const [editTarget, setEditTarget] = useState<PresensiGuruRow | null>(null);
  const [editDatang, setEditDatang] = useState('');
  const [editPulang, setEditPulang] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [delGuruId, setDelGuruId]   = useState<string | null>(null);
  const [deletingGuru, setDeletingGuru] = useState(false);

  // ── Siswa presensi state ─────────────────────────────────────────────────
  const [siswaRows, setSiswaRows]   = useState<PresensiSiswaRow[]>([]);
  const [siswaTotal, setSiswaTotal] = useState(0);
  const [siswaPage, setSiswaPage]   = useState(1);
  const [siswaPages, setSiswaPages] = useState(1);
  const [loadingSiswa, setLoadingSiswa] = useState(false);
  const [siswaTanggal, setSiswaTanggal] = useState('');
  const [siswaBulan, setSiswaBulan] = useState(String(new Date().getMonth() + 1));
  const [siswaTahun, setSiswaTahun] = useState(String(nowYear));
  const [siswaMode, setSiswaMode]   = useState<'hari' | 'bulan'>('hari');
  const [siswaSearch, setSiswaSearch] = useState('');
  const [delSiswaId, setDelSiswaId] = useState<string | null>(null);
  const [deletingSiswa, setDeletingSiswa] = useState(false);
  const [exportingGuru, setExportingGuru] = useState(false);
  const [exportingSiswa, setExportingSiswa] = useState(false);

  // ── Absensi siswa (tidak hadir) state ────────────────────────────────────
  const [siswaSubTab, setSiswaSubTab]       = useState<'hadir' | 'tidakHadir'>('hadir');
  const [absensiRows, setAbsensiRows]       = useState<AbsensiRow[]>([]);
  const [absensiTotal, setAbsensiTotal]     = useState(0);
  const [absensiPage, setAbsensiPage]       = useState(1);
  const [absensiPages, setAbsensiPages]     = useState(1);
  const [loadingAbsensi, setLoadingAbsensi] = useState(false);
  const [editAbsensi, setEditAbsensi]       = useState<AbsensiRow | null>(null);
  const [editAbsensiStatus, setEditAbsensiStatus] = useState('ALFA');
  const [editAbsensiKet, setEditAbsensiKet] = useState('');
  const [savingAbsensi, setSavingAbsensi]   = useState(false);
  const [delAbsensiId, setDelAbsensiId]     = useState<string | null>(null);
  const [deletingAbsensi, setDeletingAbsensi] = useState(false);

  // ── Auto-absent trigger state ─────────────────────────────────────────────
  const [triggeringAutoAbsent, setTriggeringAutoAbsent] = useState(false);

  // ── Load pengaturan ──────────────────────────────────────────────────────
  useEffect(() => {
    api.get('/api/presensi/pengaturan')
      .then((d: any) => {
        setCfg(d);
        // Convert to form format
        const koordinat = d.latitudeSekolah && d.longitudeSekolah
          ? `${d.latitudeSekolah}, ${d.longitudeSekolah}`
          : '';
        setCfgForm({
          koordinatSekolah:       koordinat,
          radiusMeter:            d.radiusMeter || 100,
          jamMasukDefault:        d.jamMasukDefault        || '07:00',
          jamPulangDefault:       d.jamPulangDefault       || '15:30',
          jamAutoCheckoutTrigger: d.jamAutoCheckoutTrigger ?? '',
          jamAutoCheckoutWaktu:   d.jamAutoCheckoutWaktu   ?? '',
          timezone:               d.timezone || 'Asia/Jakarta',
        });
      })
      .catch(() => {});
  }, []);

  // ── Helper: "hari ini" dalam timezone sekolah ────────────────────────────
  const todayInSchoolTZ = useCallback(() =>
    new Date().toLocaleDateString('en-CA', { timeZone: cfg.timezone || 'Asia/Jakarta' }),
  [cfg.timezone]);

  // ── Load guru presensi ───────────────────────────────────────────────────
  const loadGuru = useCallback(async (page = 1) => {
    setLoadingGuru(true);
    setGagalGuru(false);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (guruMode === 'hari' && guruTanggal) params.set('tanggal', guruTanggal);
      else if (guruMode === 'bulan') { params.set('bulan', guruBulan); params.set('tahun', guruTahun); }
      else params.set('tanggal', todayInSchoolTZ());

      const r: any = await api.get(`/api/presensi/guru/dashboard?${params}`);
      setGuruRows(r.data || []);
      setGuruTotal(r.total || 0);
      setGuruPage(r.page || 1);
      setGuruPages(r.totalPages || 1);
    } catch { setGagalGuru(true); toast.error('Gagal memuat data presensi guru'); }
    finally { setLoadingGuru(false); }
  }, [guruMode, guruTanggal, guruBulan, guruTahun, todayInSchoolTZ]);

  // ── Load siswa presensi ──────────────────────────────────────────────────
  const loadSiswa = useCallback(async (page = 1) => {
    setLoadingSiswa(true);
    setGagalSiswa(false);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (siswaSearch) params.set('search', siswaSearch);
      if (siswaMode === 'hari' && siswaTanggal) params.set('tanggal', siswaTanggal);
      else if (siswaMode === 'bulan') { params.set('bulan', siswaBulan); params.set('tahun', siswaTahun); }
      else params.set('tanggal', todayInSchoolTZ());

      const r: any = await api.get(`/api/presensi/siswa/dashboard?${params}`);
      setSiswaRows(r.data || []);
      setSiswaTotal(r.total || 0);
      setSiswaPage(r.page || 1);
      setSiswaPages(r.totalPages || 1);
    } catch { setGagalSiswa(true); toast.error('Gagal memuat data presensi siswa'); }
    finally { setLoadingSiswa(false); }
  }, [siswaMode, siswaTanggal, siswaBulan, siswaTahun, siswaSearch, todayInSchoolTZ]);

  // ── Load absensi siswa (tidak hadir) ────────────────────────────────────
  const loadAbsensi = useCallback(async (page = 1) => {
    setLoadingAbsensi(true);
    setGagalAbsensi(false);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      const today = todayInSchoolTZ();
      if (siswaMode === 'hari') {
        const tgl = siswaTanggal || today;
        params.set('dari', tgl);
        params.set('sampai', tgl);
      } else {
        const m = siswaBulan.padStart(2, '0');
        const lastDay = new Date(Number(siswaTahun), Number(siswaBulan), 0).getDate();
        params.set('dari', `${siswaTahun}-${m}-01`);
        params.set('sampai', `${siswaTahun}-${m}-${lastDay}`);
      }
      const r: any = await api.get(`/api/admin/absensi?${params}`);
      setAbsensiRows(r.data || []);
      setAbsensiTotal(r.total || 0);
      setAbsensiPage(r.page || 1);
      setAbsensiPages(r.totalPages || 1);
    } catch { setGagalAbsensi(true); toast.error('Gagal memuat data absensi siswa'); }
    finally { setLoadingAbsensi(false); }
  }, [siswaMode, siswaTanggal, siswaBulan, siswaTahun, todayInSchoolTZ]);

  // ── Trigger auto-absent manual ────────────────────────────────────────────
  const triggerAutoAbsent = async () => {
    setTriggeringAutoAbsent(true);
    try {
      await api.post('/api/presensi/auto-absent/trigger', {});
      toast.success('Auto-absent berhasil dijalankan. Halaman akan diperbarui...');
      setTimeout(() => { loadGuru(1); loadAbsensi(1); }, 500);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menjalankan auto-absent');
    } finally {
      setTriggeringAutoAbsent(false);
    }
  };

  useEffect(() => { if (tab === 'guru') loadGuru(1); }, [tab, loadGuru]);
  useEffect(() => {
    if (tab === 'siswa') {
      if (siswaSubTab === 'hadir') loadSiswa(1);
      else loadAbsensi(1);
    }
  }, [tab, siswaSubTab, loadSiswa, loadAbsensi]);
  useEffect(() => {
    if (tab === 'pengaturan') {
      setLoadingKode(true);
      api.get('/api/admin/pengaturan-presensi/kode-akses')
        .then((d: any) => {
          setKodeGuru(d.kodeAksesGuru || '');
          setKodeSiswa(d.kodeAksesSiswa || '');
          setKodeLapor(d.kodeAksesLapor || '');
          setKodeDashboard(d.kodeAksesDashboard || '');
        })
        .catch(() => {})
        .finally(() => setLoadingKode(false));
    }
  }, [tab]);

  // ── Save pengaturan ──────────────────────────────────────────────────────
  const savePengaturan = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validasi koordinat
    if (!cfgForm.koordinatSekolah.trim()) {
      toast.error('Koordinat sekolah wajib diisi');
      return;
    }

    const parts = cfgForm.koordinatSekolah.split(',').map(s => s.trim());
    if (parts.length !== 2 || isNaN(Number(parts[0])) || isNaN(Number(parts[1]))) {
      toast.error('Format koordinat tidak valid. Contoh: -5.148011, 119.549435');
      return;
    }

    setSavingCfg(true);
    try {
      await api.put('/api/presensi/pengaturan', cfgForm);
      toast.success('Pengaturan berhasil disimpan');
      // Reload untuk update
      const d: any = await api.get('/api/presensi/pengaturan');
      setCfg(d);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSavingCfg(false);
    }
  };

  // ── Simpan kode akses ────────────────────────────────────────────────────
  const saveKodeAkses = async () => {
    if (kodeGuru && kodeGuru.length !== 6) { toast.error('Kode akses guru harus 6 karakter'); return; }
    if (kodeSiswa && kodeSiswa.length !== 6) { toast.error('Kode akses siswa harus 6 karakter'); return; }
    if (kodeLapor && kodeLapor.length !== 6) { toast.error('Kode akses lapor harus 6 karakter'); return; }
    if (!/^[A-Z0-9]{6}$/.test(kodeDashboard)) { toast.error('Kode akses dashboard wajib 6 huruf atau angka'); return; }
    setSavingKode(true);
    try {
      await api.put('/api/admin/pengaturan-presensi/kode-akses', {
        kodeAksesGuru: kodeGuru || null,
        kodeAksesSiswa: kodeSiswa || null,
        kodeAksesLapor: kodeLapor || null,
        kodeAksesDashboard: kodeDashboard,
      });
      toast.success('Kode akses berhasil disimpan');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan kode akses');
    } finally {
      setSavingKode(false);
    }
  };

  const generateKode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  };

  // ── Edit guru presensi ───────────────────────────────────────────────────
  const openEdit = (row: PresensiGuruRow) => {
    setEditTarget(row);
    setEditDatang(toDatetimeLocal(row.waktuDatang, cfg.timezone));
    setEditPulang(toDatetimeLocal(row.waktuPulang, cfg.timezone));
  };

  const submitEdit = async () => {
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await api.patch(`/api/presensi/guru/${editTarget.id}`, {
        waktuDatang: editDatang || null,
        waktuPulang: editPulang || null,
      });
      toast.success('Data presensi diperbarui');
      setEditTarget(null);
      loadGuru(guruPage);
    } catch { toast.error('Gagal memperbarui presensi'); }
    finally { setSavingEdit(false); }
  };

  // ── Delete guru presensi ─────────────────────────────────────────────────
  const confirmDeleteGuru = async () => {
    if (!delGuruId) return;
    setDeletingGuru(true);
    try {
      await api.delete(`/api/presensi/guru/${delGuruId}`);
      toast.success('Data presensi guru dihapus');
      setDelGuruId(null);
      loadGuru(guruPage);
    } catch { toast.error('Gagal menghapus data'); }
    finally { setDeletingGuru(false); }
  };

  // ── Delete siswa presensi ────────────────────────────────────────────────
  const confirmDeleteSiswa = async () => {
    if (!delSiswaId) return;
    setDeletingSiswa(true);
    try {
      await api.delete(`/api/presensi/siswa/${delSiswaId}`);
      toast.success('Data presensi siswa dihapus');
      setDelSiswaId(null);
      loadSiswa(siswaPage);
    } catch { toast.error('Gagal menghapus data'); }
    finally { setDeletingSiswa(false); }
  };

  // ── Export Guru ───────────────────────────────────────────────────────────
  const exportGuruExcel = async () => {
    if (guruMode !== 'bulan') {
      toast.error('Export hanya tersedia untuk mode Per Bulan');
      return;
    }
    setExportingGuru(true);
    try {
      let token = localStorage.getItem('token');
      if (!token) {
        try {
          const raw = localStorage.getItem('auth-storage');
          if (raw) token = JSON.parse(raw)?.state?.token;
        } catch { /* ignore */ }
      }

      const url = `/api/admin/presensi/guru/export?bulan=${guruBulan}&tahun=${guruTahun}`;
      const resp = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (!resp.ok) throw new Error('Gagal mengunduh file');

      const blob = await resp.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = `Presensi-Guru-${guruBulan}-${guruTahun}.xlsx`;
      a.click();
      URL.revokeObjectURL(href);

      toast.success('File Excel berhasil diunduh');
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengunduh file');
    } finally {
      setExportingGuru(false);
    }
  };

  // ── Export Siswa ──────────────────────────────────────────────────────────
  const exportSiswaExcel = async () => {
    if (siswaMode !== 'bulan') {
      toast.error('Export hanya tersedia untuk mode Per Bulan');
      return;
    }
    setExportingSiswa(true);
    try {
      let token = localStorage.getItem('token');
      if (!token) {
        try {
          const raw = localStorage.getItem('auth-storage');
          if (raw) token = JSON.parse(raw)?.state?.token;
        } catch { /* ignore */ }
      }

      const url = `/api/admin/presensi/siswa/export?bulan=${siswaBulan}&tahun=${siswaTahun}`;
      const resp = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      if (!resp.ok) throw new Error('Gagal mengunduh file');

      const blob = await resp.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = `Presensi-Siswa-${siswaBulan}-${siswaTahun}.xlsx`;
      a.click();
      URL.revokeObjectURL(href);

      toast.success('File Excel berhasil diunduh');
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengunduh file');
    } finally {
      setExportingSiswa(false);
    }
  };

  // ── Shared Pagination ────────────────────────────────────────────────────
  const Pagination = ({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) => (
    <div className="flex items-center gap-1.5">
      <button onClick={() => onPage(page - 1)} disabled={page <= 1} className="p-2 border border-bone-200 rounded-lg hover:bg-white disabled:opacity-30 transition-all">
        <ChevronLeft className="w-4 h-4" />
      </button>
      {Array.from({ length: Math.min(5, pages) }, (_, i) => {
        const p = page <= 3 ? i + 1 : page - 2 + i;
        if (p < 1 || p > pages) return null;
        return (
          <button key={p} onClick={() => onPage(p)} className={`w-9 h-9 flex items-center justify-center rounded-lg font-semibold text-sm transition-colors ${p === page ? 'bg-primary text-white shadow-sm' : 'hover:bg-surface-container-high'}`}>
            {p}
          </button>
        );
      })}
      <button onClick={() => onPage(page + 1)} disabled={page >= pages} className="p-2 border border-bone-200 rounded-lg hover:bg-white disabled:opacity-30 transition-all">
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  // ── Shared Filter Bar ────────────────────────────────────────────────────
  const FilterBar = ({
    mode, onMode, tanggal, onTanggal, bulan, onBulan, tahun, onTahun, onApply,
  }: any) => (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex p-1 bg-surface-container rounded-xl">
        {(['hari', 'bulan'] as const).map(m => (
          <button key={m} onClick={() => onMode(m)} className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all capitalize ${mode === m ? 'bg-primary text-white' : 'text-on-surface-variant'}`}>
            Per {m === 'hari' ? 'Tanggal' : 'Bulan'}
          </button>
        ))}
      </div>

      {mode === 'hari' ? (
        <input type="date" value={tanggal} onChange={e => onTanggal(e.target.value)}
          className="px-3 py-2 border border-bone-200 rounded-xl text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none bg-white"
        />
      ) : (
        <>
          <select value={bulan} onChange={e => onBulan(e.target.value)}
            className="px-3 py-2 border border-bone-200 rounded-xl text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none bg-white">
            {MONTHS.map((m, i) => <option key={i} value={String(i + 1)}>{m}</option>)}
          </select>
          <select value={tahun} onChange={e => onTahun(e.target.value)}
            className="px-3 py-2 border border-bone-200 rounded-xl text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none bg-white">
            {[nowYear, nowYear - 1, nowYear - 2].map(y => <option key={y} value={String(y)}>{y}</option>)}
          </select>
        </>
      )}

      <button onClick={onApply} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary-container transition-colors">
        <RefreshCw className="w-4 h-4" /> Tampilkan
      </button>
    </div>
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex p-1 border border-bone-200 bg-white rounded-3xl w-fit max-w-full overflow-x-auto">
        {([
          { key: 'guru',        label: 'Presensi Guru',   Icon: GraduationCap },
          { key: 'siswa',       label: 'Presensi Siswa',  Icon: Users },
          { key: 'absensi',     label: 'Input Absensi',   Icon: ClipboardList },
          { key: 'pengaturan',  label: 'Pengaturan',      Icon: Settings },
        ] as { key: Tab; label: string; Icon: React.ElementType }[]).map(({ key, label, Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex shrink-0 items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${tab === key ? 'bg-primary text-white' : 'text-on-surface-variant hover:bg-bone-100'}`}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* ── TAB: Input Absensi ── */}
      {tab === 'absensi' && <InputAbsensi />}

      {/* ── TAB: Pengaturan ── */}
      {tab === 'pengaturan' && (
        <>
        <form onSubmit={savePengaturan} className="space-y-6 max-w-3xl">
          <div className="bg-white rounded-3xl border border-bone-200 p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-navy-50 rounded-xl flex items-center justify-center">
                <MapPin className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-on-surface">Geofencing Sekolah</h3>
                <p className="text-sm text-on-surface-variant">Koordinat dan radius untuk validasi lokasi guru</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-on-surface-variant">
                Koordinat Sekolah <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={cfgForm.koordinatSekolah}
                onChange={e => setCfgForm(p => ({ ...p, koordinatSekolah: e.target.value }))}
                className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none font-mono"
                placeholder="-5.148011655370297, 119.54943519565128"
                required
              />
              <div className="flex items-start gap-2 mt-2 p-3 bg-navy-50 border border-primary/20 rounded-lg">
                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div className="text-xs text-on-surface-variant space-y-1">
                  <p className="font-semibold text-primary">Cara mendapatkan koordinat:</p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Buka <a href="https://maps.google.com" target="_blank" rel="noopener" className="text-primary underline">Google Maps</a></li>
                    <li>Klik kanan pada lokasi sekolah</li>
                    <li>Klik koordinat yang muncul di bagian atas (contoh: -5.148011, 119.549435)</li>
                    <li>Koordinat akan otomatis tersalin, paste di sini</li>
                  </ol>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-on-surface-variant">
                Radius Maksimal (meter) <span className="text-error">*</span>
              </label>
              <input
                type="number"
                min="10"
                max="5000"
                value={cfgForm.radiusMeter}
                onChange={e => setCfgForm(p => ({ ...p, radiusMeter: Number(e.target.value) }))}
                className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none"
                placeholder="100"
                required
              />
              <p className="text-xs text-error font-medium">
                ⚠️ Guru hanya bisa presensi jika berada dalam radius {cfgForm.radiusMeter} meter dari sekolah
              </p>
            </div>

            {/* Preview Map Link */}
            {cfgForm.koordinatSekolah && cfgForm.koordinatSekolah.includes(',') && (
              <div className="p-4 bg-surface-container rounded-lg border border-bone-200">
                <p className="text-xs font-semibold text-on-surface-variant mb-2">Preview Lokasi:</p>
                <a
                  href={`https://www.google.com/maps?q=${cfgForm.koordinatSekolah.trim()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline flex items-center gap-2"
                >
                  <MapPin className="w-4 h-4" />
                  Lihat di Google Maps
                </a>
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-bone-200 p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-navy-50 rounded-xl flex items-center justify-center">
                <Clock className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-on-surface">Jam Default & Zona Waktu</h3>
                <p className="text-sm text-on-surface-variant">Batas waktu presensi, auto-checkout, dan zona waktu sekolah</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-on-surface-variant">Zona Waktu Sekolah</label>
              <div className="grid grid-cols-3 gap-3">
                {(Object.entries(TZ_LABELS) as [string, string][]).map(([val, label]) => {
                  const [kode, ...rest] = label.split(' — ');
                  return (
                    <label
                      key={val}
                      className={`cursor-pointer rounded-xl border-2 p-3 transition-colors ${cfgForm.timezone === val ? 'border-primary bg-navy-50' : 'border-bone-200 hover:border-primary/40'}`}
                    >
                      <input
                        type="radio"
                        name="timezone"
                        value={val}
                        checked={cfgForm.timezone === val}
                        onChange={() => setCfgForm(p => ({ ...p, timezone: val }))}
                        className="sr-only"
                      />
                      <div className="font-bold text-sm text-primary">{kode}</div>
                      <div className="text-xs text-on-surface-variant mt-0.5">{rest.join(' — ')}</div>
                    </label>
                  );
                })}
              </div>
              <p className="text-xs text-on-surface-variant">Zona waktu dipakai untuk pencatatan jam presensi dan laporan</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant">Jam Masuk Default</label>
                <input
                  type="time"
                  value={cfgForm.jamMasukDefault}
                  onChange={e => setCfgForm(p => ({ ...p, jamMasukDefault: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none"
                  required
                />
                <p className="text-xs text-on-surface-variant">Untuk hitung keterlambatan</p>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant">Jam Pulang Default</label>
                <input
                  type="time"
                  value={cfgForm.jamPulangDefault}
                  onChange={e => setCfgForm(p => ({ ...p, jamPulangDefault: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none"
                  required
                />
                <p className="text-xs text-on-surface-variant">Referensi jam kerja selesai</p>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-amber-800">Pengaturan Auto-Checkout Guru</p>
                {cfgForm.jamAutoCheckoutTrigger.trim() && cfgForm.jamAutoCheckoutWaktu.trim() ? (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Aktif</span>
                ) : (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-bone-100 text-on-surface-variant">Nonaktif</span>
                )}
              </div>
              <p className="text-xs text-amber-700">Jika guru belum presensi pulang sampai jam trigger, sistem otomatis mencatat jam pulang sesuai jam yang dikonfigurasi. Opsional — kosongkan kedua field untuk menonaktifkan fitur ini.</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-on-surface-variant">Jam Trigger Auto-Checkout</label>
                  <input
                    type="time"
                    value={cfgForm.jamAutoCheckoutTrigger}
                    onChange={e => setCfgForm(p => ({ ...p, jamAutoCheckoutTrigger: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none bg-white"
                  />
                  <p className="text-xs text-on-surface-variant">Jam sistem mulai proses auto-checkout. Kosongkan untuk menonaktifkan.</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-on-surface-variant">Jam Pulang yang Dicatat</label>
                  <input
                    type="time"
                    value={cfgForm.jamAutoCheckoutWaktu}
                    onChange={e => setCfgForm(p => ({ ...p, jamAutoCheckoutWaktu: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none bg-white"
                  />
                  <p className="text-xs text-on-surface-variant">Jam yang di-set sebagai waktu pulang otomatis. Kosongkan untuk menonaktifkan.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={savingCfg} className="gap-2 px-8">
              {savingCfg ? 'Menyimpan...' : <><Save className="w-4 h-4" /> Simpan Pengaturan</>}
            </Button>
          </div>
        </form>

        {/* ── Kode Akses Presensi ── */}
        <div className="bg-white rounded-3xl border border-bone-200 p-6 space-y-6 max-w-3xl mt-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-navy-50 rounded-xl flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-on-surface">Kode Akses</h3>
              <p className="text-sm text-on-surface-variant">Kode 6 karakter untuk membuka presensi, lapor potensi, dan dashboard publik</p>
            </div>
          </div>

          {loadingKode ? (
            <p className="text-sm text-on-surface-variant">Memuat kode akses...</p>
          ) : (
            <div className="space-y-4">
              {/* Kode Guru */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant flex items-center gap-2">
                  <GraduationCap className="w-4 h-4" /> Kode Akses Presensi Guru
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showKodeGuru ? 'text' : 'password'}
                      value={kodeGuru}
                      maxLength={6}
                      onChange={e => setKodeGuru(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm font-mono tracking-widest focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none pr-10"
                      placeholder="6 karakter"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKodeGuru(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                    >
                      {showKodeGuru ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKodeGuru(generateKode())}
                    title="Generate kode acak"
                    className="px-3 py-2.5 rounded-lg border border-bone-200 hover:bg-surface-container text-on-surface-variant transition-colors"
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-on-surface-variant">Bila dikosongkan, halaman presensi guru tidak bisa dibuka</p>
              </div>

              {/* Kode Siswa */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant flex items-center gap-2">
                  <Users className="w-4 h-4" /> Kode Akses Presensi Siswa
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showKodeSiswa ? 'text' : 'password'}
                      value={kodeSiswa}
                      maxLength={6}
                      onChange={e => setKodeSiswa(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm font-mono tracking-widest focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none pr-10"
                      placeholder="6 karakter"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKodeSiswa(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                    >
                      {showKodeSiswa ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKodeSiswa(generateKode())}
                    title="Generate kode acak"
                    className="px-3 py-2.5 rounded-lg border border-bone-200 hover:bg-surface-container text-on-surface-variant transition-colors"
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-on-surface-variant">Bila dikosongkan, halaman presensi siswa tidak bisa dibuka</p>
              </div>

              {/* Kode Lapor */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" /> Kode Akses Lapor Potensi
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showKodeLapor ? 'text' : 'password'}
                      value={kodeLapor}
                      maxLength={6}
                      onChange={e => setKodeLapor(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm font-mono tracking-widest focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none pr-10"
                      placeholder="6 karakter"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKodeLapor(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                    >
                      {showKodeLapor ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKodeLapor(generateKode())}
                    title="Generate kode acak"
                    className="px-3 py-2.5 rounded-lg border border-bone-200 hover:bg-surface-container text-on-surface-variant transition-colors"
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-on-surface-variant">Bila dikosongkan, halaman lapor potensi tidak bisa dibuka</p>
              </div>

              {/* Kode Dashboard */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" /> Kode Akses Dashboard Publik
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showKodeDashboard ? 'text' : 'password'}
                      value={kodeDashboard}
                      maxLength={6}
                      onChange={e => setKodeDashboard(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm font-mono tracking-widest focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none pr-10"
                      placeholder="6 karakter"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKodeDashboard(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                    >
                      {showKodeDashboard ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKodeDashboard(generateKode())}
                    title="Generate kode acak"
                    className="px-3 py-2.5 rounded-lg border border-bone-200 hover:bg-surface-container text-on-surface-variant transition-colors"
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-on-surface-variant">Wajib diisi. Dipakai untuk Dashboard Kehadiran, Potensi, dan Tugas. Mengganti kode langsung menutup akses lama.</p>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={saveKodeAkses} disabled={savingKode} className="gap-2 px-8">
                  {savingKode ? 'Menyimpan...' : <><Save className="w-4 h-4" /> Simpan Kode Akses</>}
                </Button>
              </div>
            </div>
          )}
        </div>
        </>
      )}

      {/* ── TAB: Presensi Guru ── */}
      {tab === 'guru' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between gap-3">
            <FilterBar
              mode={guruMode} onMode={setGuruMode}
              tanggal={guruTanggal} onTanggal={setGuruTanggal}
              bulan={guruBulan} onBulan={setGuruBulan}
              tahun={guruTahun} onTahun={setGuruTahun}
              onApply={() => loadGuru(1)}
            />
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-sm text-on-surface-variant">
                {guruTotal} data ditemukan
              </p>
              <button
                onClick={triggerAutoAbsent}
                disabled={triggeringAutoAbsent}
                className="flex items-center gap-2 px-4 py-2 bg-amber-700 text-white rounded-xl text-sm font-semibold hover:bg-amber-800 transition-colors disabled:opacity-50"
                title="Tandai guru yang belum hadir hari ini sebagai tidak hadir"
              >
                {triggeringAutoAbsent ? (
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                Tandai Tidak Hadir
              </button>
              {guruMode === 'bulan' && (
                <button
                  onClick={exportGuruExcel}
                  disabled={exportingGuru}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700 transition-colors disabled:opacity-50"
                >
                  {exportingGuru ? (
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Export Excel
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto"><table className="w-full min-w-max text-left border-collapse">
              <thead>
                <tr className="border-b border-bone-200 bg-bone-50">
                  {['No','Nama Guru','Tanggal','Status','Jam Datang','Jam Pulang','Keterlambatan','Total Jam','Aksi'].map(h => (
                    <th key={h} className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-bone-200">
                {loadingGuru ? (
                  <tr><td colSpan={9} className="px-5 py-10 text-center text-on-surface-variant">Memuat data...</td></tr>
                ) : gagalGuru ? (
                  <tr><td colSpan={9}><ErrorState className="sticky left-0 w-[calc(100vw-2rem)] max-w-full" message="Data presensi guru gagal dimuat." onRetry={() => loadGuru(1)} /></td></tr>
                ) : guruRows.length === 0 ? (
                  <tr><td colSpan={9} className="px-5 py-10 text-center text-on-surface-variant">Tidak ada data presensi untuk filter ini</td></tr>
                ) : guruRows.map(row => {
                  const isAbsent = row.autoAbsent && !row.waktuDatang;
                  return (
                  <tr key={row.id} className={`hover:bg-navy-50 transition-colors group ${isAbsent ? 'bg-red-50/40' : ''}`}>
                    <td className="px-4 py-3 text-on-surface-variant">{row.no}</td>
                    <td className="px-4 py-3 font-medium text-on-surface">{row.nama}</td>
                    <td className="px-4 py-3 text-on-surface-variant">{fmtDate(row.tanggal, cfg.timezone)}</td>
                    <td className="px-4 py-3">
                      {isAbsent ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Tidak Hadir
                        </span>
                      ) : row.waktuDatang ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                          <CheckCircle className="w-3 h-3" /> Hadir
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 bg-bone-100 text-on-surface-variant rounded-full text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-on-surface-variant">{isAbsent ? <span className="text-red-400">—</span> : fmtTime(row.waktuDatang, cfg.timezone)}</td>
                    <td className="px-4 py-3 text-on-surface-variant">{isAbsent ? <span className="text-red-400">—</span> : fmtTime(row.waktuPulang, cfg.timezone)}</td>
                    <td className="px-4 py-3 text-on-surface-variant">
                      {isAbsent ? (
                        <span className="text-red-500 font-medium text-xs">Tidak Hadir</span>
                      ) : row.keterlambatan > 0 ? (
                        <span className="text-error font-medium">{row.keterlambatan} menit</span>
                      ) : row.waktuDatang ? (
                        <span className="text-green-600 font-medium">Tepat Waktu</span>
                      ) : (
                        <span className="text-on-surface-variant">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-on-surface-variant">{isAbsent ? '—' : fmtDurasi(row.totalJam)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(row)} className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors" title="Edit">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => setDelGuruId(row.id)} className="p-2 text-error hover:bg-error/10 rounded-lg transition-colors" title="Hapus">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table></div>

            {guruPages > 1 && (
              <div className="px-5 py-4 bg-bone-50 border-t border-bone-200 flex justify-between items-center">
                <p className="text-sm text-on-surface-variant">Hal {guruPage} dari {guruPages} · {guruTotal} total</p>
                <Pagination page={guruPage} pages={guruPages} onPage={p => { setGuruPage(p); loadGuru(p); }} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: Presensi Siswa ── */}
      {tab === 'siswa' && (
        <div className="space-y-4">
          {/* Sub-tab: Hadir / Tidak Hadir */}
          <div className="flex items-center gap-3 flex-wrap justify-between">
            <div className="flex p-1 bg-surface-container rounded-xl">
              <button onClick={() => setSiswaSubTab('hadir')} className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${siswaSubTab === 'hadir' ? 'bg-primary text-white' : 'text-on-surface-variant'}`}>
                Hadir ({siswaTotal})
              </button>
              <button onClick={() => setSiswaSubTab('tidakHadir')} className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${siswaSubTab === 'tidakHadir' ? 'bg-white text-error shadow-sm' : 'text-on-surface-variant'}`}>
                Tidak Hadir ({absensiTotal})
              </button>
            </div>
            <button
              onClick={triggerAutoAbsent}
              disabled={triggeringAutoAbsent}
              className="flex items-center gap-2 px-4 py-2 bg-amber-700 text-white rounded-xl text-sm font-semibold hover:bg-amber-800 transition-colors disabled:opacity-50"
              title="Tandai siswa yang belum hadir hari ini sebagai ALFA otomatis"
            >
              {triggeringAutoAbsent ? (
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
              Tandai Tidak Hadir
            </button>
          </div>

          <div className="flex flex-wrap justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <FilterBar
                mode={siswaMode} onMode={setSiswaMode}
                tanggal={siswaTanggal} onTanggal={setSiswaTanggal}
                bulan={siswaBulan} onBulan={setSiswaBulan}
                tahun={siswaTahun} onTahun={setSiswaTahun}
                onApply={() => siswaSubTab === 'hadir' ? loadSiswa(1) : loadAbsensi(1)}
              />
              {siswaSubTab === 'hadir' && (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-outline" />
                  <input
                    type="text" value={siswaSearch} onChange={e => setSiswaSearch(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && loadSiswa(1)}
                    placeholder="Cari nama atau NIS..."
                    className="pl-9 pr-4 py-2 border border-bone-200 rounded-xl text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none bg-white w-52"
                  />
                </div>
              )}
            </div>
            <div className="flex items-center gap-3">
              {siswaSubTab === 'hadir' && siswaMode === 'bulan' && (
                <button onClick={exportSiswaExcel} disabled={exportingSiswa}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700 transition-colors disabled:opacity-50">
                  {exportingSiswa ? <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Download className="w-4 h-4" />}
                  Export Excel
                </button>
              )}
            </div>
          </div>

          {/* Tabel Hadir */}
          {siswaSubTab === 'hadir' && (
          <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto"><table className="w-full min-w-max text-left border-collapse">
              <thead>
                <tr className="border-b border-bone-200 bg-bone-50">
                  {['No','NIS','Nama Siswa','Kelas','Jam Datang','Tanggal','Aksi'].map(h => (
                    <th key={h} className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-bone-200">
                {loadingSiswa ? (
                  <tr><td colSpan={7} className="px-5 py-10 text-center text-on-surface-variant">Memuat data...</td></tr>
                ) : gagalSiswa ? (
                  <tr><td colSpan={7}><ErrorState className="sticky left-0 w-[calc(100vw-2rem)] max-w-full" message="Data presensi siswa gagal dimuat." onRetry={() => loadSiswa(1)} /></td></tr>
                ) : siswaRows.length === 0 ? (
                  <tr><td colSpan={7} className="px-5 py-10 text-center text-on-surface-variant">Tidak ada data presensi untuk filter ini</td></tr>
                ) : siswaRows.map(row => (
                  <tr key={row.id} className="hover:bg-navy-50 transition-colors group">
                    <td className="px-4 py-3 text-on-surface-variant">{row.no}</td>
                    <td className="px-4 py-3 font-mono font-medium text-on-surface">{row.nis}</td>
                    <td className="px-4 py-3 font-medium text-on-surface">{row.nama}</td>
                    <td className="px-4 py-3 text-on-surface-variant">{row.kelas}</td>
                    <td className="px-4 py-3 text-on-surface-variant">{fmtTime(row.waktuDatang, cfg.timezone)}</td>
                    <td className="px-4 py-3 text-on-surface-variant">{fmtDate(row.tanggal, cfg.timezone)}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => setDelSiswaId(row.id)} className="p-2 text-error hover:bg-error/10 rounded-lg transition-colors" title="Hapus">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>

            {siswaPages > 1 && (
              <div className="px-5 py-4 bg-bone-50 border-t border-bone-200 flex justify-between items-center">
                <p className="text-sm text-on-surface-variant">Hal {siswaPage} dari {siswaPages} · {siswaTotal} total</p>
                <Pagination page={siswaPage} pages={siswaPages} onPage={p => { setSiswaPage(p); loadSiswa(p); }} />
              </div>
            )}
          </div>
          )}

          {/* Tabel Tidak Hadir (AbsensiSiswa) */}
          {siswaSubTab === 'tidakHadir' && (
          <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto"><table className="w-full min-w-max text-left border-collapse">
              <thead>
                <tr className="border-b border-bone-200 bg-bone-50">
                  {['Tanggal','NIS','Nama Siswa','Kelas','Status','Keterangan','Sumber','Aksi'].map(h => (
                    <th key={h} className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-bone-200">
                {loadingAbsensi ? (
                  <tr><td colSpan={8} className="px-5 py-10 text-center text-on-surface-variant">Memuat data...</td></tr>
                ) : gagalAbsensi ? (
                  <tr><td colSpan={8}><ErrorState className="sticky left-0 w-[calc(100vw-2rem)] max-w-full" message="Data absensi siswa gagal dimuat." onRetry={() => loadAbsensi(1)} /></td></tr>
                ) : absensiRows.length === 0 ? (
                  <tr><td colSpan={8} className="px-5 py-10 text-center text-on-surface-variant">Tidak ada data ketidakhadiran untuk filter ini</td></tr>
                ) : absensiRows.map(row => (
                  <tr key={row.id} className={`hover:bg-navy-50 transition-colors group ${row.autoAbsent ? 'bg-red-50/30' : ''}`}>
                    <td className="px-4 py-3 text-on-surface-variant text-sm">{row.tanggal}</td>
                    <td className="px-4 py-3 font-mono text-sm text-on-surface">{row.siswa.nis}</td>
                    <td className="px-4 py-3 font-medium text-on-surface text-sm">{row.siswa.nama}</td>
                    <td className="px-4 py-3 text-on-surface-variant text-sm">{row.siswa.kelas}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                        row.status === 'SAKIT' ? 'bg-yellow-100 text-yellow-700'
                        : row.status === 'IZIN' ? 'bg-navy-50 text-primary'
                        : 'bg-red-100 text-red-700'
                      }`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-on-surface-variant text-sm max-w-[180px] truncate">{row.keterangan || '—'}</td>
                    <td className="px-4 py-3">
                      {row.autoAbsent ? (
                        <span className="text-[10px] bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-semibold">Auto</span>
                      ) : (
                        <span className="text-[10px] bg-bone-100 text-on-surface-variant px-2 py-0.5 rounded-full">Manual</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => { setEditAbsensi(row); setEditAbsensiStatus(row.status); setEditAbsensiKet(row.keterangan || ''); }}
                          className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors" title="Edit">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => setDelAbsensiId(row.id)} className="p-2 text-error hover:bg-error/10 rounded-lg transition-colors" title="Hapus">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>

            {absensiPages > 1 && (
              <div className="px-5 py-4 bg-bone-50 border-t border-bone-200 flex justify-between items-center">
                <p className="text-sm text-on-surface-variant">Hal {absensiPage} dari {absensiPages} · {absensiTotal} total</p>
                <Pagination page={absensiPage} pages={absensiPages} onPage={p => { setAbsensiPage(p); loadAbsensi(p); }} />
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* ── Edit Guru Modal ── */}
      {editTarget && (
        <div className="fixed inset-0 z-[60] m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white rounded-3xl border border-bone-200 shadow-xl">
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-bone-200">
              <h3 className="font-semibold text-on-surface">Edit Presensi Guru</h3>
              <button onClick={() => setEditTarget(null)} className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant"><X className="w-4 h-4" /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <p className="text-sm font-medium text-primary">{editTarget.nama}</p>
              <p className="text-xs text-on-surface-variant">{fmtDate(editTarget.tanggal, cfg.timezone)}</p>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant">Jam Datang</label>
                <input type="datetime-local" value={editDatang} onChange={e => setEditDatang(e.target.value)}
                  className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant">Jam Pulang <span className="text-on-surface-variant/60">(kosongkan jika belum)</span></label>
                <input type="datetime-local" value={editPulang} onChange={e => setEditPulang(e.target.value)}
                  className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none" />
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <Button variant="outline" onClick={() => setEditTarget(null)} disabled={savingEdit} className="flex-1">Batal</Button>
              <Button onClick={submitEdit} disabled={savingEdit} className="flex-1">
                {savingEdit ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm Delete Guru ── */}
      {delGuruId && (
        <div className="fixed inset-0 z-[60] m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-bone-200 shadow-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-error-container rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 text-error" />
            </div>
            <h3 className="font-semibold text-on-surface">Hapus data presensi ini?</h3>
            <p className="text-sm text-on-surface-variant">Data yang dihapus tidak bisa dikembalikan.</p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setDelGuruId(null)} disabled={deletingGuru} className="flex-1">Batal</Button>
              <Button variant="destructive" onClick={confirmDeleteGuru} disabled={deletingGuru} className="flex-1">
                {deletingGuru ? 'Menghapus...' : 'Hapus'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm Delete Siswa ── */}
      {delSiswaId && (
        <div className="fixed inset-0 z-[60] m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-bone-200 shadow-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-error-container rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 text-error" />
            </div>
            <h3 className="font-semibold text-on-surface">Hapus data presensi ini?</h3>
            <p className="text-sm text-on-surface-variant">Data yang dihapus tidak bisa dikembalikan.</p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setDelSiswaId(null)} disabled={deletingSiswa} className="flex-1">Batal</Button>
              <Button variant="destructive" onClick={confirmDeleteSiswa} disabled={deletingSiswa} className="flex-1">
                {deletingSiswa ? 'Menghapus...' : 'Hapus'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Absensi Siswa Modal ── */}
      {editAbsensi && (
        <div className="fixed inset-0 z-[60] m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white rounded-3xl border border-bone-200 shadow-xl">
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-bone-200">
              <h3 className="font-semibold text-on-surface">Edit Ketidakhadiran Siswa</h3>
              <button onClick={() => setEditAbsensi(null)} className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant"><X className="w-4 h-4" /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <p className="text-sm font-medium text-primary">{editAbsensi.siswa.nama}</p>
              <p className="text-xs text-on-surface-variant">{editAbsensi.siswa.kelas} · {editAbsensi.tanggal}</p>
              {editAbsensi.autoAbsent && (
                <div className="flex items-center gap-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
                  <p className="text-xs text-orange-800">Data ini dibuat otomatis. Ubah status jika diperlukan.</p>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant">Status Ketidakhadiran</label>
                <div className="flex gap-3">
                  {['SAKIT','IZIN','ALFA'].map(s => (
                    <label key={s} className={`flex-1 py-2 text-center rounded-xl border-2 cursor-pointer text-sm font-semibold transition-all ${editAbsensiStatus === s ? 'border-primary bg-navy-50 text-primary' : 'border-bone-200 text-on-surface-variant hover:border-primary/40'}`}>
                      <input type="radio" value={s} checked={editAbsensiStatus === s} onChange={() => setEditAbsensiStatus(s)} className="sr-only" />
                      {s}
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-on-surface-variant">Keterangan <span className="text-on-surface-variant/60">(opsional)</span></label>
                <input type="text" value={editAbsensiKet} onChange={e => setEditAbsensiKet(e.target.value)}
                  placeholder="Misal: Sakit demam, surat terlampir"
                  className="w-full px-3 py-2.5 border border-bone-200 rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none" />
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <Button variant="outline" onClick={() => setEditAbsensi(null)} disabled={savingAbsensi} className="flex-1">Batal</Button>
              <Button onClick={async () => {
                setSavingAbsensi(true);
                try {
                  await api.put(`/api/admin/absensi/${editAbsensi.id}`, { status: editAbsensiStatus, keterangan: editAbsensiKet });
                  toast.success('Data absensi diperbarui');
                  setEditAbsensi(null);
                  loadAbsensi(absensiPage);
                } catch { toast.error('Gagal memperbarui absensi'); }
                finally { setSavingAbsensi(false); }
              }} disabled={savingAbsensi} className="flex-1">
                {savingAbsensi ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm Delete Absensi ── */}
      {delAbsensiId && (
        <div className="fixed inset-0 z-[60] m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-bone-200 shadow-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-error-container rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 text-error" />
            </div>
            <h3 className="font-semibold text-on-surface">Hapus data absensi ini?</h3>
            <p className="text-sm text-on-surface-variant">Data yang dihapus tidak bisa dikembalikan.</p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setDelAbsensiId(null)} disabled={deletingAbsensi} className="flex-1">Batal</Button>
              <Button variant="destructive" onClick={async () => {
                setDeletingAbsensi(true);
                try {
                  await api.delete(`/api/admin/absensi/${delAbsensiId}`);
                  toast.success('Data absensi dihapus');
                  setDelAbsensiId(null);
                  loadAbsensi(absensiPage);
                } catch { toast.error('Gagal menghapus data'); }
                finally { setDeletingAbsensi(false); }
              }} disabled={deletingAbsensi} className="flex-1">
                {deletingAbsensi ? 'Menghapus...' : 'Hapus'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
