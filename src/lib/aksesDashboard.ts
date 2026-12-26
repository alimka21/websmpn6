// Token kode akses untuk dashboard publik, kiosk presensi, dan form lapor. Hilang saat tab browser ditutup.
export type JenisAkses = 'dashboard' | 'siswa' | 'guru' | 'lapor';

const AWALAN: Record<JenisAkses, string[]> = {
  dashboard: ['/api/dashboard/'],
  siswa:     ['/api/presensi/siswa'],
  guru:      ['/api/presensi/guru'],
  lapor:     ['/api/siswa-by-kelas', '/api/laporan-potensi', '/api/upload/laporan-bukti'],
};
const kunci = (jenis: JenisAkses) => `akses_${jenis}`;

export const AKSES_HABIS = 'akses-habis';
export interface DetailAksesHabis { jenis: JenisAkses; pesan: string }

export const ambilTokenAkses  = (jenis: JenisAkses) => sessionStorage.getItem(kunci(jenis));
export const simpanTokenAkses = (jenis: JenisAkses, token: string) => sessionStorage.setItem(kunci(jenis), token);

const jenisDari = (url: string) =>
  (Object.keys(AWALAN) as JenisAkses[]).find(j => AWALAN[j].some(a => url.startsWith(a)));

/** Header tambahan, hanya untuk endpoint yang dilindungi kode akses. */
export function headerAkses(url: string): Record<string, string> {
  const jenis = jenisDari(url);
  const token = jenis && ambilTokenAkses(jenis);
  return token ? { [`X-Akses-${jenis}`]: token } : {};
}

/** Dipanggil api.ts saat permintaan gagal: 401 berarti kode harus diisi ulang. */
export function periksaAkses(url: string, status: number, pesan: string) {
  const jenis = jenisDari(url);
  if (status !== 401 || !jenis) return;
  sessionStorage.removeItem(kunci(jenis));
  window.dispatchEvent(new CustomEvent<DetailAksesHabis>(AKSES_HABIS, { detail: { jenis, pesan } }));
}
