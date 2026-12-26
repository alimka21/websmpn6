import { useState } from 'react';
import { MonitorSmartphone } from 'lucide-react';
import { toast } from 'sonner';
import api from '../lib/api';
import { Button } from './ui/button';

/** Lepas kunci perangkat supaya siswa bisa melanjutkan ujian di perangkat lain. Jawaban dan waktu tidak berubah. */
export function IzinkanPerangkat({ ujianId, sesiId, nama, ringkas = false }: {
  ujianId: string; sesiId: string; nama: string; ringkas?: boolean;
}) {
  const [proses, setProses] = useState(false);

  const izinkan = async () => {
    setProses(true);
    try {
      await api.post(`/api/guru/ujian/${ujianId}/sesi/${sesiId}/izinkan-perangkat`);
      toast.success(`${nama} boleh pindah perangkat. Perangkat berikutnya yang membuka ujian akan dipakai.`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengizinkan pindah perangkat');
    } finally {
      setProses(false);
    }
  };

  return (
    <Button
      type="button" variant={ringkas ? 'ghost' : 'outline'} size="sm" onClick={izinkan} disabled={proses}
      className={ringkas ? 'h-8 px-2 text-primary hover:bg-navy-50' : 'gap-1.5'}
      title="Izinkan pindah perangkat" aria-label={`Izinkan ${nama} pindah perangkat`}
    >
      <MonitorSmartphone className="h-4 w-4" />
      {!ringkas && (proses ? 'Memproses...' : 'Izinkan pindah perangkat')}
    </Button>
  );
}
