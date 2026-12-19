"use client";

import { useEffect, useRef, useState } from "react";
import type { Effect, RecipientPuzzle, Reveal } from "@/lib/types";

export const REVEALS: { id: Reveal; name: string; note: string }[] = [
  { id: "", name: "ふつう", note: "タップで開く" },
  { id: "scratch", name: "スクラッチ", note: "指でこすって削る" },
  { id: "ribbon", name: "リボン", note: "長押しでほどける" },
  { id: "quiz", name: "合言葉", note: "答えが合うと開く" },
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
export function Scratch({ onDone }: { onDone: () => void }) {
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
    const g = ctx.createLinearGradient(0, 0, r.width, r.height);
    g.addColorStop(0, "#cfcbdc"); g.addColorStop(.45, "#eeecf4"); g.addColorStop(.55, "#d9d5e5"); g.addColorStop(1, "#b9b4ca");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, r.width, r.height);
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.lineWidth = 1;
    for (let x = -r.height; x < r.width; x += 9) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + r.height, r.height); ctx.stroke(); }
    ctx.fillStyle = "rgba(60,52,90,.75)";
    ctx.font = "700 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("指でこすってね", r.width / 2, r.height / 2 - 4);
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText("ここに、今日のサプライズがかくれています", r.width / 2, r.height / 2 + 20);
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000"; // 消すときは不透明な線で（半透明だと膜が残る）
  }, []);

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
    <div className={`scratch${gone ? " gone" : ""}`}>
      <canvas
        ref={ref}
        role="img"
        aria-label="銀の膜。指でこすると中身が見えます"
        onPointerDown={(e) => { down.current = true; last.current = null; e.currentTarget.setPointerCapture(e.pointerId); scratch(e); }}
        onPointerMove={scratch}
        onPointerUp={() => { down.current = false; last.current = null; }}
        onPointerCancel={() => { down.current = false; last.current = null; }}
      />
      <button className="btn sm scratch-all" onClick={finish}>まとめてはがす</button>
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
export function QuizGate({ date, q, hint, check, onCancel }: {
  date: string; q: string; hint: string;
  check: (answer: string) => Promise<"ok" | "wrong" | "error">;
  onCancel: () => void;
}) {
  const [a, setA] = useState("");
  const [miss, setMiss] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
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
    <div className="gover" role="dialog" aria-modal="true" aria-label="合言葉" onClick={onCancel}>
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
