import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, LogIn, LogOut, MapPin, Timer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useJamServer } from '../hooks/useJamServer';
import {
  AngkaKiosk, BerhasilKiosk, INPUT_KIOSK, KioskLayout, KotakScan, Lencana, RekapKiosk, Strip, type StatusHadir,
} from '../components/Kiosk';

interface GuruInfo {
  id: string;
  nama: string;
  nip: string;
  rfidKode?: string | null;
  statusHariIni: {
    sudahDatang: boolean;
    sudahPulang: boolean;
    waktuDatang?: string;
    waktuPulang?: string;
    keterlambatan?: number;
  };
}

type GeoStatus = 'loading' | 'ok' | 'denied' | 'error';

// USB HID RFID reader mengetik sangat cepat; threshold antar karakter < 50ms
const RFID_SPEED_MS = 50;
const RFID_MIN_LEN  = 4;

// id-ID locale memakai titik sebagai pemisah waktu ("07.30"), bukan titik dua
function hitungTotalJam(masuk?: string, pulang?: string): string {
  if (!masuk || !pulang) return '-';
  const [mH, mM] = masuk.split(/[.:]/).map(Number);
  const [pH, pM] = pulang.split(/[.:]/).map(Number);
  if (isNaN(mH) || isNaN(mM) || isNaN(pH) || isNaN(pM)) return '-';
  const totalMenit = (pH * 60 + pM) - (mH * 60 + mM);
  if (totalMenit <= 0) return '-';
  const jam   = Math.floor(totalMenit / 60);
  const menit = totalMenit % 60;
  return jam > 0 ? `${jam}j ${menit}m` : `${menit}m`;
}

function labelKeterlambatan(menit: number): string {
  if (menit <= 0) return '';
  if (menit < 60) return `Terlambat ${menit} mnt`;
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return m > 0 ? `Terlambat ${j}j ${m}m` : `Terlambat ${j} jam`;
}

