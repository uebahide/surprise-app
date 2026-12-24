"use client";

import { useEffect, useRef, useState } from "react";
import type { Effect, RecipientPuzzle, Reveal } from "@/lib/types";

export const REVEALS: { id: Reveal; name: string; note: string; game?: boolean }[] = [
  { id: "", name: "ふつう", note: "タップで開く" },
  { id: "scratch", name: "スクラッチ", note: "指でこすって削る" },
  { id: "ribbon", name: "リボン", note: "長押しでほどける" },
  { id: "quiz", name: "合言葉", note: "答えが合うと開く" },
  { id: "shake", name: "ふる", note: "スマホをふって開ける" },
  { id: "envelope", name: "封筒", note: "シールをはがす" },
  { id: "key", name: "鍵", note: "鍵穴にさして回す" },
  { id: "balloon", name: "風船", note: "タップで割る" },
  { id: "gacha", name: "ガチャ", note: "回してカプセル" },
  { id: "frost", name: "くもりガラス", note: "指でふいて見る" },
  { id: "memory", name: "神経衰弱", note: "ペアを3組そろえる", game: true },
  { id: "catch", name: "ハートキャッチ", note: "10個つかまえる", game: true },
  { id: "slide", name: "スライドパズル", note: "3×3を完成させる", game: true },
  { id: "timing", name: "タイミング", note: "真ん中で3回とめる", game: true },
  { id: "whack", name: "もぐらたたき", note: "出てきたら8回タップ", game: true },
  { id: "maze", name: "迷路", note: "ゴールまで進む", game: true },
  { id: "numbers", name: "数字タッチ", note: "1〜9を順番に", game: true },
  { id: "simon", name: "順番おぼえ", note: "光った順に押す", game: true },
];
export const EFFECTS: { id: Effect; name: string }[] = [
  { id: "", name: "紙吹雪" },
  { id: "snow", name: "雪" },
  { id: "sparkle", name: "金のきらめき" },
  { id: "hearts", name: "ハート" },
];

/** 開いた瞬間に降らせるもの */
export function Falling({ kind = "", n = 28 }: { kind?: Effect | string; n?: number }) {
  const k = kind === "snow" || kind === "sparkle" || kind === "hearts" ? kind : "confetti";
  return (
    <div className={`confetti fx-${k}`} aria-hidden>
      {Array.from({ length: n }, (_, i) => <i key={i} style={{ "--i": i, "--m": i % 4, "--d": i % 5, left: `${(i * 37) % 100}%` } as React.CSSProperties} />)}
    </div>
  );
}

