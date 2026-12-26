import React, { useId } from 'react';

// Posisi bintang [x, y, radius] pada kanvas 1440 x 440
const BINTANG: [number, number, number][] = [
  [90, 70, 1.6], [210, 150, 1.2], [330, 40, 1.4], [470, 110, 1.8], [560, 30, 1.2],
  [690, 70, 1.6], [820, 25, 1.3], [900, 120, 1.7], [1040, 50, 1.3], [1170, 130, 1.5],
  [1290, 45, 1.8], [1390, 140, 1.2],
];

const JENDELA_SAYAP = [0, 1, 2, 3];

function Pohon({ x, y, s = 1 }: { x: number; y: number; s?: number; key?: React.Key }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-26" width="6" height="28" fill="#0a162d" />
      <ellipse cx="0" cy="-52" rx="21" ry="32" fill="#162c54" />
      <path d="M0 -80 A21 32 0 0 1 0 -20 Z" fill="#1d3869" />
    </g>
  );
}

function Sayap({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-8 262 L10 238 H150 L168 262 Z" fill="#2a4a80" />
      <rect x="0" y="262" width="160" height="98" fill="#1d3869" />
      {JENDELA_SAYAP.map(i => (
        <g key={i} fill="#dccfb8">
          <rect x={14 + i * 36} y="276" width="22" height="26" rx="2" opacity={i % 3 === 1 ? 0.35 : 0.9} />
          <rect x={14 + i * 36} y="316" width="22" height="26" rx="2" opacity={i % 2 === 0 ? 0.75 : 0.3} />
        </g>
      ))}
    </g>
  );
}

/** Ilustrasi gedung sekolah di malam hari untuk latar hero halaman depan. Murni dekorasi. */
export default function HeroIlustrasi({ className = '' }: { className?: string }) {
  // Unik supaya ilustrasi bisa dipakai lebih dari sekali di satu halaman
  const idCahaya = `hero-cahaya-${useId().replace(/\W/g, '')}`;

  return (
    <svg viewBox="0 0 1440 440" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={idCahaya} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#8fa5c8" stopOpacity="0.4" />
          <stop offset="1" stopColor="#8fa5c8" stopOpacity="0" />
        </radialGradient>
      </defs>

      {BINTANG.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#f5f1e8" className="hero-bintang" style={{ animationDelay: `${(i % 5) * 0.8}s` }} />
      ))}

      {/* Cahaya & busur di belakang gedung */}
      <ellipse cx="720" cy="290" rx="380" ry="210" fill={`url(#${idCahaya})`} />
      <g fill="none" stroke="#bccae0" strokeOpacity="0.16">
        <circle cx="720" cy="330" r="210" />
        <circle cx="720" cy="330" r="270" strokeDasharray="3 9" />
        <circle cx="720" cy="330" r="330" />
      </g>

      {/* Bukit belakang */}
      <path d="M0 330 C180 250 330 300 480 318 S780 262 960 306 S1280 250 1440 300 V440 H0 Z" fill="#162c54" opacity="0.75" />

      {/* Gedung sekolah */}
      <Sayap x={492} />
      <Sayap x={788} />
      <rect x="640" y="222" width="160" height="138" fill="#2a4a80" />
      <path d="M626 224 L720 166 L814 224 Z" fill="#eae3d4" />
      <path d="M654 216 L720 176 L786 216 Z" fill="#1d3869" />
      <circle cx="720" cy="201" r="10" fill="#dccfb8" />
      <path d="M720 195 V201 L724 204" fill="none" stroke="#0d0d0f" strokeWidth="1.6" strokeLinecap="round" />
      <g fill="#eae3d4">
        {[652, 682, 748, 778].map(x => <rect key={x} x={x} y="232" width="10" height="122" />)}
        <rect x="640" y="224" width="160" height="7" />
      </g>
      <path d="M702 354 V296 A18 18 0 0 1 738 296 V354 Z" fill="#dccfb8" />
      <path d="M720 278 V354" stroke="#1d3869" strokeWidth="2" />
      <path d="M632 354 H808 V360 H632 Z M622 360 H818 V368 H622 Z" fill="#bccae0" />

      {/* Tiang bendera */}
      <path d="M720 166 V104" stroke="#eae3d4" strokeWidth="3" strokeLinecap="round" />
      <path d="M721 106 C736 98 748 114 766 106 V132 C748 140 736 124 721 132 Z" fill="#f5f1e8" className="hero-bendera" />

      {/* Bukit depan, jalan & pohon */}
      <path d="M0 372 C240 330 460 366 720 364 S1210 332 1440 374 V440 H0 Z" fill="#102141" />
      <path d="M700 366 H740 L804 440 H636 Z" fill="#dccfb8" opacity="0.28" />
      {([[90, 366, 1], [158, 360, 0.75], [330, 358, 0.9], [436, 364, 1.15], [478, 366, 0.8], [962, 366, 0.85], [1006, 364, 1.15], [1130, 356, 0.8], [1270, 356, 1], [1340, 362, 0.75]] as const).map(([x, y, s]) => (
        <Pohon key={x} x={x} y={y} s={s} />
      ))}
    </svg>
  );
}
