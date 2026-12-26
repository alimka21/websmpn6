// Layar penuh dan alarm ujian. Keduanya hanya diizinkan browser setelah siswa mengklik,
// jadi siapkanAlarm() dan masukLayarPenuh() harus dipanggil langsung dari klik tombol.

const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);

/** iPhone tidak menyediakan layar penuh untuk halaman web. */
export const layarPenuhDidukung = !isIOS && typeof document !== 'undefined'
  && !!(document.documentElement.requestFullscreen || (document.documentElement as any).webkitRequestFullscreen);

export const sedangLayarPenuh = () =>
  !!document.fullscreenElement || !!(document as any).webkitFullscreenElement;

export async function masukLayarPenuh(): Promise<boolean> {
  if (!layarPenuhDidukung) return false;
  try {
    const el = document.documentElement as any;
    if (!sedangLayarPenuh()) await (el.requestFullscreen?.() ?? el.webkitRequestFullscreen());
    // Chrome dan Edge di komputer: Ctrl+T, Ctrl+W, Alt+Tab, dan Esc masuk ke halaman ini
    // selama layar penuh, sehingga bisa diblokir. Browser lain mengabaikannya.
    await (navigator as any).keyboard?.lock?.().catch(() => {});
    return true;
  } catch (e) {
    console.error('[UJIAN] Gagal masuk layar penuh:', e);
    return false;
  }
}

export async function keluarLayarPenuh() {
  (navigator as any).keyboard?.unlock?.();
  if (!sedangLayarPenuh()) return;
  const d = document as any;
  await Promise.resolve(d.exitFullscreen?.() ?? d.webkitExitFullscreen?.()).catch(() => {});
}

let ctx: AudioContext | null = null;
let ulang = 0;

export function siapkanAlarm() {
  try {
    const Kelas = window.AudioContext || (window as any).webkitAudioContext;
    if (!Kelas) return;
    ctx ??= new Kelas();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch (e) {
    console.warn('[UJIAN] Alarm tidak bisa disiapkan:', e);
  }
}

export function bunyikanAlarm() {
  siapkanAlarm();
  if (!ctx) return;
  const mulai = ctx.currentTime;
  [880, 660, 880].forEach((frekuensi, i) => {
    const osc = ctx!.createOscillator();
    const gain = ctx!.createGain();
    const t = mulai + i * 0.15;
    osc.type = 'square';
    osc.frequency.value = frekuensi;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.3, t + 0.03);
    gain.gain.setValueAtTime(0.3, t + 0.12);
    gain.gain.linearRampToValueAtTime(0, t + 0.15);
    osc.connect(gain);
    gain.connect(ctx!.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  });
}

/** Alarm berulang selama siswa berada di luar ujian, paling lama 1 menit. */
export function ulangiAlarm() {
  hentikanAlarm();
  bunyikanAlarm();
  let sisa = 40;
  ulang = window.setInterval(() => {
    if (--sisa <= 0) return hentikanAlarm();
    bunyikanAlarm();
  }, 1500);
}

export function hentikanAlarm() {
  clearInterval(ulang);
  ulang = 0;
}