/** こすって削る銀の膜。半分くらい削れたら全部はがれる */
export function Scratch({ onDone, frost = false }: { onDone: () => void; frost?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);
  const moves = useRef(0);
  const down = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    // 開くアニメーションで縮んでいる間でも正しい大きさになるよう、変形の影響を受けない offset で測る
    const r = { width: c.offsetWidth, height: c.offsetHeight };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.max(1, Math.round(r.width * dpr));
    c.height = Math.max(1, Math.round(r.height * dpr));
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);
    if (frost) {
      // くもった窓：白っぽい霧に、雪の結晶をいくつか
      const g = ctx.createLinearGradient(0, 0, 0, r.height);
      g.addColorStop(0, "rgba(226,236,248,.97)"); g.addColorStop(1, "rgba(200,216,238,.97)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, r.width, r.height);
      ctx.strokeStyle = "rgba(255,255,255,.9)";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) {
        const cx = ((k * 97) % 100) / 100 * r.width, cy = ((k * 61 + 13) % 100) / 100 * r.height, s = 6 + (k % 3) * 4;
        for (let a = 0; a < 3; a++) {
          const t = (a * Math.PI) / 3;
          ctx.beginPath(); ctx.moveTo(cx - Math.cos(t) * s, cy - Math.sin(t) * s); ctx.lineTo(cx + Math.cos(t) * s, cy + Math.sin(t) * s); ctx.stroke();
        }
      }
      ctx.fillStyle = "rgba(60,80,120,.7)";
    } else {
      const g = ctx.createLinearGradient(0, 0, r.width, r.height);
      g.addColorStop(0, "#cfcbdc"); g.addColorStop(.45, "#eeecf4"); g.addColorStop(.55, "#d9d5e5"); g.addColorStop(1, "#b9b4ca");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, r.width, r.height);
      ctx.strokeStyle = "rgba(255,255,255,.35)";
      ctx.lineWidth = 1;
      for (let x = -r.height; x < r.width; x += 9) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + r.height, r.height); ctx.stroke(); }
      ctx.fillStyle = "rgba(60,52,90,.75)";
    }
    ctx.font = "700 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(frost ? "くもった窓をふいてね" : "指でこすってね", r.width / 2, r.height / 2 - 4);
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText(frost ? "向こうに、今日のサプライズが見えるよ" : "ここに、今日のサプライズがかくれています", r.width / 2, r.height / 2 + 20);
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000"; // 消すときは不透明な線で（半透明だと膜が残る）
  }, [frost]);

  const finish = () => { setGone(true); setTimeout(onDone, 450); };

  function cleared() {
    const c = ref.current!;
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let clear = 0, all = 0;
    for (let i = 3; i < d.length; i += 4 * 37) { all++; if (d[i] < 40) clear++; }
    return all ? clear / all : 0;
  }

  function scratch(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!down.current || gone) return;
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    const k = c.offsetWidth / (r.width || 1);
    const p = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    const ctx = c.getContext("2d")!;
    ctx.lineCap = "round";
    ctx.lineWidth = 46;
    ctx.beginPath();
    const a = last.current ?? p;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    if (++moves.current % 8 === 0 && cleared() > 0.5) finish();
  }

  return (
    <div className={`scratch${frost ? " frost" : ""}${gone ? " gone" : ""}`}>
      <canvas
        ref={ref}
        role="img"
        aria-label={frost ? "くもった窓。指でふくと中身が見えます" : "銀の膜。指でこすると中身が見えます"}
        onPointerDown={(e) => { down.current = true; last.current = null; e.currentTarget.setPointerCapture(e.pointerId); scratch(e); }}
        onPointerMove={scratch}
        onPointerUp={() => { down.current = false; last.current = null; }}
        onPointerCancel={() => { down.current = false; last.current = null; }}
      />
      <button className="btn sm scratch-all" onClick={finish}>{frost ? "まとめてふく" : "まとめてはがす"}</button>
    </div>
  );
}

const HOLD_MS = 1300;

/** 長押しでリボンがほどける箱。ほどけたら onDone */
export function RibbonGate({ date, onDone, onCancel }: { date: string; onDone: () => void; onCancel: () => void }) {
  const [p, setP] = useState(0);
  const [undone, setUndone] = useState(false);
  const raf = useRef(0);
  const start = useRef(0);
  const [, m, d] = date.split("-").map(Number);

  const stop = () => {
    cancelAnimationFrame(raf.current);
    if (!undone) setP(0);
  };
  const begin = () => {
    if (undone) return;
    cancelAnimationFrame(raf.current);
    start.current = performance.now();
    const tick = (t: number) => {
      const v = Math.min(1, (t - start.current) / HOLD_MS);
      setP(v);
      if (v >= 1) { setUndone(true); setTimeout(onDone, 650); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCancel]);

  return (
    <div className="gover" role="dialog" aria-modal="true" aria-label="リボンをほどく" onClick={onCancel}>
      <div className="gpop" onClick={(e) => e.stopPropagation()}>
        <span className="gdate">{m}月{d}日のサプライズ</span>
        <button
          className={`ribbon-box${undone ? " undone" : ""}`}
          style={{ "--p": p } as React.CSSProperties}
          aria-label="押したままにするとリボンがほどけます"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); begin(); }}
          onPointerUp={stop}
          onPointerCancel={stop}
          onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); begin(); } }}
          onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") stop(); }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span className="rb-lid" />
          <span className="rb-v" />
          <span className="rb-h" />
          <svg className="rb-bow" viewBox="0 0 110 60" aria-hidden>
            <path d="M55 30 C30 0,0 5,8 30 C0 55,30 60,55 30Z" />
            <path d="M55 30 C80 0,110 5,102 30 C110 55,80 60,55 30Z" />
            <circle cx="55" cy="30" r="9" />
          </svg>
          <span className="rb-ring" />
        </button>
        <p className="status">{undone ? "ほどけた！" : "箱を押したままにしてね"}</p>
        <button className="btn ghost sm" onClick={onCancel}>あとで</button>
      </div>
    </div>
  );
}

