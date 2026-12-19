"use client";

/**
 * お菓子のアドベントカレンダーの箱。ミシン目の小窓に日付があり、
 * 開けるとトレーのくぼみにその日のギフトが入っている。
 * 窓の並びと大きさは日付から決まる（毎回同じ・カレンダー順ではない）。
 */

export type BoxInfo = { opened: boolean; locked: boolean; emoji?: string };

/** 箱の見た目 */
export type BoxStyle = "mix" | "arch" | "round" | "present";
export const BOX_STYLES: { id: BoxStyle; name: string; desc: string }[] = [
  { id: "mix", name: "いろいろな窓", desc: "大きさも柄もばらばら" },
  { id: "arch", name: "アーチの扉", desc: "同じ形の扉が真ん中から開く" },
  { id: "round", name: "まるい窓", desc: "クラフト紙の箱に丸いミシン目" },
  { id: "present", name: "小さなプレゼント", desc: "リボンのふたを持ち上げる" },
];

/** 日付から決まる 0〜1 の値（並び替えと大きさ用） */
function hash(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const SIZES = ["", "", "", "", "w2", "h2", "", "big", "", "w2"];

export function TreatBox({ dates, today, info, onTap, opening, shake, title, style = "mix" }: {
  style?: BoxStyle | string;
  dates: string[];
  today: string;
  info: (date: string) => BoxInfo;
  onTap: (date: string) => void;
  opening?: string | null;
  shake?: string | null;
  title?: string;
}) {
  // いちばん多い月以外の日は「1/2」のように月もつける
  const months = new Map<string, number>();
  for (const d of dates) months.set(d.slice(0, 7), (months.get(d.slice(0, 7)) ?? 0) + 1);
  const main = [...months.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const order = [...dates].sort((a, b) => hash(a) - hash(b));
  // 大きい窓は全体の数に合わせて少なめに
  const kind: BoxStyle = BOX_STYLES.some((b) => b.id === style) ? (style as BoxStyle) : "mix";
  const sizeOf = (d: string) => (kind !== "mix" || dates.length <= 4 ? "" : SIZES[Math.floor(hash(d, 7) * SIZES.length)]);

  return (
    <div className={`tbox s-${kind}`}>
      <div className="tbox-lid" aria-hidden>
        <span className="tbox-tag">{title ?? "Advent"}</span>
      </div>
      <div className="tbox-front">
        {order.map((date) => {
          const x = info(date);
          const [, m, d] = date.split("-").map(Number);
          const open = x.opened || opening === date;
          const cls = [
            "twin", sizeOf(date),
            open ? "open" : "",
            x.locked ? "locked" : "ready",
            date === today ? "today" : "",
            shake === date ? "shake" : "",
            `p${Math.floor(hash(date, 3) * 4)}`,
          ].join(" ");
          const label = `${m}月${d}日${x.opened ? "（開けた）" : x.locked ? "（まだ開けられない）" : "（開けられる）"}`;
          return (
            <button key={date} className={cls} onClick={() => onTap(date)} aria-label={label}>
              <span className="tray" aria-hidden>
                <span className="cup">{open ? x.emoji ?? "✨" : ""}</span>
              </span>
              {kind === "arch" && <><span className="flap fl" aria-hidden><i className="fback" /></span><span className="flap fr" aria-hidden><i className="fback" /></span></>}
              <span className={kind === "arch" ? "tlabel" : "flap"} aria-hidden>
                <span className="tnum"><span className={main && date.slice(0, 7) !== main ? "mm" : undefined}>{main && date.slice(0, 7) !== main && <small>{m}/</small>}{d}</span></span>
                {!x.opened && !x.locked && <span className="tglint" />}
                {kind !== "arch" && kind !== "present" && <i className="fback" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
