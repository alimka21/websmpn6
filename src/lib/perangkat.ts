// Tanda pengenal browser ini. Server memakainya untuk mengunci ujian ke satu perangkat.
const KUNCI = 'perangkat_id';
let cadangan = '';

/** UUID acak, juga di halaman tanpa HTTPS yang tidak punya crypto.randomUUID. */
export const buatId = (): string => crypto.randomUUID?.()
  ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));

export function idPerangkat(): string {
  try {
    let id = localStorage.getItem(KUNCI);
    if (!id) localStorage.setItem(KUNCI, (id = buatId()));
    return id;
  } catch {
    return (cadangan ||= buatId());
  }
}