export default function PresensiGuruKiosk() {
  const navigate   = useNavigate();
  const { sekarang, zona } = useJamServer();

  // Tanpa kode akses: buka modal kode di halaman depan
  useEffect(() => {
    if (!sessionStorage.getItem('presensi_guru_ok')) navigate('/', { replace: true, state: { akses: 'guru' } });
  }, [navigate]);

  const [nip, setNip]                   = useState('');
  const [loading, setLoading]           = useState(false);
  const [showSuccess, setShowSuccess]   = useState(false);
  const [successData, setSuccessData]   = useState<{
    nama: string; type: 'datang' | 'pulang'; time: string; keterlambatan: number; totalMenit?: number;
  }>({ nama: '', type: 'datang', time: '', keterlambatan: 0 });
  const [guruList, setGuruList]         = useState<GuruInfo[]>([]);
  const [loadingList, setLoadingList]   = useState(true);
  const [errorList, setErrorList]       = useState('');

  // Geolocation
  const [geoStatus, setGeoStatus]   = useState<GeoStatus>('loading');
  const [coords, setCoords]         = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError]     = useState('');

  const inputRef       = useRef<HTMLInputElement>(null);
  const lastKeyTimeRef = useRef<number>(0);
  const rfidSpeedRef   = useRef<number>(0);

  // Ambil geolocation browser
  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoStatus('error');
      setGeoError('Browser tidak mendukung geolokasi');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('ok');
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus('denied');
          setGeoError('Izin lokasi ditolak. Aktifkan izin lokasi untuk browser ini.');
        } else {
          setGeoStatus('error');
          setGeoError('Gagal mendapatkan lokasi: ' + err.message);
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    loadGuruList();
    inputRef.current?.focus();
  }, []);

  const loadGuruList = async () => {
    setLoadingList(true);
    setErrorList('');
    try {
      const data = await api.get('/api/presensi/guru-list');
      setGuruList(data);
    } catch (err: any) { setErrorList(err?.message || 'Gagal memuat rekap presensi'); }
    finally { setLoadingList(false); }
  };

  const [filterStatus, setFilterStatus] = useState<StatusHadir>('semua');

  const hadirCount = guruList.filter(g => g.statusHariIni.sudahDatang).length;
  const totalGuru  = guruList.length;
  const filteredGuruList = filterStatus === 'hadir'
    ? guruList.filter(g => g.statusHariIni.sudahDatang)
    : filterStatus === 'belum_hadir'
    ? guruList.filter(g => !g.statusHariIni.sudahDatang)
    : guruList;

  const doSearch = useCallback(async (query: string) => {
    const q = query.trim();
    if (!q) return;

    // Blokir jika lokasi belum siap
    if (geoStatus === 'loading') {
      toast.error('Tunggu sebentar, sedang mendapatkan lokasi...');
      return;
    }
    if (geoStatus === 'denied' || geoStatus === 'error') {
      toast.error('Presensi tidak dapat dilakukan: ' + geoError);
      return;
    }

    setLoading(true);
    try {
      const data: GuruInfo = await api.get(`/api/presensi/guru/cari?q=${encodeURIComponent(q)}`);
      const status = data.statusHariIni ?? { sudahDatang: false, sudahPulang: false };

      if (status.sudahDatang && status.sudahPulang) {
        toast.info(`${data.nama} sudah melakukan presensi datang dan pulang hari ini`);
        setNip('');
        rfidSpeedRef.current = 0;
        inputRef.current?.focus();
        return;
      }

      const mode: 'datang' | 'pulang' = status.sudahDatang ? 'pulang' : 'datang';
      const body: Record<string, unknown> = { guruId: data.id };
      if (coords) {
        body.latitude  = coords.lat;
        body.longitude = coords.lng;
      }

      const result = await api.post(`/api/presensi/guru/${mode}`, body);

      const serverTs: Date = mode === 'datang'
        ? new Date(result.waktuDatang)
        : new Date(result.waktuPulang);

      setSuccessData({
        nama:          data.nama,
        type:          mode,
        time:          serverTs.toLocaleTimeString('id-ID', { timeZone: zona, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        keterlambatan: mode === 'datang' ? (result.keterlambatan ?? 0) : 0,
        totalMenit:    mode === 'pulang'  ? (result.totalMenit ?? 0)   : undefined,
      });
      setShowSuccess(true);
      setNip('');
      rfidSpeedRef.current = 0;
      setTimeout(() => {
        setShowSuccess(false);
        loadGuruList();
        inputRef.current?.focus();
      }, 4000);
    } catch (err: any) {
      const msg = err?.message || err?.error || 'Guru tidak ditemukan atau gagal mencatat presensi';
      toast.error(msg);
      setNip('');
      rfidSpeedRef.current = 0;
      inputRef.current?.focus();
    } finally {
      setLoading(false);
    }
  }, [zona, geoStatus, geoError, coords]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNip(val);
    const now   = Date.now();
    const delta = now - lastKeyTimeRef.current;
    lastKeyTimeRef.current = now;
    if (delta < RFID_SPEED_MS) rfidSpeedRef.current += 1;
    else rfidSpeedRef.current = 1;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') doSearch(nip);
  };

  useEffect(() => {
    if (!nip || loading) return;
    const timer = setTimeout(() => {
      if (rfidSpeedRef.current >= RFID_MIN_LEN && nip.length >= RFID_MIN_LEN) doSearch(nip);
      rfidSpeedRef.current = 0;
    }, 150);
    return () => clearTimeout(timer);
  }, [nip, loading, doSearch]);

  // Input nonaktif selama memproses atau menunggu lokasi; fokuskan lagi supaya kartu berikutnya terbaca
  useEffect(() => {
    if (!loading && geoStatus === 'ok') inputRef.current?.focus();
  }, [loading, geoStatus]);

  const belumCount = Math.max(0, totalGuru - hadirCount);

  return (
    <KioskLayout judul="Presensi Guru" sekarang={sekarang} zona={zona}>
      {showSuccess && (
        <BerhasilKiosk
          judul={successData.type === 'datang' ? 'Selamat Datang!' : 'Sampai Jumpa!'}
          nama={successData.nama}
          keterangan={`Presensi ${successData.type === 'datang' ? 'masuk' : 'pulang'} berhasil dicatat`}
          jam={successData.time}
        >
          {successData.type === 'datang' ? (
            <p className={`mt-4 flex items-center justify-center gap-2 text-sm font-semibold ${successData.keterlambatan > 0 ? 'text-red-700' : 'text-green-700'}`}>
              <Timer className="h-4 w-4" />
              {successData.keterlambatan > 0 ? labelKeterlambatan(successData.keterlambatan) : 'Tepat Waktu'}
            </p>
          ) : successData.totalMenit != null && successData.totalMenit > 0 && (
            <p className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-navy-700">
              <Timer className="h-4 w-4" />
              {`Total ${Math.floor(successData.totalMenit / 60)} jam ${successData.totalMenit % 60} menit`}
            </p>
          )}
        </BerhasilKiosk>
      )}

      <KotakScan nomor="NIP">
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ${
            geoStatus === 'ok' ? 'bg-green-50 text-green-700' : geoStatus === 'loading' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'
          }`}
        >
          {geoStatus === 'loading' ? (
            <><span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-amber-600/30 border-t-amber-700" /> Mendapatkan lokasi perangkat...</>
          ) : geoStatus === 'ok' ? (
            <><MapPin className="h-4 w-4 shrink-0" /> Lokasi terverifikasi, siap presensi</>
          ) : (
            <><AlertTriangle className="h-4 w-4 shrink-0" /> {geoError || 'Lokasi tidak dapat diakses'}</>
          )}
        </div>

        <form onSubmit={e => { e.preventDefault(); doSearch(nip); }}>
          <input
            ref={inputRef}
            type="text"
            value={nip}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            aria-label="NIP atau kode RFID"
            autoComplete="off"
            placeholder="NIP atau Kode RFID..."
            className={INPUT_KIOSK}
            disabled={loading || geoStatus !== 'ok'}
            autoFocus
          />
        </form>

        {loading && <p className="text-center text-sm text-ink/60" role="status">Memproses presensi...</p>}
      </KotakScan>

      <AngkaKiosk hadir={hadirCount} belum={belumCount} total={totalGuru} sebutan="Guru" />

      <RekapKiosk
        judul="Rekap Presensi Guru Hari Ini"
        status={filterStatus}
        onStatus={setFilterStatus}
        jumlah={{ semua: totalGuru, hadir: hadirCount, belum_hadir: belumCount }}
        memuat={loadingList}
        error={errorList}
        onMuat={loadGuruList}
        kolom={['No', 'Nama Guru', 'Jam Datang', 'Keterlambatan', 'Jam Pulang', 'Total Jam', 'Status']}
        kosong={filteredGuruList.length > 0 ? null
          : guruList.length === 0    ? 'Tidak ada data guru'
          : filterStatus === 'hadir' ? 'Belum ada guru yang hadir'
          : 'Semua guru sudah hadir'}
      >
        {filteredGuruList.map((g, idx) => {
          const { sudahDatang, sudahPulang, waktuDatang, waktuPulang, keterlambatan = 0 } = g.statusHariIni;
          const totalJam = hitungTotalJam(waktuDatang, waktuPulang);
          return (
            <tr key={g.id} className="transition-colors hover:bg-bone-50">
              <td className="px-4 py-3 text-center text-xs text-ink/60">{idx + 1}</td>
              <td className="px-4 py-3">
                <p className="font-semibold text-ink">{g.nama}</p>
                <p className="text-xs text-ink/60">NIP: {g.nip}</p>
              </td>
              <td className="px-4 py-3 text-center">{waktuDatang ? <span className="font-semibold tabular-nums text-ink">{waktuDatang}</span> : <Strip />}</td>
              <td className="px-4 py-3 text-center">
                {!sudahDatang ? <Strip />
                  : keterlambatan > 0
                  ? <Lencana warna="merah"><Timer className="h-3 w-3" />{labelKeterlambatan(keterlambatan)}</Lencana>
                  : <Lencana warna="hijau">Tepat Waktu</Lencana>}
              </td>
              <td className="px-4 py-3 text-center">{waktuPulang ? <span className="font-semibold tabular-nums text-ink">{waktuPulang}</span> : <Strip />}</td>
              <td className="px-4 py-3 text-center">{totalJam !== '-' ? <span className="font-medium text-ink">{totalJam}</span> : <Strip />}</td>
              <td className="px-4 py-3 text-center">
                {sudahPulang ? <Lencana warna="navi"><LogOut className="h-3 w-3" />Pulang</Lencana>
                  : sudahDatang ? <Lencana warna="hijau"><LogIn className="h-3 w-3" />Hadir</Lencana>
                  : <Lencana warna="merah">Belum Hadir</Lencana>}
              </td>
            </tr>
          );
        })}
      </RekapKiosk>
    </KioskLayout>
  );
}
