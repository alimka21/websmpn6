import { buatId } from '../lib/perangkat';
import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../lib/api';
import { hanyaDicatat } from '../lib/pelanggaranUjian';
import {
  layarPenuhDidukung, sedangLayarPenuh, masukLayarPenuh,
  siapkanAlarm, bunyikanAlarm, ulangiAlarm, hentikanAlarm,
} from '../lib/layarUjian';

export type ViolationType =
  | 'TAB_SWITCH' | 'FULLSCREEN_EXIT' | 'WINDOW_BLUR'
  | 'DEVTOOLS' | 'SCREENSHOT_ATTEMPT' | 'PASTE_DETECTED'
  | 'AI_EXTENSION' | 'PINTASAN_DIBLOKIR' | 'MASUK_ULANG';

// Satu kejadian = satu pelanggaran. Pindah tab memicu tiga sinyal sekaligus (tab tersembunyi,
// layar penuh tertutup, fokus hilang), jadi ketiganya berbagi satu jeda.
const KELOMPOK: Partial<Record<ViolationType, string>> = {
  TAB_SWITCH: 'KELUAR', FULLSCREEN_EXIT: 'KELUAR', WINDOW_BLUR: 'KELUAR',
};
const JEDA_MS: Record<ViolationType, number> = {
  TAB_SWITCH: 3000, FULLSCREEN_EXIT: 3000, WINDOW_BLUR: 3000,
  SCREENSHOT_ATTEMPT: 2000, PASTE_DETECTED: 4000, PINTASAN_DIBLOKIR: 3000, MASUK_ULANG: 0,
  // Kondisi yang menetap: beri waktu untuk menutupnya sebelum dihitung lagi.
  DEVTOOLS: 30_000, AI_EXTENSION: 30_000,
};

// Selektor DOM yang diinjek ekstensi AI populer di Chrome/Firefox.
const AI_EXT_SELECTORS = [
  '#monica-ai-root', '#monica-ai', '.monica-ai-root',
  '#sider-bubble', '#sider-panel', '#sider-extension-root',
  '.merlin-extension-root', '#merlin-root', '#merlin-overlay',
  '#chatgpt-chrome-plugin', '#chatgpt-extension-root',
  '[id*="immersive-translate"]',
  '#copilot-root', '#copilot-extension', '#bing-chat-root',
  '.kimi-plugin-root', '[id*="kimi-extension"]',
  '#perplexity-companion', '#haptik-xdk',
  '[data-extension-id]',
];
const AI_EXT_ID_RE = /monica|sider.{0,10}ext|merlin.{0,10}ext|chatgpt.{0,10}ext|copilot.{0,10}ext|kimi.{0,10}ext|gemini.{0,10}ext|gpt.{0,5}ext|ai.{0,5}assistant/i;

export interface Violation {
  type: ViolationType;
  message: string;
  timestamp: Date;
}

interface ItemAntrian { id: string; tipe: ViolationType; pesan: string }

interface UseAntiCheatProps {
  sessionId: string;
  /** Pengawasan berjalan hanya saat true (soal sudah dimuat dan ini satu-satunya tab). */
  aktif: boolean;
  maxViolations: number;
  /** Hitungan dari server saat halaman dimuat. */
  jumlahAwal: number;
  /** Simpan jawaban terakhir sebelum pelanggaran yang menghentikan ujian dikirim. */
  sebelumDihentikan: () => Promise<unknown>;
  /** Ujian berakhir karena pelanggaran. diServer = server sudah menutup sesinya. */
  onDihentikan: (diServer: boolean) => void;
  /** Ujian sudah dilanjutkan di perangkat lain atas izin guru. */
  onPindahPerangkat: () => void;
}

