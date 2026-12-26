import { toast } from 'sonner';
import React, { useState, useEffect } from 'react';
import { Button } from '../../components/ui/button';
import { Input, Label } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Plus, Users, Pencil, Trash2 } from 'lucide-react';
import api from '../../lib/api';
import { useModalA11y } from '../../hooks/useModalA11y';
import { ErrorState } from '../../components/ui/ErrorState';
import { useSiteConfig, tingkatOptions } from '../../hooks/useSiteConfig';

export default function Students() {
  const siteConfig = useSiteConfig();
  const tingkatList = tingkatOptions(siteConfig.jenjang);

  const [kelasList, setKelasList] = useState<any[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<string>('ALL');
  const [siswaList, setSiswaList] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hapusTarget, setHapusTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const hapusRef = useModalA11y<HTMLDivElement>(hapusTarget !== null, () => setHapusTarget(null));

  // Modal Siswa
  const [showSiswaModal, setShowSiswaModal] = useState(false);
  const [editingSiswa, setEditingSiswa] = useState<any | null>(null);
  const [siswaForm, setSiswaForm] = useState({ nis: '', nama: '', kelasId: '' });
  const [isSubmittingSiswa, setIsSubmittingSiswa] = useState(false);

  // Modal Kelas. Tingkat awal harus sama dengan pilihan yang terlihat di layar.
  const KELAS_KOSONG = { nama: '', tingkat: String(tingkatList[0]), tahunAjaran: '' };
  const [showKelasModal, setShowKelasModal] = useState(false);
  const [kelasForm, setKelasForm] = useState(KELAS_KOSONG);
  const [isSubmittingKelas, setIsSubmittingKelas] = useState(false);

  const fetchKelas = async () => {
    try {
      setErrorMsg(null);
      const res = await api.get('/api/guru/kelas');
      setKelasList(res);
      if (res.length > 0 && selectedKelas === 'ALL') {
        setSelectedKelas(res[0].id);
      }
    } catch (error: any) {
      setErrorMsg(error?.message || 'Gagal memuat daftar kelas.');
    }
  };

  const fetchSiswa = async () => {
    if (!selectedKelas || selectedKelas === 'ALL') return;
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const res = await api.get(`/api/guru/siswa?kelasId=${selectedKelas}`);
      setSiswaList(Array.isArray(res) ? res : []);
    } catch (error: any) {
      setErrorMsg(error?.message || 'Gagal memuat data siswa.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchKelas();
  }, []);

  useEffect(() => {
    if (kelasList.length > 0) {
      fetchSiswa();
    } else {
      setIsLoading(false);
    }
  }, [selectedKelas, kelasList]);

  const handleOpenSiswaModal = (siswa?: any) => {
    if (siswa) {
      setEditingSiswa(siswa);
      setSiswaForm({ nis: siswa.nis, nama: siswa.nama, kelasId: selectedKelas });
    } else {
      setEditingSiswa(null);
      setSiswaForm({ nis: '', nama: '', kelasId: selectedKelas });
    }
    setShowSiswaModal(true);
  };

  const handleSaveSiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siswaForm.nis || !siswaForm.nama || !siswaForm.kelasId) {
      toast.error("Semua field wajib diisi");
      return;
    }
    
    try {
      setIsSubmittingSiswa(true);
      if (editingSiswa) {
        await api.patch(`/api/guru/siswa/${editingSiswa.id}`, { nama: siswaForm.nama, nis: siswaForm.nis });
      } else {
        await api.post('/api/guru/siswa', siswaForm);
      }
      setShowSiswaModal(false);
      fetchSiswa();
    } catch (error: any) {
      toast.error(error.message || 'Gagal menyimpan siswa');
    } finally {
      setIsSubmittingSiswa(false);
    }
  };

  const handleDeleteSiswa = async () => {
    if (!hapusTarget) return;
    try {
      setIsDeleting(true);
      await api.delete(`/api/guru/siswa/${hapusTarget.id}`);
      toast.success(`Siswa "${hapusTarget.nama}" dihapus`);
      setHapusTarget(null);
      fetchSiswa();
    } catch (error: any) {
      toast.error(error.message || 'Gagal menghapus siswa');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveKelas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kelasForm.nama || !kelasForm.tingkat || !kelasForm.tahunAjaran) {
      toast.error("Semua field wajib diisi");
      return;
    }
    
    try {
      setIsSubmittingKelas(true);
      const res = await api.post('/api/guru/kelas', kelasForm);
      setShowKelasModal(false);
      setKelasForm(KELAS_KOSONG);
      await fetchKelas();
      setSelectedKelas(res.id);
    } catch (error: any) {
      toast.error(error.message || 'Gagal membuat kelas');
    } finally {
      setIsSubmittingKelas(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">Siswa & Kelas</h1>
          <p className="text-on-surface-variant mt-1">Kelola data kelas dan siswa yang Anda ajar.</p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <Button variant="outline" onClick={() => setShowKelasModal(true)} className="flex-1 md:flex-none gap-2">
            <Plus className="w-4 h-4" /> Kelas Baru
          </Button>
          <Button onClick={() => handleOpenSiswaModal()} disabled={kelasList.length === 0} className="flex-1 md:flex-none gap-2 px-6 bg-primary">
            <Users className="w-4 h-4" /> Tambah Siswa
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-bone-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-on-surface">Daftar Siswa</h2>
              <p className="text-sm text-on-surface-variant mt-0.5">Menampilkan {siswaList.length} siswa di kelas terpilih.</p>
            </div>
            <div className="w-full sm:w-64">
              <Select value={selectedKelas} onChange={e => setSelectedKelas(e.target.value)} disabled={kelasList.length === 0}>
                {kelasList.length === 0 && <option value="ALL">Pilih Kelas</option>}
                {kelasList.map(k => (
                  <option key={k.id} value={k.id}>{k.nama} (Tingkat {k.tingkat})</option>
                ))}
              </Select>
            </div>
          </div>
        </div>
        {isLoading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
            <p className="text-sm text-on-surface-variant">Memuat data siswa...</p>
          </div>
        ) : errorMsg ? (
          <ErrorState message={errorMsg} onRetry={() => (kelasList.length ? fetchSiswa() : fetchKelas())} />
        ) : kelasList.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Users className="w-10 h-10 text-outline mx-auto" />
            <p className="text-on-surface font-medium">Tidak ada kelas</p>
            <p className="text-sm text-on-surface-variant max-w-sm mx-auto">Anda belum memiliki kelas. Silakan buat kelas baru terlebih dahulu untuk menambahkan siswa.</p>
          </div>
        ) : siswaList.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <p className="text-on-surface font-medium">Belum ada siswa</p>
            <p className="text-sm text-on-surface-variant">Klik "Tambah Siswa" untuk memasukkan data siswa ke kelas ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-bone-200 bg-bone-50">
                  <th className="hidden md:table-cell px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">NIS</th>
                  <th className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Nama Siswa</th>
                  <th className="hidden md:table-cell px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Email Pengguna</th>
                  <th className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bone-200">
                {siswaList.map(siswa => (
                  <tr key={siswa.id} className="hover:bg-navy-50 transition-colors group">
                    <td className="hidden md:table-cell px-5 py-3 font-mono font-medium text-on-surface">{siswa.nis}</td>
                    <td className="px-5 py-3 font-medium text-on-surface">
                      {siswa.nama}
                      <span className="block font-mono text-xs font-normal text-on-surface-variant md:hidden">{siswa.nis}</span>
                    </td>
                    <td className="hidden md:table-cell px-5 py-3 text-on-surface-variant">{siswa.user?.email || '-'}</td>
                    <td className="px-4 py-3">
                        <div className="flex justify-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleOpenSiswaModal(siswa)} className="text-primary hover:text-primary hover:bg-navy-50 h-8 px-2" title="Edit" aria-label={`Edit ${siswa.nama}`}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setHapusTarget(siswa)} className="text-error hover:text-error hover:bg-error-container h-8 px-2" title="Hapus" aria-label={`Hapus ${siswa.nama}`}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah/Edit Siswa */}
      {showSiswaModal && (
        <div className="fixed inset-0 z-50 m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm shadow-2xl">
          <div className="w-full max-w-md bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-5 border-b border-bone-200">
              <h2 className="font-display text-xl font-bold text-on-surface">{editingSiswa ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}</h2>
            </div>
            <form onSubmit={handleSaveSiswa}>
              <div className="px-6 pt-6 pb-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="kelasId">Kelas</Label>
                  <Select id="kelasId" value={siswaForm.kelasId} onChange={e => setSiswaForm({ ...siswaForm, kelasId: e.target.value })} disabled={!!editingSiswa}>
                    {kelasList.map(k => (
                      <option key={k.id} value={k.id}>{k.nama}</option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nis">Nomor Induk Siswa (NIS) *</Label>
                  <Input id="nis" required value={siswaForm.nis} onChange={e => setSiswaForm({ ...siswaForm, nis: e.target.value })} placeholder="Contoh: 12345" />
                  {!editingSiswa && <p className="text-xs text-on-surface-variant">NIS ini akan digunakan sebagai password default saat login pertama kali.</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nama">Nama Lengkap *</Label>
                  <Input id="nama" required value={siswaForm.nama} onChange={e => setSiswaForm({ ...siswaForm, nama: e.target.value })} placeholder="Nama Lengkap Siswa" />
                </div>
              </div>
              <div className="bg-bone-50 px-6 py-4 border-t border-bone-200 flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setShowSiswaModal(false)}>Batal</Button>
                <Button type="submit" disabled={isSubmittingSiswa} className="bg-primary">
                  {isSubmittingSiswa ? 'Menyimpan...' : 'Simpan Siswa'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hapus Siswa */}
      {hapusTarget && (
        <div className="fixed inset-0 z-50 m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm">
          <div ref={hapusRef} role="dialog" aria-modal="true" aria-labelledby="hapus-siswa-title" className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-3">
              <Trash2 className="w-6 h-6 text-red-700" />
            </div>
            <h2 id="hapus-siswa-title" className="font-display text-xl font-bold text-on-surface">Hapus siswa ini?</h2>
            <p className="text-sm text-on-surface-variant mt-2">
              <strong className="text-on-surface">{hapusTarget.nama}</strong> beserta nilai, jawaban ujian, dan presensinya akan dihapus permanen.
            </p>
            <div className="mt-6 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setHapusTarget(null)} disabled={isDeleting}>Batal</Button>
              <Button variant="destructive" className="flex-1" onClick={handleDeleteSiswa} disabled={isDeleting}>{isDeleting ? 'Menghapus...' : 'Ya, Hapus'}</Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Kelas */}
      {showKelasModal && (
        <div className="fixed inset-0 z-50 m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm shadow-2xl">
          <div className="w-full max-w-md bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-5 border-b border-bone-200">
              <h2 className="font-display text-xl font-bold text-on-surface">Buat Kelas Baru</h2>
            </div>
            <form onSubmit={handleSaveKelas}>
              <div className="px-6 pt-6 pb-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="namaKelas">Nama Kelas *</Label>
                  <Input id="namaKelas" required value={kelasForm.nama} onChange={e => setKelasForm({ ...kelasForm, nama: e.target.value })} placeholder="Contoh: X IPA 1" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="tingkat">Tingkat *</Label>
                    <Select
                      id="tingkat"
                      value={kelasForm.tingkat || String(tingkatList[0])}
                      onChange={e => setKelasForm({ ...kelasForm, tingkat: e.target.value })}
                    >
                      {tingkatList.map(t => (
                        <option key={t} value={String(t)}>Kelas {t}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tahunAjaran">Tahun Ajaran *</Label>
                    <Input id="tahunAjaran" required value={kelasForm.tahunAjaran} onChange={e => setKelasForm({ ...kelasForm, tahunAjaran: e.target.value })} placeholder="2023/2024" />
                  </div>
                </div>
              </div>
              <div className="bg-bone-50 px-6 py-4 border-t border-bone-200 flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setShowKelasModal(false)}>Batal</Button>
                <Button type="submit" disabled={isSubmittingKelas} className="bg-primary">
                  {isSubmittingKelas ? 'Menyimpan...' : 'Simpan Kelas'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
