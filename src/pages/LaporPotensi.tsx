import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, Star, AlertTriangle, Upload, X, CheckCircle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../lib/api';
import PublicLayout, { PageHeader } from '../components/PublicLayout';

// ── Types ──────────────────────────────────────────────────────────────────────

type Tipe = 'KEBAIKAN' | 'PELANGGARAN';

interface GuruItem  { id: string; nama: string }
interface KelasItem { id: string; nama: string; tingkat: string }
interface SiswaItem { id: string; nama: string }
interface JenisItem { id: string; nama: string; poin: number }

// ── Komponen ───────────────────────────────────────────────────────────────────

export default function LaporPotensi() {
  const navigate   = useNavigate();

  useEffect(() => {
    if (!sessionStorage.getItem('lapor_ok')) {
      // Halaman depan membuka modal kode akses (lihat SiteHeader)
      navigate('/', { replace: true, state: { akses: 'lapor' } });
    }
  }, [navigate]);

  // Dropdown data
  const [guruList,  setGuruList]  = useState<GuruItem[]>([]);
  const [kelasList, setKelasList] = useState<KelasItem[]>([]);
  const [siswaList, setSiswaList] = useState<SiswaItem[]>([]);
  const [loadingSiswa, setLoadingSiswa] = useState(false);

  // Jenis options
  const [jenisKebaikan,    setJenisKebaikan]    = useState<JenisItem[]>([]);
  const [jenisPelanggaran, setJenisPelanggaran] = useState<JenisItem[]>([]);

  // Form state
  const [guruId,     setGuruId]     = useState('');
  const [kelasId,    setKelasId]    = useState('');
  const [siswaId,    setSiswaId]    = useState('');
  const [tipe,       setTipe]       = useState<Tipe>('PELANGGARAN');
  const [jenisId,    setJenisId]    = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [buktiPreview, setBuktiPreview] = useState<string>('');
  const [buktiUrl, setBuktiUrl]         = useState<string>('');
  const [uploadingBukti, setUploadingBukti] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted,  setSubmitted]  = useState(false);

  // Siswa yang dipilih (untuk pesan sukses)
  const [selectedSiswa, setSelectedSiswa] = useState<SiswaItem | null>(null);

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load data statis
  useEffect(() => {
    api.get('/api/presensi/guru-list').then((r: any) => setGuruList(Array.isArray(r) ? r : [])).catch(() => {});
    api.get('/api/kelas').then((r: any) => setKelasList(Array.isArray(r) ? r : [])).catch(() => {});
    api.get('/api/jenis-kebaikan').then((r: any) => setJenisKebaikan(Array.isArray(r) ? r : [])).catch(() => {});
    api.get('/api/jenis-pelanggaran').then((r: any) => setJenisPelanggaran(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  // Load siswa saat kelas berubah
  useEffect(() => {
    setSiswaId('');
    setSiswaList([]);
    setSelectedSiswa(null);
    if (!kelasId) return;
    setLoadingSiswa(true);
    api.get(`/api/siswa-by-kelas?kelasId=${kelasId}`)
      .then((r: any) => setSiswaList(Array.isArray(r) ? r : []))
      .catch(() => {})
      .finally(() => setLoadingSiswa(false));
  }, [kelasId]);

  // Auto-reset jenis saat tipe berubah
  useEffect(() => { setJenisId(''); }, [tipe]);

  const jenisList    = tipe === 'KEBAIKAN' ? jenisKebaikan : jenisPelanggaran;
  const selectedJenis = jenisList.find(j => j.id === jenisId);

  const handleBuktiChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Ukuran foto maksimal 5MB'); return; }
    // Tampilkan preview lokal dulu
    const reader = new FileReader();
    reader.onload = ev => setBuktiPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    // Upload ke server, dapatkan URL permanen
    setUploadingBukti(true);
    try {
      const formData = new FormData();
      formData.append('foto', file);
      const res: any = await api.postForm('/api/upload/laporan-bukti', formData);
      setBuktiUrl(res.url);
    } catch {
      toast.error('Gagal mengunggah foto bukti');
      setBuktiPreview('');
    } finally {
      setUploadingBukti(false);
    }
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!guruId)  errs.guru  = 'Pilih nama guru';
    if (!kelasId) errs.kelas = 'Pilih kelas';
    if (!siswaId) errs.siswa = 'Pilih siswa';
    if (!jenisId) errs.jenis = 'Pilih jenis laporan';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const guru = guruList.find(g => g.id === guruId);
    const siswa = siswaList.find(s => s.id === siswaId);
    setSubmitting(true);
    try {
      await api.post('/api/laporan-potensi', {
        siswaId,
        namaPelapor: guru?.nama ?? '',
        tipe,
        jenisId,
        keterangan: keterangan.trim() || undefined,
        buktiUrl: buktiUrl || undefined,
      });
      setSelectedSiswa(siswa ?? null);
      setSubmitted(true);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim laporan');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setGuruId(''); setKelasId(''); setSiswaId('');
    setTipe('PELANGGARAN'); setJenisId('');
    setKeterangan(''); setBuktiPreview(''); setBuktiUrl('');
    setSelectedSiswa(null); setErrors({}); setSubmitted(false);
  };

  // ── Shared select style ────────────────────────────────────────────────────
  const selectCls = (err?: string) =>
    `w-full rounded-xl border bg-bone-50 px-4 py-3 text-sm text-ink outline-none transition focus:border-navy-700 focus:ring-4 focus:ring-navy-700/10 ${err ? 'border-error' : 'border-bone-300'}`;

  return (
    <PublicLayout>
      <PageHeader
        title="Lapor Potensi Siswa"
        desc="Catat kebaikan atau pelanggaran siswa beserta buktinya."
        jejak={[{ label: 'Lapor Potensi' }]}
        className="!max-w-3xl"
      />
      <div className="relative z-10 mx-auto -mt-12 w-full max-w-3xl px-4 pb-20 sm:px-6">

        {submitted ? (
          /* ── Sukses ── */
          <div className="rounded-3xl bg-white shadow-xl shadow-ink/10 ring-1 ring-bone-200 p-10 flex flex-col items-center gap-5 text-center">
            <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center">
              <CheckCircle className="w-9 h-9 text-green-600" />
            </div>
            <div>
              <h2 className="text-xl font-display font-extrabold text-ink">Laporan Berhasil Dikirim</h2>
              <p className="text-ink/60 text-sm mt-1">
                Laporan untuk <strong>{selectedSiswa?.nama}</strong> telah tersimpan dan dapat dilihat di Dashboard Potensi.
              </p>
            </div>
            <div className="flex gap-3 flex-wrap justify-center">
              <button onClick={resetForm} className="px-6 py-2.5 bg-navy-700 text-white rounded-full text-sm font-semibold hover:bg-navy-900 transition-colors">
                Lapor Lagi
              </button>
              <Link to="/dashboard-publik/potensi" className="px-6 py-2.5 border border-bone-300 rounded-full text-sm font-semibold text-ink hover:bg-bone-100 transition-colors">
                Lihat Dashboard
              </Link>
            </div>
          </div>
        ) : (
          /* ── Form ── */
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="rounded-3xl bg-white shadow-xl shadow-ink/10 ring-1 ring-bone-200 p-6 space-y-5">
              <h2 className="font-display font-extrabold text-ink text-xl flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-navy-700" />
                Formulir Laporan Potensi Siswa
              </h2>

              {/* Guru */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-ink">
                  Nama Guru <span className="text-error">*</span>
                </label>
                <select
                  value={guruId}
                  onChange={e => { setGuruId(e.target.value); setErrors(p => ({ ...p, guru: '' })); }}
                  className={selectCls(errors.guru)}
                >
                  <option value="">Pilih guru...</option>
                  {guruList.map(g => <option key={g.id} value={g.id}>{g.nama}</option>)}
                </select>
                {errors.guru && <p className="text-xs text-error">{errors.guru}</p>}
              </div>

              {/* Kelas */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-ink">
                  Kelas <span className="text-error">*</span>
                </label>
                <select
                  value={kelasId}
                  onChange={e => { setKelasId(e.target.value); setErrors(p => ({ ...p, kelas: '', siswa: '' })); }}
                  className={selectCls(errors.kelas)}
                >
                  <option value="">Pilih kelas...</option>
                  {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
                {errors.kelas && <p className="text-xs text-error">{errors.kelas}</p>}
              </div>

              {/* Siswa */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-ink">
                  Siswa <span className="text-error">*</span>
                </label>
                <select
                  value={siswaId}
                  disabled={!kelasId || loadingSiswa}
                  onChange={e => { setSiswaId(e.target.value); setErrors(p => ({ ...p, siswa: '' })); }}
                  className={`${selectCls(errors.siswa)} disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <option value="">
                    {!kelasId ? 'Pilih kelas terlebih dahulu' : loadingSiswa ? 'Memuat...' : 'Pilih siswa...'}
                  </option>
                  {siswaList.map(s => <option key={s.id} value={s.id}>{s.nama}</option>)}
                </select>
                {errors.siswa && <p className="text-xs text-error">{errors.siswa}</p>}
              </div>

              {/* Tipe laporan */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-ink">
                  Tipe Laporan <span className="text-error">*</span>
                </label>
                <div className="flex gap-3">
                  {(['PELANGGARAN', 'KEBAIKAN'] as Tipe[]).map(t => (
                    <button
                      key={t} type="button"
                      onClick={() => setTipe(t)}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold border-2 transition-all ${
                        tipe === t
                          ? t === 'KEBAIKAN'
                            ? 'bg-green-50 border-green-400 text-green-700'
                            : 'bg-red-50 border-red-400 text-red-700'
                          : 'border-bone-300 text-ink/60 hover:bg-bone-100'
                      }`}
                    >
                      {t === 'KEBAIKAN' ? <Star className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                      {t === 'KEBAIKAN' ? 'Kebaikan' : 'Pelanggaran'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Jenis */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-ink">
                  Jenis {tipe === 'KEBAIKAN' ? 'Kebaikan' : 'Pelanggaran'} <span className="text-error">*</span>
                </label>
                <select
                  value={jenisId}
                  onChange={e => { setJenisId(e.target.value); setErrors(p => ({ ...p, jenis: '' })); }}
                  className={selectCls(errors.jenis)}
                >
                  <option value="">Pilih jenis...</option>
                  {jenisList.map(j => (
                    <option key={j.id} value={j.id}>{j.nama} ({j.poin} poin)</option>
                  ))}
                </select>
                {errors.jenis && <p className="text-xs text-error">{errors.jenis}</p>}
                {selectedJenis && (
                  <div className={`mt-2 px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 ${tipe === 'KEBAIKAN' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {tipe === 'KEBAIKAN' ? <Star className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                    Poin: <strong>{selectedJenis.poin}</strong>
                  </div>
                )}
              </div>

              {/* Bukti foto */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-ink">Bukti Foto (opsional)</label>
                {buktiPreview ? (
                  <div className="relative w-48">
                    <img src={buktiPreview} alt="Bukti" className="w-48 h-36 object-cover rounded-xl border border-bone-300" />
                    {uploadingBukti && <p className="mt-1 text-xs text-ink/60">Mengunggah foto...</p>}
                    <button
                      type="button"
                      onClick={() => { setBuktiPreview(''); setBuktiUrl(''); }}
                      disabled={uploadingBukti}
                      aria-label="Hapus foto bukti"
                      className="absolute -top-2 -right-2 w-6 h-6 bg-error text-white rounded-full flex items-center justify-center shadow disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center gap-3 px-4 py-3 border-2 border-dashed border-bone-300 rounded-xl cursor-pointer hover:border-navy-700 hover:bg-navy-50 transition-colors">
                    <Upload className="w-5 h-5 text-ink/60" />
                    <div>
                      <p className="text-sm font-medium text-ink">Unggah foto bukti</p>
                      <p className="text-xs text-ink/60">JPG / PNG, maks. 5MB</p>
                    </div>
                    <input type="file" accept="image/*" className="hidden" onChange={handleBuktiChange} />
                  </label>
                )}
              </div>

              {/* Keterangan */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-ink">Keterangan (opsional)</label>
                <textarea
                  value={keterangan}
                  onChange={e => setKeterangan(e.target.value)}
                  rows={3}
                  placeholder="Ceritakan kronologi singkat..."
                  className="w-full resize-none rounded-xl border border-bone-300 bg-bone-50 px-4 py-3 text-sm text-ink outline-none transition focus:border-navy-700 focus:ring-4 focus:ring-navy-700/10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || uploadingBukti}
              className="w-full py-3.5 bg-navy-700 text-white rounded-full font-semibold text-sm hover:bg-navy-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Mengirim...</> : 'Kirim Laporan'}
            </button>
          </form>
        )}
      </div>
    </PublicLayout>
  );
}