/** 合言葉を入れて開ける扉。3回まちがえるとヒントが出る */
/** トナカイにひかれたサンタのそり（線と面だけの絵）。右から左へ走り抜ける */
function SantaSleigh() {
  const deer = (x: number) => (
    <g transform={`translate(${x} 0)`} key={x}>
      <path d="M8 34 q10 -10 26 -6 q6 2 10 -4 l6 -8 q2 -3 5 -1 l-4 9 q-2 4 -6 6 q4 10 -4 14 l3 14 h-4 l-4 -12 h-14 l-6 12 h-4 l4 -14 q-8 -2 -8 -10z" fill="#7a4a2a" />
      <path d="M52 16 l-3 -9 m3 9 l5 -8 m-8 1 l-4 -4 m10 3 l4 -5" stroke="#5a3a1e" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="54" cy="20" r="2.2" fill="#e2484a" />
    </g>
  );
  return (
    <svg className="sleigh" viewBox="0 0 330 90" aria-hidden>
      <path d="M118 46 C 170 40, 196 52, 214 52" stroke="#e8c46a" strokeWidth="1.6" fill="none" />
      <path d="M52 44 C 80 40, 100 46, 118 46" stroke="#e8c46a" strokeWidth="1.6" fill="none" />
      {deer(0)}{deer(62)}{deer(124)}
      <g transform="translate(210 0)">
        <path d="M6 50 h86 q10 0 12 -12 l3 -16 h-14 l-3 12 h-60 q-14 0 -22 10z" fill="#c3313a" />
        <path d="M2 64 h92 q12 0 16 -10" stroke="#e8c46a" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M24 50 l-4 14 m50 -14 l-4 14" stroke="#e8c46a" strokeWidth="2.4" />
        <rect x="58" y="20" width="22" height="16" rx="2" fill="#1f5a3f" /><path d="M69 20 v16 M58 28 h22" stroke="#e8c46a" strokeWidth="2" />
        <circle cx="44" cy="20" r="9" fill="#f3c9a8" />
        <path d="M34 18 q10 -16 22 -2 l6 -6" stroke="#fff" strokeWidth="2.5" fill="#c3313a" />
        <path d="M36 24 q8 12 16 0" fill="#fff" />
        <path d="M32 34 h26 v-6 q-13 -6 -26 0z" fill="#c3313a" />
      </g>
    </svg>
  );
}

