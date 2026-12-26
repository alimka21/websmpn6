import { useEffect, useState } from 'react';
import api from '../lib/api';

/** Jam berjalan yang disamakan dengan server sekali saat halaman dibuka. */
export function useJamServer() {
  const [sekarang, setSekarang] = useState(() => new Date());
  const [selisih, setSelisih]   = useState(0);
  const [zona, setZona]         = useState('Asia/Makassar');

  // Sengaja terpisah dari timer: digabung, setiap selisih baru memicu permintaan baru tanpa henti
  useEffect(() => {
    api.get('/api/presensi/server-time').then((d: any) => {
      if (d?.timestamp) setSelisih(d.timestamp - Date.now());
      if (d?.timezone)  setZona(d.timezone);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setInterval(() => setSekarang(new Date(Date.now() + selisih)), 1000);
    return () => clearInterval(t);
  }, [selisih]);

  return { sekarang, zona };
}
