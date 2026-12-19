"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { brandOf, safeUrl, ymd } from "@/lib/gifts";
import type { Effect, GiftCard } from "@/lib/types";
import { specialDay } from "@/lib/holidays";
import { Deco } from "./deco";
import { TicketArt } from "./TicketArt";
import { Falling, Scratch } from "./effects";

const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

export type DoorInfo = { has: boolean; opened: boolean; locked: boolean; emoji?: string; off?: boolean; mark?: string };

/** 1か月分のドア。ドアの見た目だけを持ち、タップされたら onTap を呼ぶ */
export function DoorMonth({ today, info, onTap, selected, setup = false, opening, shake }: {
  today: string;
  info: (date: string) => DoorInfo;
  onTap: (date: string) => void;
  selected?: string;
  setup?: boolean;
  opening?: string | null;
  shake?: string | null;
}) {
  const [ty, tm] = today.split("-").map(Number);
  const [ym, setYm] = useState({ y: ty, m: tm });
  useEffect(() => {
    if (selected) setYm({ y: +selected.slice(0, 4), m: +selected.slice(5, 7) });
  }, [selected]);
  const first = new Date(ym.y, ym.m - 1, 1);
  const days = new Date(ym.y, ym.m, 0).getDate();
  const cells: (string | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => ymd(ym.y, ym.m, i + 1))];
  const move = (k: number) => setYm(({ y, m }) => { const d = new Date(y, m - 1 + k, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });

  return (
    <>
      <div className="gmonth">
        <button className="btn sm ghost" onClick={() => move(-1)} aria-label="前の月">‹</button>
        <h3>{ym.y}年 {ym.m}月</h3>
        <button className="btn sm ghost" onClick={() => move(1)} aria-label="次の月">›</button>
        {(ym.y !== ty || ym.m !== tm) && <button className="btn sm" onClick={() => setYm({ y: ty, m: tm })}>今月</button>}
      </div>
      <div className="gweek" aria-hidden>{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
      <div className="doors">
        {cells.map((date, i) => {
          if (!date) return <span key={`b${i}`} />;
          const d = +date.slice(8);
          const x = info(date);
          const sp = x.has ? specialDay(date) : null;
          const cls = [
            sp ? `sp sp-${sp.key}` : "",
            "door", x.has ? "has" : "empty",
            x.has && x.locked && !setup ? "locked" : "",
            x.opened || opening === date ? "opened" : "",
            date === today ? "today" : "",
            shake === date ? "shake" : "",
            setup && selected === date ? "sel" : "",
            setup && x.off ? "off" : "",
            setup && x.mark ? "marked" : "",
            `t${d % 4}`,
          ].join(" ");
          const label = `${ym.m}月${d}日${sp ? `・${sp.name}` : ""}${setup && x.mark ? `・${x.mark}` : ""}${x.has ? (x.opened ? "（開けた）" : x.off ? "（オフ）" : x.locked ? "（まだ開けられない）" : "（ギフトあり）") : ""}`;
          return (
            <button key={date} className={cls} onClick={() => onTap(date)} aria-label={label} aria-pressed={setup ? selected === date : undefined}>
              <span className="behind">{x.has ? (x.opened || setup ? x.emoji : "✨") : ""}</span>
              <span className="leaf">
                {sp && <Deco k={sp.key} />}
                <span className="num">{d}</span>
                <span className="knob" />
                {x.has && !x.opened && <span className="bow">{x.locked && !setup ? "🔒" : "🎀"}</span>}
                {setup && x.has && <span className="peek">{x.emoji}</span>}
              </span>
              {setup && x.mark && <span className="omark" aria-hidden>★</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

export type ShownGift = { date: string; emoji: string; title: string; message: string; cards: GiftCard[]; effect?: Effect; photos?: string[] };

/** 開けたときに出てくるギフト。preview のときは準備画面からの見た目の確認 */
export function Reveal({ g, onClose, toast, preview = false, closeLabel = "閉じる", scratch = false, label, secret = false }: {
  g: ShownGift; onClose: () => void; toast: (m: string) => void; preview?: boolean; closeLabel?: string;
  scratch?: boolean | "frost"; label?: string; secret?: boolean;
}) {
  const [covered, setCovered] = useState(!!scratch);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const [, m, d] = g.date.split("-").map(Number);
  return (
    <div className="gover" role="dialog" aria-modal="true" aria-label="ギフト" onClick={covered ? undefined : onClose}>
      {!covered && <Falling kind={g.effect} />}
      <div className={`gpop${secret ? " gpop-secret" : ""}`} onClick={(e) => e.stopPropagation()}>
        {covered && <Scratch frost={scratch === "frost"} onDone={() => setCovered(false)} />}
        {preview && <span className="gprev">プレビュー（ドアはまだ開いていません）</span>}
        <span className="gdate">{label ?? `${m}月${d}日のサプライズ`}</span>
        <div className="gbig">{g.emoji}</div>
        <h2>{g.title || "サプライズギフト"}</h2>
        {g.message && <p className="gmsg">{g.message}</p>}
        {!!g.photos?.length && <Photos list={g.photos} />}
        {g.cards.map((c) => <CardView key={c.id} c={c} toast={toast} date={g.date} />)}
        <button className="btn primary" onClick={onClose} autoFocus>{preview ? "プレビューを閉じる" : closeLabel}</button>
      </div>
    </div>
  );
}

/** 手紙の下の写真。タップで大きく */
function Photos({ list }: { list: string[] }) {
  const [big, setBig] = useState<number | null>(null);
  useEffect(() => {
    if (big === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setBig((b) => (b === null ? b : (b + 1) % list.length));
      if (e.key === "ArrowLeft") setBig((b) => (b === null ? b : (b + list.length - 1) % list.length));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [big, list.length]);
  return (
    <>
      <div className={`gphotos n${list.length === 1 ? 1 : list.length % 2 === 0 && list.length < 6 ? 2 : 3}`}>
        {list.map((src, i) => (
          <button key={i} className="gphoto" onClick={() => setBig(i)} aria-label={`写真 ${i + 1} を大きく見る`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      {big !== null && (
        <div className="glight" role="dialog" aria-label="写真" onClick={(e) => { e.stopPropagation(); setBig(null); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={list[big]} alt={`写真 ${big + 1}`} />
          {list.length > 1 && (
            <div className="glight-nav" onClick={(e) => e.stopPropagation()}>
              <button className="btn sm" onClick={() => setBig((big + list.length - 1) % list.length)} aria-label="前の写真">←</button>
              <span>{big + 1} / {list.length}</span>
              <button className="btn sm" onClick={() => setBig((big + 1) % list.length)} aria-label="次の写真">→</button>
            </div>
          )}
          <span className="glight-x">タップで閉じる</span>
        </div>
      )}
    </>
  );
}

export function Confetti({ n = 28 }: { n?: number }) {
  return <Falling n={n} />;
}

function CardView({ c, toast, date }: { c: GiftCard; toast: (m: string) => void; date: string }) {
  if (c.ticket) {
    return (
      <div className="tcard-reveal">
        <TicketArt name={c.brand} date={date} style={c.style} />
        <span className="status">「わたしのチケット」に入りました。使いたいときに QR を見せてね</span>
      </div>
    );
  }
  const b = brandOf(c.brand);
  const url = safeUrl(c.url);
  const copy = async (v: string, what: string) => {
    try { await navigator.clipboard.writeText(v); toast(`${what}をコピーしました`); } catch { toast("コピーできませんでした"); }
  };
  return (
    <div className="gcard" style={{ "--b": b.color } as React.CSSProperties}>
      <div className="gcard-top">
        <span className="gcard-ic">{b.icon}</span>
        <b>{c.brand || "ギフトカード"}</b>
        {c.amount && <span className="gcard-amt">{c.amount}</span>}
      </div>
      {c.code && (
        <div className="gcode"><span>コード</span><code>{c.code}</code><button className="btn sm" onClick={() => copy(c.code, "コード")}>コピー</button></div>
      )}
      {c.pin && (
        <div className="gcode"><span>PIN</span><code>{c.pin}</code><button className="btn sm" onClick={() => copy(c.pin, "PIN")}>コピー</button></div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {c.image && <img className="gimg" src={c.image} alt={`${c.brand}のギフト画像`} />}
      {url && <a className="btn gcard-go" href={url} target="_blank" rel="noopener noreferrer">ギフトを受け取る ↗</a>}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2400);
    return () => clearTimeout(t);
  }, [msg]);
  const el = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [el, setMsg as (m: string) => void] as const;
}

/** QR コード（SVG）。読み取りやすいように白地・余白つき */
export function Qr({ text, size = 220 }: { text: string; size?: number }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toString(text, { type: "svg", margin: 2, errorCorrectionLevel: "M" }).then((s) => live && setSvg(s)).catch(() => live && setSvg(""));
    return () => { live = false; };
  }, [text]);
  return <div className="qr" style={{ width: size, height: size }} role="img" aria-label="チケットの QR コード" dangerouslySetInnerHTML={{ __html: svg }} />;
}