export function useAntiCheat(props: UseAntiCheatProps) {
  const { sessionId, aktif, maxViolations, jumlahAwal } = props;
  const [violationCount, setViolationCount] = useState(jumlahAwal);
  const [isFullscreen, setIsFullscreen] = useState(() => layarPenuhDidukung && sedangLayarPenuh());
  const [gagalPenuh, setGagalPenuh] = useState(false);
  const [isWarningVisible, setIsWarningVisible] = useState(false);
  const [latestViolation, setLatestViolation] = useState<Violation | null>(null);

  // Ref supaya pemasang event tidak dibongkar pasang setiap render (timer ujian merender
  // tiap detik, dan bongkar pasang membatalkan pemeriksaan yang sedang menunggu).
  const propsRef = useRef(props);
  propsRef.current = props;
  const jumlahRef = useRef(0);
  const berhentiRef = useRef(false);
  const terakhirRef = useRef<Record<string, number>>({});
  const mengirimRef = useRef(new Set<string>());
  const sudahMasukRef = useRef(false);

  const setJumlah = useCallback((n: number) => {
    jumlahRef.current = Math.max(jumlahRef.current, n);
    setViolationCount(jumlahRef.current);
  }, []);
  useEffect(() => { setJumlah(jumlahAwal); }, [jumlahAwal, setJumlah]);

  /** Matikan pengawasan. Dipanggil saat ujian selesai, sebelum keluar layar penuh. */
  const berhenti = useCallback(() => {
    berhentiRef.current = true;
    hentikanAlarm();
  }, []);

  const akhiri = useCallback((diServer: boolean) => {
    if (berhentiRef.current) return;
    berhenti();
    propsRef.current.onDihentikan(diServer);
  }, [berhenti]);

  // ── Antrian kirim ───────────────────────────────────────────────
  // Ditulis ke localStorage sebelum dikirim, karena ponsel membekukan jaringan saat
  // aplikasi lain dibuka. Id tetap membuat kiriman ulang tidak dihitung dua kali.
  const kunciAntrian = `vq_${sessionId}`;
  const bacaAntrian = useCallback((): ItemAntrian[] => {
    try {
      const isi = JSON.parse(localStorage.getItem(kunciAntrian) || '[]');
      return Array.isArray(isi) ? isi.filter(x => x?.id && x?.tipe) : [];
    } catch { return []; }
  }, [kunciAntrian]);
  const tulisAntrian = useCallback((isi: ItemAntrian[]) => {
    try {
      if (isi.length) localStorage.setItem(kunciAntrian, JSON.stringify(isi));
      else localStorage.removeItem(kunciAntrian);
    } catch { /* penyimpanan penuh: kiriman langsung tetap berjalan */ }
  }, [kunciAntrian]);

  const kirim = useCallback(async (item: ItemAntrian): Promise<boolean> => {
    if (mengirimRef.current.has(item.id)) return true;
    mengirimRef.current.add(item.id);
    try {
      const res = await api.post(`/api/siswa/sesi/${sessionId}/violation`, item);
      tulisAntrian(bacaAntrian().filter(x => x.id !== item.id));
      if (typeof res?.jumlah === 'number') setJumlah(res.jumlah);
      if (res?.berakhir) akhiri(true);
      return true;
    } catch (err: any) {
      // 400/404: sesi direset atau isi tidak sah, mengulang tidak ada gunanya.
      if (err?.status === 400 || err?.status === 404 || err?.status === 423) {
        tulisAntrian(bacaAntrian().filter(x => x.id !== item.id));
      }
      if (err?.status === 423) propsRef.current.onPindahPerangkat();
      return false;
    } finally {
      mengirimRef.current.delete(item.id);
    }
  }, [sessionId, bacaAntrian, tulisAntrian, setJumlah, akhiri]);

  const kirimUlang = useCallback(async () => {
    for (const item of bacaAntrian()) await kirim(item);
  }, [bacaAntrian, kirim]);

  const triggerViolation = useCallback(async (type: ViolationType, message: string): Promise<boolean> => {
    if (berhentiRef.current || !propsRef.current.aktif) return false;

    const kelompok = KELOMPOK[type] ?? type;
    const now = Date.now();
    if (now - (terakhirRef.current[kelompok] ?? -Infinity) < JEDA_MS[type]) return false;
    terakhirRef.current[kelompok] = now;

    const item: ItemAntrian = { id: buatId(), tipe: type, pesan: message };
    tulisAntrian([...bacaAntrian(), item]);

    if (type !== 'MASUK_ULANG') {
      setLatestViolation({ type, message, timestamp: new Date() });
      setIsWarningVisible(true);
      bunyikanAlarm();
    }

    const dihitung = !hanyaDicatat(type);
    if (dihitung) setJumlah(jumlahRef.current + 1);
    const terakhir = dihitung && jumlahRef.current >= propsRef.current.maxViolations;
    if (terakhir) {
      // Server menutup sesi begitu pelanggaran ini diterima, jadi jawaban harus masuk lebih dulu.
      await Promise.race([
        propsRef.current.sebelumDihentikan().catch(() => {}),
        new Promise(r => setTimeout(r, 4000)),
      ]);
    }
    const terkirim = await kirim(item);
    if (terakhir && !terkirim) akhiri(false);
    return true;
  }, [bacaAntrian, tulisAntrian, setJumlah, kirim, akhiri]);

  // ── Deteksi keluar dari ujian dan pintasan ──────────────────────
  useEffect(() => {
    if (!aktif) return;
    const komputer = window.matchMedia('(pointer: fine)').matches;
    let timerTab = 0;
    let timerFokus = 0;
    let hiddenAt = 0;
    let sudahDicatat = false;

    const pergi = (type: ViolationType, message: string) => {
      if (berhentiRef.current) return;
      triggerViolation(type, message);
      ulangiAlarm();
    };
    const cekKembali = () => {
      const diUjian = !document.hidden && (!komputer || document.hasFocus())
        && (!layarPenuhDidukung || sedangLayarPenuh());
      if (diUjian) hentikanAlarm();
    };

    const PESAN_TAB = 'Terdeteksi berpindah tab atau membuka aplikasi lain.';
    const onVisibility = () => {
      clearTimeout(timerTab);
      if (document.hidden) {
        hiddenAt = Date.now();
        sudahDicatat = false;
        // Jeda 150 ms: abaikan kedipan sistem.
        timerTab = window.setTimeout(() => {
          if (!document.hidden) return;
          sudahDicatat = true;
          pergi('TAB_SWITCH', PESAN_TAB);
        }, 150);
      } else {
        // iPhone membekukan timer di latar belakang, jadi dicatat saat siswa kembali.
        if (!sudahDicatat && hiddenAt && Date.now() - hiddenAt >= 100) {
          triggerViolation('TAB_SWITCH', PESAN_TAB);
        }
        hiddenAt = 0;
        cekKembali();
      }
    };

    const onFullscreen = () => {
      const penuh = sedangLayarPenuh();
      setIsFullscreen(penuh);
      if (penuh) cekKembali();
      else pergi('FULLSCREEN_EXIT', 'Terdeteksi keluar dari mode layar penuh.');
    };

    const onBlur = () => {
      clearTimeout(timerFokus);
      // Komputer: jendela lain di atas ujian tidak menyembunyikan tab, jadi fokus yang diperiksa.
      // Ponsel tidak diperiksa karena bilah notifikasi dan papan ketik juga mengambil fokus.
      if (!komputer) return;
      timerFokus = window.setTimeout(() => {
        if (!document.hasFocus()) {
          pergi('WINDOW_BLUR', 'Terdeteksi membuka jendela atau aplikasi lain.');
        }
      }, 1000);
    };
    const onFocus = () => {
      clearTimeout(timerFokus);
      cekKembali();
      kirimUlang();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      const { ctrlKey: ctrl, metaKey: meta, shiftKey: shift, altKey: alt } = e;
      const cmd = ctrl || meta;

      if (e.key === 'F12' || (ctrl && shift && ['I', 'J', 'C'].includes(key))
        || (meta && alt && ['KeyI', 'KeyJ', 'KeyC'].includes(e.code)) || (cmd && key === 'U')) {
        e.preventDefault();
        triggerViolation('DEVTOOLS', 'Mencoba membuka alat pengembang (Developer Tools).');
        return;
      }

      if (e.key === 'PrintScreen' || (cmd && ['P', 'S'].includes(key))
        || (meta && shift && ['Digit3', 'Digit4', 'Digit5'].includes(e.code))) {
        e.preventDefault();
        triggerViolation('SCREENSHOT_ATTEMPT', 'Terdeteksi percobaan tangkap layar atau menyimpan halaman ujian.');
        return;
      }

      // Pintasan untuk keluar atau membuka tab lain: diblokir, berbunyi, dan dicatat.
      if ((cmd && ['T', 'N', 'W', 'TAB', 'L'].includes(key))
        || (alt && ['TAB', 'F4', 'ARROWLEFT', 'ARROWRIGHT'].includes(key)) || e.key === 'F11') {
        e.preventDefault();
        triggerViolation('PINTASAN_DIBLOKIR', `Pintasan ${[ctrl && 'Ctrl', meta && 'Cmd', alt && 'Alt', shift && 'Shift', e.key].filter(Boolean).join('+')} diblokir selama ujian.`);
        return;
      }

      // Diblokir tanpa catatan: muat ulang, pilih semua, salin, potong.
      if (e.key === 'F5' || (cmd && ['R', 'A', 'C', 'X'].includes(key))) e.preventDefault();
    };

    const cegah = (e: Event) => e.preventDefault();

    // Tombol kembali: tetap di halaman ujian.
    const tahanRiwayat = () => window.history.pushState(window.history.state, '', window.location.href);
    if (!sudahMasukRef.current) tahanRiwayat();
    const onPopState = () => {
      if (berhentiRef.current) return;
      tahanRiwayat();
      triggerViolation('PINTASAN_DIBLOKIR', 'Tombol kembali diblokir selama ujian.');
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => { if (!berhentiRef.current) e.preventDefault(); };

    document.addEventListener('visibilitychange', onVisibility);
    if (layarPenuhDidukung) {
      document.addEventListener('fullscreenchange', onFullscreen);
      document.addEventListener('webkitfullscreenchange', onFullscreen);
      setIsFullscreen(sedangLayarPenuh());
    }
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', kirimUlang);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('keydown', onKeyDown);
    ['contextmenu', 'copy', 'cut', 'selectstart'].forEach(n => document.addEventListener(n, cegah));

    // Halaman ditutup lalu dibuka lagi di tengah ujian: guru perlu tahu.
    if (!sudahMasukRef.current) {
      sudahMasukRef.current = true;
      const kunci = `exam_masuk_${sessionId}`;
      if (localStorage.getItem(kunci)) {
        triggerViolation('MASUK_ULANG', 'Halaman ujian ditutup atau dimuat ulang, lalu dibuka lagi.');
      } else {
        try { localStorage.setItem(kunci, '1'); } catch { /* abaikan */ }
      }
    }
    kirimUlang();

    return () => {
      clearTimeout(timerTab);
      clearTimeout(timerFokus);
      hentikanAlarm();
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('webkitfullscreenchange', onFullscreen);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', kirimUlang);
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('keydown', onKeyDown);
      ['contextmenu', 'copy', 'cut', 'selectstart'].forEach(n => document.removeEventListener(n, cegah));
    };
  }, [aktif, sessionId, triggerViolation, kirimUlang]);

  // ── DevTools atau panel samping yang menempel di jendela ────────
  // Dalam layar penuh, jendela dan halaman berukuran sama; zoom mengubah lebar dan tinggi
  // dengan rasio yang sama. Rasio yang berbeda berarti ada panel. Ponsel dilewati karena
  // papan ketik juga mengubah tinggi halaman.
  useEffect(() => {
    if (!aktif || !window.matchMedia('(pointer: fine)').matches) return;
    const id = setInterval(() => {
      if (document.hidden || !sedangLayarPenuh()) return;
      const rasio = (window.outerWidth / window.innerWidth) / (window.outerHeight / window.innerHeight);
      if (Math.abs(rasio - 1) > 0.15) {
        triggerViolation('DEVTOOLS', 'Terdeteksi Developer Tools atau panel samping terbuka di browser.');
      }
    }, 2000);
    return () => clearInterval(id);
  }, [aktif, triggerViolation]);

  // ── Ekstensi AI yang menyisipkan elemen ke halaman ──────────────
  useEffect(() => {
    if (!aktif) return;
    const checkElement = (el: Element) => {
      const id  = el.id ?? '';
      const cls = typeof el.className === 'string' ? el.className : '';
      const isKnownExt = AI_EXT_SELECTORS.some(sel => el.matches(sel));
      const isExtId    = AI_EXT_ID_RE.test(id) || AI_EXT_ID_RE.test(cls);
      const isExtAttr  = el.hasAttribute('crx-extension-id');
      const src = el.tagName === 'IFRAME' ? (el as HTMLIFrameElement).src : '';
      const isExtFrame = !!src && !src.startsWith(window.location.origin) && !src.startsWith('about:');
      if (isKnownExt || isExtId || isExtAttr || isExtFrame) {
        triggerViolation('AI_EXTENSION',
          `Terdeteksi ekstensi AI aktif di browser (${id || cls.slice(0, 40) || el.tagName}). Nonaktifkan semua ekstensi.`);
      }
    };
    const scanAll = () => {
      Array.from(document.body.children).forEach(checkElement);
      document.querySelectorAll(AI_EXT_SELECTORS.join(',')).forEach(checkElement);
    };
    const observer = new MutationObserver(mutations => {
      mutations.forEach(m => m.addedNodes.forEach(n => { if (n instanceof Element) checkElement(n); }));
    });
    observer.observe(document.body, { childList: true });
    scanAll();
    const scanId = setInterval(scanAll, 5000);
    return () => { observer.disconnect(); clearInterval(scanId); };
  }, [aktif, triggerViolation]);

  /** Dipanggil dari tombol di layar gerbang. iPhone langsung lanjut tanpa layar penuh. */
  const requestFullscreen = async () => {
    siapkanAlarm();
    if (!layarPenuhDidukung) { setIsFullscreen(true); return; }
    setGagalPenuh(!(await masukLayarPenuh()));
    setIsFullscreen(sedangLayarPenuh());
  };

  // Input yang bukan dari jari atau papan ketik siswa (event.isTrusted === false).
  const reportUntrustedInput = useCallback((context: string) => {
    triggerViolation('AI_EXTENSION',
      `Terdeteksi input otomatis dari ekstensi atau skrip (${context}). Dilarang memakai alat bantu AI selama ujian.`);
  }, [triggerViolation]);

  const reportPaste = useCallback(() => {
    triggerViolation('PASTE_DETECTED',
      'Terdeteksi menempel teks ke kolom jawaban. Dilarang menyalin jawaban dari sumber lain.');
  }, [triggerViolation]);

  return {
    violationCount,
    isFullscreen,
    isFullscreenSupported: layarPenuhDidukung,
    gagalPenuh,
    isWarningVisible,
    latestViolation,
    requestFullscreen,
    dismissWarning: () => setIsWarningVisible(false),
    reportPaste,
    reportUntrustedInput,
    berhenti,
    maxViolations,
  };
}
