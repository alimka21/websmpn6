// Tampilan nilai ujian untuk halaman siswa. Satu sumber supaya batas warna
// (75 ke atas hijau, 60 ke atas kuning, di bawahnya merah) sama di semua halaman.
const GAYA = {
  lulus:  { teks: 'text-green-700', chip: 'bg-green-50 text-green-700 ring-green-200', panel: 'bg-green-50 ring-green-200' },
  cukup:  { teks: 'text-amber-700', chip: 'bg-amber-50 text-amber-800 ring-amber-200', panel: 'bg-amber-50 ring-amber-200' },
  kurang: { teks: 'text-red-700',   chip: 'bg-red-50 text-red-700 ring-red-200',       panel: 'bg-red-50 ring-red-200' },
};

export function gayaNilai(nilai: number) {
  if (nilai >= 75) return GAYA.lulus;
  if (nilai >= 60) return GAYA.cukup;
  return GAYA.kurang;
}

export function ChipNilai({ nilai, kosong = 'Belum dinilai' }: { nilai: number | null | undefined; kosong?: string }) {
  if (nilai === null || nilai === undefined) {
    return <span className="text-xs italic text-on-surface-variant">{kosong}</span>;
  }
  return (
    <span className={`inline-flex min-w-12 items-center justify-center rounded-full px-3 py-1 text-sm font-bold tabular-nums ring-1 ${gayaNilai(nilai).chip}`}>
      {nilai}
    </span>
  );
}
