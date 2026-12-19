"use client";

import { useState } from "react";
import { DoorMonth } from "./doors";
import { Deco } from "./deco";
import { specialDay } from "@/lib/holidays";

/**
 * お菓子のアドベントカレンダーの箱。ミシン目の小窓に日付があり、
 * 開けるとトレーのくぼみにその日のギフトが入っている。
 * 1日から月末まで日付順に並ぶ。柄は日付から決まる（毎回同じ）。
 */

export type BoxInfo = { has: boolean; opened: boolean; locked: boolean; emoji?: string };

/** 箱の見た目 */
export type BoxStyle = "mix" | "arch" | "round" | "present" | "plain";
export const BOX_STYLES: { id: BoxStyle; name: string; desc: string }[] = [
  { id: "mix", name: "いろいろな柄", desc: "四角い窓、柄がひとつずつちがう" },
  { id: "arch", name: "アーチの扉", desc: "同じ形の扉が真ん中から開く" },
  { id: "round", name: "まるい窓", desc: "クラフト紙の箱に丸いミシン目" },
  { id: "present", name: "小さなプレゼント", desc: "リボンのふたを持ち上げる" },
  { id: "plain", name: "ノーマル", desc: "曜日つきのふつうのカレンダー" },
];

/** 日付から決まる 0〜1 の値（並び替えと大きさ用） */
function hash(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}


type BoxProps = {
  style?: BoxStyle | string;
  today: string;
  info: (date: string) => BoxInfo;
  onTap: (date: string) => void;
  opening?: string | null;
  shake?: string | null;
  title?: string;
  fixed?: boolean; // 見本用：月の切り替えを出さない
};

/** 見た目に合わせて箱を出す。「ノーマル」だけは以前からの曜日つきカレンダー */
export function TreatBox(props: BoxProps) {
  if (props.style === "plain") {
    if (props.fixed) return <PlainMini today={props.today} info={props.info} />;
    return <DoorMonth today={props.today} info={props.info} onTap={props.onTap} opening={props.opening} shake={props.shake} />;
  }
  return <Box {...props} />;
}

/** ノーマルの見本（設定や選択画面の小さな絵） */
function PlainMini({ today, info }: { today: string; info: (date: string) => BoxInfo }) {
  const [y, m] = today.split("-").map(Number);
  const lead = new Date(y, m - 1, 1).getDay();
  const days = new Date(y, m, 0).getDate();
  return (
    <div className="plainmini">
      {["日", "月", "火", "水", "木", "金", "土"].map((w) => <span key={w} className="pw">{w}</span>)}
      {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
      {Array.from({ length: days }, (_, i) => {
        const x = info(`${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
        return <span key={i} className={`pd${x.has ? " has" : ""}${x.opened ? " open" : ""}`}>{x.opened ? x.emoji : i + 1}</span>;
      })}
    </div>
  );
}

function Box({ today, info, onTap, opening, shake, title, style = "mix", fixed = false }: BoxProps) {
  const [ty, tm] = today.split("-").map(Number);
  const [ym, setYm] = useState({ y: ty, m: tm });
  const days = new Date(ym.y, ym.m, 0).getDate();
  // 1日から月末まで、日付順に全部並べる。ギフトのない日も窓として見せる
  const dates = Array.from({ length: days }, (_, i) => `${ym.y}-${String(ym.m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
  const move = (k: number) => setYm(({ y, m }) => { const d = new Date(y, m - 1 + k, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });
  const kind: BoxStyle = BOX_STYLES.some((b) => b.id === style) ? (style as BoxStyle) : "mix";

  return (
    <div className={`tbox s-${kind}`}>
      <div className="tbox-lid" aria-hidden={fixed}>
        {fixed ? <span className="tbox-tag">{title ?? "Advent"}</span> : (
          <>
            <button className="tbox-nav" onClick={() => move(-1)} aria-label="前の月">‹</button>
            <span className="tbox-tag">{ym.y}年 {ym.m}月</span>
            <button className="tbox-nav" onClick={() => move(1)} aria-label="次の月">›</button>
            {(ym.y !== ty || ym.m !== tm) && <button className="tbox-nav tbox-now" onClick={() => setYm({ y: ty, m: tm })}>今月</button>}
          </>
        )}
      </div>
      <div className="tbox-front">
        {dates.map((date) => {
          const x = info(date);
          const d = +date.slice(8);
          const open = x.has && (x.opened || opening === date);
          // クリスマスなどの特別な日は、窓そのものをその日の色と飾りにする
          const sp = x.has ? specialDay(date) : null;
          const cls = [
            "twin",
            sp ? `sp sp-${sp.key}` : "",
            !x.has ? "none" : open ? "open" : x.locked ? "locked" : "ready",
            date === today ? "today" : "",
            shake === date ? "shake" : "",
            `p${Math.floor(hash(date, 3) * 4)}`,
          ].join(" ");
          const label = `${ym.m}月${d}日${sp ? `・${sp.name}` : ""}${!x.has ? "（ギフトなし）" : x.opened ? "（開けた）" : x.locked ? "（まだ開けられない）" : "（開けられる）"}`;
          return (
            <button key={date} className={cls} onClick={() => onTap(date)} aria-label={label}>
              <span className="tray" aria-hidden>
                <span className="cup">{open ? x.emoji ?? "✨" : ""}</span>
              </span>
              {kind === "arch" && <><span className="flap fl" aria-hidden><i className="fback" /></span><span className="flap fr" aria-hidden><i className="fback" /></span></>}
              <span className={kind === "arch" ? "tlabel" : "flap"} aria-hidden>
                {sp && <span className="tdeco"><Deco k={sp.key} /></span>}
                <span className="tnum"><span>{d}</span></span>
                {x.has && !x.opened && !x.locked && <span className="tglint" />}
                {x.has && !x.opened && <span className="tbow">{x.locked ? "🔒" : "🎀"}</span>}
                {kind !== "arch" && kind !== "present" && <i className="fback" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 4つの見た目を小さな見本つきで並べる（設定画面と、受け取る人が自分で選ぶときの両方で使う） */
export function BoxChoices({ cur, color, today, onPick, busy }: { cur?: string; color?: string; today: string; onPick: (id: BoxStyle) => void; busy?: boolean }) {
  const now = BOX_STYLES.some((b) => b.id === cur) ? cur : "mix";
  const ym = today.slice(0, 8);
  const info = (d: string) => { const n = +d.slice(8); return { has: n % 5 !== 4, opened: n === 1 || n === 2, locked: false, emoji: n === 1 ? "💌" : "🍫" }; };
  return (
    <div className="boxpick">
      {BOX_STYLES.map((b) => (
        <button key={b.id} type="button" className="boxpick-item" aria-pressed={now === b.id} disabled={busy} onClick={() => onPick(b.id)}>
          <div className="boxpick-mini" style={{ "--c": color } as React.CSSProperties} aria-hidden inert>
            <TreatBox today={`${ym}08`} info={info} onTap={() => {}} style={b.id} title=" " fixed />
          </div>
          <b>{b.name}</b>
          <span className="status">{b.desc}</span>
        </button>
      ))}
    </div>
  );
}
