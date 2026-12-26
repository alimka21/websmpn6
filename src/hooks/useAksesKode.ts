import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ambilTokenAkses, AKSES_HABIS, type DetailAksesHabis, type JenisAkses } from '../lib/aksesDashboard';

/**
 * Untuk halaman berkode akses. Tanpa kode, atau saat kode diganti admin, pengunjung
 * dikirim ke halaman depan yang membuka modal kode (lihat SiteHeader).
 */
export function useAksesKode(jenis: Exclude<JenisAkses, 'dashboard'>): boolean {
  const navigate = useNavigate();

  useEffect(() => {
    const mintaKode = () => navigate('/', { replace: true, state: { akses: jenis } });
    if (!ambilTokenAkses(jenis)) { mintaKode(); return; }
    const habis = (e: Event) => {
      const detail = (e as CustomEvent<DetailAksesHabis>).detail;
      if (detail.jenis !== jenis) return;
      toast.error(detail.pesan, { id: 'akses-habis' });
      mintaKode();
    };
    window.addEventListener(AKSES_HABIS, habis);
    return () => window.removeEventListener(AKSES_HABIS, habis);
  }, [navigate, jenis]);

  return !!ambilTokenAkses(jenis);
}
