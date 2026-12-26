import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import { LogIn, Timer, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { ambilTokenAkses, AKSES_HABIS, type DetailAksesHabis } from '../lib/aksesDashboard';
import { useJamServer } from '../hooks/useJamServer';
import {
  AngkaKiosk, BerhasilKiosk, INPUT_KIOSK, KioskLayout, KotakScan, Lencana, RekapKiosk, Strip, type StatusHadir,
} from '../components/Kiosk';

const RFID_SPEED_MS = 50;
const RFID_MIN_LEN  = 4;

interface Siswa {
  id: string;
  nama: string;
  nis: string;
  kelas: string;
}

interface SiswaRow {
  id: string;
  nama: string;
  kelas: string;
  kelasId: string;
  hadir: boolean;
  waktu?: string;
  tepatWaktu?: boolean;
  keterlambatan?: number;
}

interface KelasSummary {
  id: string;
  nama: string;
  totalSiswa: number;
  hadirCount: number;
}

export default function PresensiSiswaKiosk() {
  const navigate = useNavigate();
  const { sekarang, zona } = useJamServer();
  const punyaAkses = !!ambilTokenAkses('siswa');

  // Tanpa kode, atau kode baru saja diganti admin: buka modal kode di halaman depan
  useEffect(() => {
    const mintaKode = () => navigate('/', { replace: true, state: { akses: 'siswa' } });
    if (!ambilTokenAkses('siswa')) { mintaKode(); return; }
    const habis = (e: Event) => {
      const { jenis, pesan } = (e as CustomEvent<DetailAksesHabis>).detail;
      if (jenis !== 'siswa') return;
      toast.error(pesan, { id: 'akses-kiosk' });
      mintaKode();
    };
    window.addEventListener(AKSES_HABIS, habis);
    return () => window.removeEventListener(AKSES_HABIS, habis);
  }, [navigate]);

  // ── Input/Search state ────────────────────────────────────────────────────
  const [nis, setNis]             = useState('');
  const [siswa, setSiswa]         = useState<Siswa | null>(null);
  const [loading, setLoading]     = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // ── Success modal ─────────────────────────────────────────────────────────
  const [showSuccess, setShowSuccess] = useState(false);
  const [successData, setSuccessData] = useState<{ nama: string; kelas: string; time: string }>({ nama: '', kelas: '', time: '' });

  // ── Data tabel ────────────────────────────────────────────────────────────
  const [hadirList, setHadirList]           = useState<SiswaRow[]>([]);
  const [belumHadirList, setBelumHadirList] = useState<SiswaRow[]>([]);
  const [kelasList, setKelasList]           = useState<KelasSummary[]>([]);
  const [totalSiswa, setTotalSiswa]         = useState(0);
  const [loadingList, setLoadingList]       = useState(true);
  const [errorList, setErrorList]           = useState('');

  // ── Filter ────────────────────────────────────────────────────────────────
  const [filterKelas, setFilterKelas]   = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<StatusHadir>('semua');

  // ── RFID refs ─────────────────────────────────────────────────────────────
  const inputRef       = useRef<HTMLInputElement>(null);
  const lastKeyTimeRef = useRef<number>(0);
  const rfidSpeedRef   = useRef<number>(0);
  const isRfidModeRef  = useRef<boolean>(false);

  // ── Load semua data (hadir + belum + kelas) ───────────────────────────────
  const loadAllData = useCallback(async () => {
    setLoadingList(true);
    setErrorList('');
    try {
      const [recentData, statsData, belumData] = await Promise.all([
        api.get('/api/presensi/siswa/recent?limit=500'),
        api.get('/api/presensi/siswa/stats'),
        api.get('/api/presensi/siswa/belum-hadir'),
      ]);

      setHadirList((recentData as any[]).map(a => ({
        id:             a.id,
        nama:           a.nama,
        kelas:          a.kelas,
        kelasId:        a.kelasId,
        hadir:          true,
        waktu:          a.waktu,
        tepatWaktu:     a.tepatWaktu,
        keterlambatan:  a.keterlambatan,
      })));

      setBelumHadirList((belumData as any[]).map(s => ({
        id:      s.id,
        nama:    s.nama,
        kelas:   s.kelas,
        kelasId: s.kelasId,
        hadir:   false,
      })));

      setKelasList(statsData.kelasSummary || []);
      setTotalSiswa(statsData.totalSiswa || 0);
    } catch (err: any) {
      setErrorList(err?.message || 'Gagal memuat rekap presensi');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!punyaAkses) return;
    loadAllData();
    inputRef.current?.focus();
  }, [loadAllData, punyaAkses]);

  // ── Stats turunan ─────────────────────────────────────────────────────────
  const hadirCount = hadirList.length;
  const belumCount = belumHadirList.length;

  const selectedKelasData = filterKelas !== 'ALL' ? kelasList.find(k => k.id === filterKelas) : null;
  const displayTotal  = selectedKelasData ? selectedKelasData.totalSiswa  : totalSiswa;
  const displayHadir  = selectedKelasData ? selectedKelasData.hadirCount  : hadirCount;
  const displayBelum  = displayTotal - displayHadir;

  // ── Baris yang ditampilkan (setelah filter) ───────────────────────────────
  const allRows: SiswaRow[] = [...hadirList, ...belumHadirList];

  const filteredRows = allRows.filter(r => {
    const kelasMatch  = filterKelas === 'ALL' || r.kelasId === filterKelas;
    const statusMatch = filterStatus === 'semua'
      || (filterStatus === 'hadir'       && r.hadir)
      || (filterStatus === 'belum_hadir' && !r.hadir);
    return kelasMatch && statusMatch;
  });

  // ── Submit presensi ───────────────────────────────────────────────────────
  const handleSubmit = useCallback(async (siswaData: Siswa) => {
    setSubmitting(true);
    try {
      const result = await api.post('/api/presensi/siswa', { siswaId: siswaData.id });
      const serverTs = new Date(result.waktuDatang);
      setSuccessData({
        nama:  siswaData.nama,
        kelas: siswaData.kelas,
        time:  serverTs.toLocaleTimeString('id-ID', { timeZone: zona, hour: '2-digit', minute: '2-digit' }),
      });
      setShowSuccess(true);
      setSiswa(null);
      setNis('');
      rfidSpeedRef.current  = 0;
      isRfidModeRef.current = false;
      setTimeout(() => {
        setShowSuccess(false);
        loadAllData();
        inputRef.current?.focus();
      }, 3000);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mencatat presensi');
    } finally {
      setSubmitting(false);
    }
  }, [zona, loadAllData]);

  // ── Cari siswa ────────────────────────────────────────────────────────────
  const handleSearch = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = nis.trim();
    if (!q) { toast.error('Masukkan NIS atau kode RFID terlebih dahulu'); return; }

    setLoading(true);
    setSiswa(null);
    try {
      const data: Siswa = await api.get(`/api/presensi/siswa/cari?q=${encodeURIComponent(q)}`);
      if (isRfidModeRef.current) {
        isRfidModeRef.current = false;
        await handleSubmit(data);
      } else {
        setSiswa(data);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Siswa tidak ditemukan');
      setSiswa(null);
    } finally {
      setLoading(false);
    }
  }, [nis, handleSubmit]);

  const handleNisChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNis(val);
    setSiswa(null);
    const now   = Date.now();
    const delta = now - lastKeyTimeRef.current;
    lastKeyTimeRef.current = now;
    if (delta < RFID_SPEED_MS) rfidSpeedRef.current += 1;
    else rfidSpeedRef.current = 1;
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    if (!siswa) handleSearch();
    else handleSubmit(siswa);
  };

  // Auto-submit RFID setelah 150ms berhenti
  useEffect(() => {
    if (!nis || siswa || loading) return;
    const timer = setTimeout(() => {
      if (rfidSpeedRef.current >= RFID_MIN_LEN && nis.length >= RFID_MIN_LEN) {
        isRfidModeRef.current = true;
        handleSearch();
      }
      rfidSpeedRef.current = 0;
    }, 150);
    return () => clearTimeout(timer);
  }, [nis, siswa, loading, handleSearch]);

  // Input nonaktif selama memproses sehingga fokusnya lepas; kembalikan supaya kartu berikutnya terbaca
  useEffect(() => {
    if (!loading && !submitting) inputRef.current?.focus();
  }, [loading, submitting]);

  if (!punyaAkses) return null;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <KioskLayout judul="Presensi Siswa" sekarang={sekarang} zona={zona}>
      {showSuccess && (
        <BerhasilKiosk judul="Selamat Datang!" nama={successData.nama} keterangan={`Kelas ${successData.kelas}`} jam={successData.time} />
      )}

      <KotakScan nomor="NIS">
        <form onSubmit={handleSearch}>
          <input
            ref={inputRef}
            type="text"
            value={nis}
            onChange={handleNisChange}
            onKeyPress={handleKeyPress}
            aria-label="NIS atau kode RFID"
            autoComplete="off"
            placeholder="NIS atau Kode RFID..."
            className={INPUT_KIOSK}
            disabled={loading || submitting}
          />
        </form>

        {siswa ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-navy-50 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy-700 text-white"><User className="h-5 w-5" /></span>
              <div>
                <p className="font-semibold text-ink">{siswa.nama}</p>
                <p className="text-sm text-ink/60">Kelas {siswa.kelas} · NIS {siswa.nis}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSubmit(siswa)}
              disabled={submitting}
              className="w-full rounded-full bg-navy-700 py-3.5 font-semibold text-white transition hover:bg-navy-900 disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Absen Sekarang'}
            </button>
          </div>
        ) : loading || submitting ? (
          <p className="text-center text-sm text-ink/60" role="status">Memproses...</p>
        ) : null}
      </KotakScan>

      <AngkaKiosk hadir={hadirCount} belum={belumCount} total={totalSiswa} sebutan="Siswa" />

      <RekapKiosk
        judul="Rekap Presensi Siswa Hari Ini"
        status={filterStatus}
        onStatus={setFilterStatus}
        jumlah={{ semua: displayTotal, hadir: displayHadir, belum_hadir: displayBelum }}
        memuat={loadingList}
        error={errorList}
        onMuat={loadAllData}
        kolom={['No', 'Nama Siswa', 'Kelas', 'Jam Masuk', 'Keterlambatan', 'Status']}
        kosong={filteredRows.length > 0 ? null
          : filterStatus === 'hadir'       ? 'Belum ada siswa yang hadir'
          : filterStatus === 'belum_hadir' ? 'Semua siswa sudah hadir'
          : 'Tidak ada data siswa'}
        filter={
          <select
            value={filterKelas}
            onChange={e => setFilterKelas(e.target.value)}
            aria-label="Filter kelas"
            className="rounded-full border border-bone-300 bg-white px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-navy-700"
          >
            <option value="ALL">Semua Kelas</option>
            {kelasList.map(k => (
              <option key={k.id} value={k.id}>{k.nama} ({k.hadirCount}/{k.totalSiswa})</option>
            ))}
          </select>
        }
      >
        {filteredRows.map((row, idx) => (
          <tr key={row.id} className="transition-colors hover:bg-bone-50">
            <td className="px-4 py-3 text-center text-xs text-ink/60">{idx + 1}</td>
            <td className="px-4 py-3 font-semibold text-ink">{row.nama}</td>
            <td className="px-4 py-3 text-center text-ink/70">{row.kelas}</td>
            <td className="px-4 py-3 text-center">{row.waktu ? <span className="font-semibold tabular-nums text-ink">{row.waktu}</span> : <Strip />}</td>
            <td className="px-4 py-3 text-center">
              {!row.hadir ? <Strip />
                : row.keterlambatan && row.keterlambatan > 0
                ? <Lencana warna="merah"><Timer className="h-3 w-3" />{row.keterlambatan} menit</Lencana>
                : <Lencana warna="hijau">Tepat Waktu</Lencana>}
            </td>
            <td className="px-4 py-3 text-center">
              {row.hadir
                ? <Lencana warna="hijau"><LogIn className="h-3 w-3" />Hadir</Lencana>
                : <Lencana warna="merah">Belum Hadir</Lencana>}
            </td>
          </tr>
        ))}
      </RekapKiosk>
    </KioskLayout>
  );
}
