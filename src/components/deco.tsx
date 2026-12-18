import type { Special } from "@/lib/holidays";

/** 特別な日の扉の飾り（絵文字ではなく図形なので、どの端末でも同じ見た目） */
export function Deco({ k }: { k: Special["key"] }) {
  switch (k) {
    case "xmaseve": // リース
      return (
        <svg className="deco" viewBox="0 0 40 40" aria-hidden>
          <circle cx="20" cy="21" r="11" fill="none" stroke="#1e7a4c" strokeWidth="6" />
          <circle cx="20" cy="21" r="11" fill="none" stroke="#2fa266" strokeWidth="2.4" strokeDasharray="3 4" />
          {[[11, 15], [27, 13], [30, 25], [14, 29], [22, 32]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.7" fill="#e23b3b" />)}
          <path d="M20 10l-6-4v7zM20 10l6-4v7z" fill="#d72f3a" /><circle cx="20" cy="10" r="1.8" fill="#b51f2b" />
        </svg>
      );
    case "xmas": // 星とオーナメント
      return (
        <svg className="deco" viewBox="0 0 40 40" aria-hidden>
          <path d="M20 4l3.2 7 7.6.8-5.7 5.1 1.7 7.5L20 20.6l-6.8 3.8 1.7-7.5-5.7-5.1 7.6-.8z" fill="#f6cf57" stroke="#fff2b8" strokeWidth=".8" />
          <path d="M8 30h24" stroke="#f6cf57" strokeWidth="1" />
          <circle cx="12" cy="34" r="3" fill="#fff" /><circle cx="20" cy="35" r="3" fill="#f6cf57" /><circle cx="28" cy="34" r="3" fill="#fff" />
        </svg>
      );
    case "nye": // 夜空と月
      return (
        <svg className="deco" viewBox="0 0 40 40" aria-hidden>
          <path d="M24 8a11 11 0 1 0 9 15 9 9 0 1 1-9-15z" fill="#f6d77a" />
          {[[9, 10], [14, 30], [32, 9], [8, 22]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 2.4}l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z`} fill="#fff" />)}
        </svg>
      );
    case "newyear": // 初日の出
      return (
        <svg className="deco" viewBox="0 0 40 40" aria-hidden>
          <circle cx="20" cy="22" r="10" fill="#d7263d" />
          <path d="M4 30c6-3 10-3 16 0s10 3 16 0v8H4z" fill="#c9a04a" opacity=".85" />
          <path d="M4 34c6-3 10-3 16 0s10 3 16 0" fill="none" stroke="#fff" strokeWidth="1.2" />
        </svg>
      );
    case "valentine":
    case "whiteday":
      return (
        <svg className="deco" viewBox="0 0 40 40" aria-hidden>
          <path d="M20 33S7 25 7 16.5A6.5 6.5 0 0 1 20 13a6.5 6.5 0 0 1 13 3.5C33 25 20 33 20 33z" fill={k === "valentine" ? "#fff" : "none"} stroke="#fff" strokeWidth="2.4" />
          <circle cx="31" cy="9" r="1.4" fill="#fff" /><circle cx="9" cy="8" r="1" fill="#fff" />
        </svg>
      );
    case "halloween": // かぼちゃ
      return (
        <svg className="deco" viewBox="0 0 40 40" aria-hidden>
          <path d="M20 11c1-3 3-4 5-4" stroke="#3a7d2c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <ellipse cx="20" cy="23" rx="13" ry="11" fill="#f08a24" /><ellipse cx="20" cy="23" rx="5" ry="11" fill="#f59d3d" />
          <path d="M13 21l3-3 3 3zM21 21l3-3 3 3zM13 27q7 5 14 0q-7 2-14 0z" fill="#2b1a0f" />
        </svg>
      );
  }
}