export function QuizGate({ date, q, hint, check, onCancel, santa = false }: {
  date: string; q: string; hint: string; santa?: boolean;
  check: (answer: string) => Promise<"ok" | "wrong" | "error">;
  onCancel: () => void;
}) {
  const [a, setA] = useState("");
  const [miss, setMiss] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [sleigh, setSleigh] = useState(santa); // サンタのそりが走り抜けてから看板を出す
  useEffect(() => {
    if (!sleigh) return;
    const t = setTimeout(() => setSleigh(false), matchMedia("(prefers-reduced-motion: reduce)").matches ? 300 : 3600);
    return () => clearTimeout(t);
  }, [sleigh]);
  const [, m, d] = date.split("-").map(Number);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!a.trim() || busy) return;
    setBusy(true);
    const r = await check(a);
    setBusy(false);
    if (r === "wrong") {
      setMiss((n) => n + 1);
      setMsg("ちがうみたい。もう一度考えてみて");
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } else if (r === "error") setMsg("開けられませんでした。通信状態を確認してください");
  }

  return (
    <div className="gover" role="dialog" aria-modal="true" aria-label={santa ? "サンタからのメッセージ" : "合言葉"} onClick={santa ? undefined : onCancel}>
      {santa && sleigh ? (
        <div className="sleigh-sky" onClick={(e) => e.stopPropagation()}><SantaSleigh /></div>
      ) : santa ? (
        <form className="gpop quiz-gate santa-gate" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
          <div className="santa-sign" aria-hidden><span>サンタからのメッセージ</span></div>
          <h2>{q || "認証番号は下に降りたらわかるよ"}</h2>
          <input className={`field${shake ? " shake" : ""}`} autoFocus value={a} onChange={(e) => setA(e.target.value)} placeholder="認証番号" aria-label="認証番号" autoComplete="off" inputMode="numeric" />
          {msg && <span className="status" role="status">{msg}</span>}
          {miss >= 3 && hint && <p className="quiz-hint">ヒント：{hint}</p>}
          <button className="btn primary" disabled={busy}>あける</button>
          <button type="button" className="btn ghost sm" onClick={onCancel}>あとで</button>
        </form>
      ) : (
      <form className="gpop quiz-gate" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <span className="gdate">{m}月{d}日のサプライズ</span>
        <span className="quiz-lock" aria-hidden />
        <h2>{q || "合言葉は？"}</h2>
        <input className={`field${shake ? " shake" : ""}`} autoFocus value={a} onChange={(e) => setA(e.target.value)} placeholder="答えを入れてね" aria-label="答え" autoComplete="off" />
        {msg && <span className="status" role="status">{msg}</span>}
        {miss >= 3 && hint && <p className="quiz-hint">ヒント：{hint}</p>}
        <button className="btn primary" disabled={busy}>あける</button>
        <button type="button" className="btn ghost sm" onClick={onCancel}>あとで</button>
      </form>
      )}
    </div>
  );
}

/** 開けるほど見えてくる写真と、ひみつの扉までの残り */
export function PuzzleBoard({ p, opened, total, secret, onSecret }: {
  p?: RecipientPuzzle; opened: number; total: number;
  secret?: { opened: boolean; ready: boolean };
  onSecret: () => void;
}) {
  const left = Math.max(0, total - opened);
  const done = !!p && p.pieces.length >= p.total;
  const shown = new Map((p?.pieces ?? []).map((x) => [x.i, x.img]));
  return (
    <section className="pz-wrap">
      {p && (
        <div className={`pz${done ? " done" : ""}`} style={{ aspectRatio: `${p.w} / ${p.h}`, gridTemplateColumns: `repeat(${p.cols}, 1fr)`, gridTemplateRows: `repeat(${p.rows}, 1fr)` }}
          role="img" aria-label={done ? "完成した写真" : `写真のピース ${p.pieces.length} / ${p.total}`}>
          {Array.from({ length: p.cols * p.rows }, (_, i) => {
            const img = shown.get(i);
            // eslint-disable-next-line @next/next/no-img-element
            return img ? <img key={i} src={img} alt="" /> : <span key={i} className="pz-hole" />;
          })}
        </div>
      )}
      {total > 0 && (
        <>
          <div className="pz-bar" aria-hidden><b style={{ width: `${(opened / total) * 100}%` }} /></div>
          <p className="pz-note">
            {left > 0
              ? <><b>{opened}</b> / {total}　{secret ? `あと ${left} つ開けると、ひみつの扉が開きます` : `あと ${left} つで写真が完成します`}</>
              : secret ? (secret.opened ? "ひみつの扉も開けました" : "全部開けたね。ひみつの扉が現れました") : "写真が完成しました"}
          </p>
        </>
      )}
      {secret && (secret.ready || secret.opened) && (
        <button className={`secret-door${secret.opened ? " was" : ""}`} onClick={onSecret}>
          <span className="sd-door" aria-hidden />
          <span>{secret.opened ? "ひみつの扉をもう一度見る" : "ひみつの扉をあける"}</span>
        </button>
      )}
    </section>
  );
}
