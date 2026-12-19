/** 12/20〜12/26 だけ、受け取る人のカレンダーをクリスマスの見た目にする（深い緑・クリーム・赤いリボン・金の光） */

export const isXmasWeek = (today: string) => {
  const md = today.slice(5);
  return md >= "12-20" && md <= "12-26";
};

/** ぼんやり光る金の玉。位置と大きさは固定（毎回同じ見た目） */
const LIGHTS = [
  [6, 8, 70], [18, 22, 34], [88, 6, 90], [76, 18, 40], [94, 34, 26], [4, 40, 46], [12, 64, 30], [90, 58, 64],
  [70, 80, 36], [24, 88, 72], [50, 4, 28], [60, 94, 24], [36, 46, 18], [82, 86, 50], [44, 70, 20], [2, 92, 30],
];

export function XmasBg() {
  return (
    <div className="xmas-bg" aria-hidden>
      {LIGHTS.map(([x, y, s], i) => (
        <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, "--i": i } as React.CSSProperties} />
      ))}
    </div>
  );
}

/** 赤いリボンと蝶結び（区切り線） */
export function XmasRibbon() {
  return (
    <svg className="xmas-ribbon" viewBox="0 0 320 44" preserveAspectRatio="xMidYMid meet" aria-hidden>
      <defs>
        <linearGradient id="xr" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2484a" />
          <stop offset="1" stopColor="#a91f2a" />
        </linearGradient>
      </defs>
      <rect x="0" y="19" width="320" height="6" rx="3" fill="url(#xr)" />
      {/* 垂れ */}
      <path d="M156 24 L146 42 L151 40 L153 44 L160 26 Z" fill="#a91f2a" />
      <path d="M164 24 L174 42 L169 40 L167 44 L160 26 Z" fill="#a91f2a" />
      {/* 輪 */}
      <path d="M160 22 C148 6 128 6 130 20 C132 34 150 30 160 22 Z" fill="url(#xr)" />
      <path d="M160 22 C172 6 192 6 190 20 C188 34 170 30 160 22 Z" fill="url(#xr)" />
      <path d="M160 22 C152 14 140 12 139 19" stroke="#f08a86" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".7" />
      <path d="M160 22 C168 14 180 12 181 19" stroke="#f08a86" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".7" />
      <ellipse cx="160" cy="22" rx="6" ry="6.5" fill="#c3313a" />
      <ellipse cx="158.5" cy="20.5" rx="2" ry="1.6" fill="#f3a29c" opacity=".7" />
    </svg>
  );
}
