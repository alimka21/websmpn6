import { useEffect, useState } from 'react';

/**
 * Pastikan satu sesi ujian hanya terbuka di satu tab pada perangkat yang sama.
 * Kunci lepas sendiri saat tab ditutup. Browser tanpa Web Locks dianggap tab tunggal.
 */
export function useSatuTab(nama: string): 'cek' | 'aktif' | 'ganda' {
  const [status, setStatus] = useState<'cek' | 'aktif' | 'ganda'>('cek');

  useEffect(() => {
    if (!nama) return;
    const locks = (navigator as any).locks;
    if (!locks) { setStatus('aktif'); return; }

    let selesai = false;
    let lepas = () => {};
    const coba = (sisa: number) => {
      locks.request(nama, { ifAvailable: true }, (kunci: unknown) => {
        if (selesai) return;
        if (kunci) {
          setStatus('aktif');
          return new Promise<void>(r => { lepas = r; });
        }
        // Saat halaman dimuat ulang, kunci milik halaman lama bisa terlambat lepas.
        if (sisa > 0) setTimeout(() => { if (!selesai) coba(sisa - 1); }, 300);
        else setStatus('ganda');
      }).catch(() => { if (!selesai) setStatus('aktif'); });
    };
    coba(5);
    return () => { selesai = true; lepas(); };
  }, [nama]);

  return status;
}
