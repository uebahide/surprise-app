"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** 開ける前に遊ぶ演出・ミニゲーム。どれも終わったら onDone を呼び、そこで初めて中身を取りに行く */
export const GATE_KINDS = ["ribbon", "shake", "envelope", "key", "balloon", "gacha", "memory", "catch", "slide", "timing", "whack", "maze", "numbers", "simon"] as const;
export type GateKind = (typeof GATE_KINDS)[number];
export const isGate = (k?: string): k is GateKind => !!k && (GATE_KINDS as readonly string[]).includes(k);

const GIVE_UP_MS = 90_000;

function Shell({ date, title, note, onCancel, children, game = false, onGiveUp }: {
  date: string; title: string; note: string; onCancel: () => void; children: React.ReactNode; game?: boolean; onGiveUp?: () => void;
}) {
  const [, m, d] = date.split("-").map(Number);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!game) return;
    const t = setTimeout(() => setLate(true), GIVE_UP_MS);
    return () => clearTimeout(t);
  }, [game]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCancel]);
  return (
    <div className="gover" role="dialog" aria-modal="true" aria-label={title} onClick={onCancel}>
      <div className="gpop gate" onClick={(e) => e.stopPropagation()}>
        <span className="gdate">{m}月{d}日のサプライズ</span>
        {game && <span className="game-tag">MINI GAME</span>}
        <h2 className="gate-title">{title}</h2>
        {children}
        <p className="status" role="status">{note}</p>
        {late && onGiveUp && <button className="btn sm" onClick={onGiveUp}>むずかしい？ このまま開ける</button>}
        <button className="btn ghost sm" onClick={onCancel}>あとで</button>
      </div>
    </div>
  );
}

/** 一度だけ onDone を呼ぶ（演出の終わりを待ってから） */
function useFinish(onDone: () => void, delay = 700) {
  const [done, setDone] = useState(false);
  const fired = useRef(false);
  const finish = useCallback(() => {
    if (fired.current) return;
    fired.current = true;
    setDone(true);
    setTimeout(onDone, delay);
  }, [onDone, delay]);
  return [done, finish] as const;
}

/* ───────── ふって開ける ───────── */
function ShakeGate({ date, onDone, onCancel }: GateProps) {
  const NEED = 4;
  const [n, setN] = useState(0);
  const [wob, setWob] = useState(0);
  const [done, finish] = useFinish(onDone);
  const [needAsk, setNeedAsk] = useState(false);
  const last = useRef(0);
  const prev = useRef<{ x: number; y: number; z: number } | null>(null);

  const bump = useCallback(() => {
    setWob((w) => w + 1);
    setN((c) => {
      const v = c + 1;
      if (v >= NEED) finish();
      return v;
    });
  }, [finish]);

  const listen = useCallback(() => {
    const on = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const p = prev.current;
      prev.current = { x: a.x, y: a.y, z: a.z };
      if (!p) return;
      const d = Math.abs(a.x - p.x) + Math.abs(a.y - p.y) + Math.abs(a.z - p.z);
      const now = Date.now();
      if (d > 22 && now - last.current > 350) { last.current = now; bump(); }
    };
    window.addEventListener("devicemotion", on);
    return () => window.removeEventListener("devicemotion", on);
  }, [bump]);

  const stop = useRef<(() => void) | null>(null);
  useEffect(() => {
    const DM = typeof DeviceMotionEvent !== "undefined" ? (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }) : null;
    if (DM?.requestPermission) setNeedAsk(true);
    else stop.current = listen();
    return () => stop.current?.();
  }, [listen]);

  async function ask() {
    try {
      const r = await (DeviceMotionEvent as unknown as { requestPermission: () => Promise<string> }).requestPermission();
      if (r === "granted") { stop.current = listen(); setNeedAsk(false); }
    } catch { setNeedAsk(false); }
  }

  return (
    <Shell date={date} title="スマホをふってね" onCancel={onCancel} note={done ? "開いた！" : `${Math.min(n, NEED)} / ${NEED}　ふれないときは箱をタップ`}>
      <button key={wob} className={`shake-box${wob ? " wob" : ""}${done ? " open" : ""}`} onClick={bump} aria-label="箱をゆらす">
        <span className="sb-lid" /><span className="sb-body" /><span className="sb-band" />
      </button>
      {needAsk && <button className="btn sm" onClick={ask}>ふって開けられるようにする</button>}
    </Shell>
  );
}

/* ───────── 封筒 ───────── */
function EnvelopeGate({ date, onDone, onCancel }: GateProps) {
  const [dy, setDy] = useState(0);
  const [done, finish] = useFinish(onDone, 1000);
  const start = useRef<number | null>(null);
  return (
    <Shell date={date} title="封をはがしてね" onCancel={onCancel} note={done ? "手紙が出てきた！" : "シールを上にすべらせてね"}>
      <div className={`envelope${done ? " open" : ""}`}>
        <span className="ev-letter" />
        <span className="ev-back" />
        <span className="ev-flap" />
        <button
          className="ev-seal"
          style={{ transform: `translate(-50%, ${done ? -120 : dy}px)` }}
          aria-label="封のシール。上にすべらせると開きます"
          onPointerDown={(e) => { if (done) return; start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (start.current == null) return; const v = Math.min(0, e.clientY - start.current); setDy(v); if (v < -70) { start.current = null; finish(); } }}
          onPointerUp={() => { start.current = null; if (!done) setDy(0); }}
          onPointerCancel={() => { start.current = null; if (!done) setDy(0); }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); finish(); } }}
        />
      </div>
    </Shell>
  );
}

/* ───────── 鍵 ───────── */
function KeyGate({ date, onDone, onCancel }: GateProps) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState(false);
  const [done, finish] = useFinish(onDone, 900);
  const start = useRef<{ x: number; y: number } | null>(null);
  const hole = useRef<HTMLSpanElement>(null);
  const key = useRef<HTMLButtonElement>(null);

  function release() {
    start.current = null;
    setDrag(false);
    const h = hole.current?.getBoundingClientRect();
    const k = key.current?.getBoundingClientRect();
    if (h && k) {
      const dx = (k.left + k.width / 2) - (h.left + h.width / 2);
      const dy = k.top - (h.top + h.height / 2);
      if (Math.hypot(dx, dy) < 46) {
        setPos((p) => ({ x: p.x - dx, y: p.y - dy }));
        finish();
        return;
      }
    }
    setPos({ x: 0, y: 0 });
  }

  return (
    <Shell date={date} title="鍵を鍵穴にさしてね" onCancel={onCancel} note={done ? "カチャッ！" : "鍵をドラッグして鍵穴まで"}>
      <div className={`lockbox${done ? " open" : ""}`}>
        <span className="lb-shackle" />
        <span className="lb-body"><span className="lb-hole" ref={hole} /></span>
        <button
          ref={key}
          className={`lb-key${drag ? " drag" : ""}`}
          style={{ transform: `translate(${pos.x}px, ${pos.y}px)${done ? " rotate(90deg)" : ""}` }}
          aria-label="鍵。鍵穴までドラッグします"
          onPointerDown={(e) => { if (done) return; start.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }; setDrag(true); e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (!start.current) return; setPos({ x: e.clientX - start.current.x, y: e.clientY - start.current.y }); }}
          onPointerUp={release}
          onPointerCancel={() => { start.current = null; setDrag(false); setPos({ x: 0, y: 0 }); }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); finish(); } }}
        >
          <svg viewBox="0 0 40 90" aria-hidden><circle cx="20" cy="70" r="15" /><circle cx="20" cy="70" r="6" className="lk-hole" /><rect x="17" y="6" width="6" height="52" /><rect x="23" y="10" width="8" height="5" /><rect x="23" y="20" width="6" height="5" /></svg>
        </button>
      </div>
    </Shell>
  );
}

/* ───────── 風船 ───────── */
function BalloonGate({ date, onDone, onCancel }: GateProps) {
  const NEED = 5;
  const [n, setN] = useState(0);
  const [done, finish] = useFinish(onDone, 700);
  const tap = () => { if (done) return; const v = n + 1; setN(v); if (v >= NEED) finish(); };
  return (
    <Shell date={date} title="風船を割ってね" onCancel={onCancel} note={done ? "パンッ！" : `あと ${NEED - n} 回タップ`}>
      <div className="balloon-wrap">
        <button className={`balloon${done ? " pop" : ""}`} style={{ "--s": 1 + n * 0.1 } as React.CSSProperties} onClick={tap} aria-label="風船をタップ">
          <span className="bl-body" /><span className="bl-knot" />
        </button>
        <span className="bl-string" />
        {done && <span className="bl-burst" aria-hidden>{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--a": `${i * 36}deg` } as React.CSSProperties} />)}</span>}
      </div>
    </Shell>
  );
}

/* ───────── ガチャ ───────── */
function GachaGate({ date, onDone, onCancel }: GateProps) {
  const NEED = 3;
  const [turns, setTurns] = useState(0);
  const [done, finish] = useFinish(onDone, 700);
  const out = turns >= NEED;
  return (
    <Shell date={date} title="ガチャを回してね" onCancel={onCancel} note={done ? "なにが出たかな" : out ? "カプセルをタップして開けてね" : `ハンドルをタップして回す（${turns} / ${NEED}）`}>
      <div className="gacha">
        <span className="gc-dome">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className={`gc-ball b${i}`} style={{ transform: `rotate(${turns * 40 * (i % 2 ? 1 : -1)}deg)` }} />)}</span>
        <span className="gc-body">
          <button className="gc-handle" style={{ transform: `rotate(${turns * 120}deg)` }} onClick={() => !out && setTurns((t) => t + 1)} aria-label="ハンドルを回す" disabled={out} />
          <span className="gc-slot" />
        </span>
        {out && (
          <button className={`gc-capsule${done ? " open" : ""}`} onClick={finish} aria-label="カプセルを開ける" autoFocus>
            <span className="cp-top" /><span className="cp-bottom" />
          </button>
        )}
      </div>
    </Shell>
  );
}

/* ───────── 神経衰弱 ───────── */
const ICONS = [
  <path key="h" d="M12 21 3.5 12.5A5 5 0 0 1 12 6a5 5 0 0 1 8.5 6.5Z" />,
  <path key="s" d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6Z" />,
  <path key="m" d="M15 3a9 9 0 1 0 6 15.7A8 8 0 0 1 15 3Z" />,
];
function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function MemoryGate({ date, onDone, onCancel }: GateProps) {
  const [cards] = useState(() => shuffle([0, 0, 1, 1, 2, 2]));
  const [up, setUp] = useState<number[]>([]);
  const [got, setGot] = useState<number[]>([]);
  const [done, finish] = useFinish(onDone, 800);
  const busy = up.length === 2;
  function flip(i: number) {
    if (busy || up.includes(i) || got.includes(i)) return;
    const next = [...up, i];
    setUp(next);
    if (next.length === 2) {
      const [a, b] = next;
      if (cards[a] === cards[b]) {
        const g = [...got, a, b];
        setTimeout(() => { setGot(g); setUp([]); if (g.length === cards.length) finish(); }, 350);
      } else setTimeout(() => setUp([]), 800);
    }
  }
  return (
    <Shell date={date} title="同じ絵をそろえてね" game onCancel={onCancel} onGiveUp={finish} note={done ? "クリア！" : `${got.length / 2} / 3 ペア`}>
      <div className="memory">
        {cards.map((c, i) => {
          const open = up.includes(i) || got.includes(i);
          return (
            <button key={i} className={`mm-card${open ? " up" : ""}${got.includes(i) ? " got" : ""}`} onClick={() => flip(i)} aria-label={open ? `カード ${["ハート", "星", "月"][c]}` : "伏せたカード"}>
              <span className="mm-back" /><span className={`mm-face f${c}`}><svg viewBox="0 0 24 24" aria-hidden>{ICONS[c]}</svg></span>
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

/* ───────── ハートキャッチ ───────── */
function CatchGate({ date, onDone, onCancel }: GateProps) {
  const NEED = 10;
  const [hearts, setHearts] = useState<{ id: number; x: number; dur: number }[]>([]);
  const [n, setN] = useState(0);
  const [done, finish] = useFinish(onDone, 600);
  const id = useRef(0);
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => {
      id.current += 1;
      setHearts((h) => [...h.slice(-12), { id: id.current, x: 8 + Math.random() * 76, dur: 2.2 + Math.random() * 1.2 }]);
    }, 520);
    return () => clearInterval(t);
  }, [done]);
  const catchIt = (hid: number) => {
    setHearts((h) => h.filter((x) => x.id !== hid));
    setN((c) => { const v = c + 1; if (v >= NEED) finish(); return v; });
  };
  return (
    <Shell date={date} title="ハートをつかまえて" game onCancel={onCancel} onGiveUp={finish} note={done ? "クリア！" : `${Math.min(n, NEED)} / ${NEED}`}>
      <div className="catch-field">
        {!done && hearts.map((h) => (
          <button key={h.id} className="ct-heart" style={{ left: `${h.x}%`, animationDuration: `${h.dur}s` }} aria-label="ハート"
            onPointerDown={(e) => { e.preventDefault(); catchIt(h.id); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") catchIt(h.id); }}
            onAnimationEnd={() => setHearts((l) => l.filter((x) => x.id !== h.id))}>
            <svg viewBox="0 0 24 24" aria-hidden>{ICONS[0]}</svg>
          </button>
        ))}
        <div className="ct-meter" aria-hidden><b style={{ width: `${(Math.min(n, NEED) / NEED) * 100}%` }} /></div>
      </div>
    </Shell>
  );
}

/* ───────── スライドパズル ───────── */
function scrambled() {
  let b = [0, 1, 2, 3, 4, 5, 6, 7, 8]; // 8 が空き
  let prev = -1;
  for (let k = 0; k < 60 || b.every((v, i) => v === i); k++) {
    const e = b.indexOf(8);
    const nb = [e - 3, e + 3, e % 3 ? e - 1 : -1, e % 3 < 2 ? e + 1 : -1].filter((x) => x >= 0 && x < 9 && x !== prev);
    const t = nb[Math.floor(Math.random() * nb.length)];
    b = [...b];
    [b[e], b[t]] = [b[t], b[e]];
    prev = e;
  }
  return b;
}
function SlideGate({ date, onDone, onCancel }: GateProps) {
  const [b, setB] = useState(scrambled);
  const [done, finish] = useFinish(onDone, 900);
  function move(i: number) {
    if (done) return;
    const e = b.indexOf(8);
    const adj = (Math.abs(i - e) === 3) || (Math.abs(i - e) === 1 && Math.floor(i / 3) === Math.floor(e / 3));
    if (!adj) return;
    const nb = [...b];
    [nb[e], nb[i]] = [nb[i], nb[e]];
    setB(nb);
    if (nb.every((v, k) => v === k)) finish();
  }
  return (
    <Shell date={date} title="絵を完成させてね" game onCancel={onCancel} onGiveUp={finish} note={done ? "完成！" : "空いているところのとなりをタップして動かす"}>
      <div className={`slide${done ? " solved" : ""}`}>
        {b.map((v, i) => v === 8 && !done
          ? <span key={i} className="sl-empty" />
          : <button key={i} className="sl-tile" onClick={() => move(i)} aria-label={`ピース ${v + 1}`}
              style={{ backgroundPosition: `${(v % 3) * 50}% ${Math.floor(v / 3) * 50}%` }}><small>{v + 1}</small></button>)}
      </div>
    </Shell>
  );
}

/* ───────── タイミング ───────── */
function TimingGate({ date, onDone, onCancel }: GateProps) {
  const NEED = 3;
  const [hits, setHits] = useState(0);
  const [flash, setFlash] = useState<"" | "hit" | "miss">("");
  const [done, finish] = useFinish(onDone, 700);
  const [x, setX] = useState(0);
  const t0 = useRef(performance.now());
  const raf = useRef(0);
  const zone = 12 - hits * 2; // 当たりの半分の幅（%）
  const speed = 1 + hits * 0.25;
  useEffect(() => {
    const tick = (t: number) => {
      setX(50 + 46 * Math.sin(((t - t0.current) / 1000) * speed * 2.4));
      raf.current = requestAnimationFrame(tick);
    };
    if (!done) raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [done, speed]);
  function stop() {
    if (done) return;
    const ok = Math.abs(x - 50) <= zone;
    setFlash(ok ? "hit" : "miss");
    setTimeout(() => setFlash(""), 400);
    if (ok) { const v = hits + 1; setHits(v); if (v >= NEED) finish(); }
  }
  return (
    <Shell date={date} title="真ん中でとめてね" game onCancel={onCancel} onGiveUp={finish} note={done ? "クリア！" : `${hits} / ${NEED} 成功`}>
      <div className={`timing ${flash}`}>
        <span className="tm-zone" style={{ left: `${50 - zone}%`, width: `${zone * 2}%` }} />
        <span className="tm-needle" style={{ left: `${x}%` }} />
      </div>
      <button className="btn primary tm-stop" onClick={stop} disabled={done}>とめる</button>
    </Shell>
  );
}


/* ───────── もぐらたたき ───────── */
function WhackGate({ date, onDone, onCancel }: GateProps) {
  const NEED = 8;
  const [up, setUp] = useState<number | null>(null);
  const [n, setN] = useState(0);
  const [hit, setHit] = useState<number | null>(null);
  const [done, finish] = useFinish(onDone, 600);
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => setUp((u) => { let v = Math.floor(Math.random() * 9); if (v === u) v = (v + 4) % 9; return v; }), 850);
    return () => clearInterval(t);
  }, [done]);
  function whack(i: number) {
    if (done || i !== up) return;
    setHit(i); setUp(null);
    setTimeout(() => setHit(null), 250);
    setN((c) => { const v = c + 1; if (v >= NEED) finish(); return v; });
  }
  return (
    <Shell date={date} title="出てきたらタップ" game onCancel={onCancel} onGiveUp={finish} note={done ? "クリア！" : `${Math.min(n, NEED)} / ${NEED}`}>
      <div className="whack">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} className={`wh-hole${up === i ? " up" : ""}${hit === i ? " hit" : ""}`} onPointerDown={(e) => { e.preventDefault(); whack(i); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") whack(i); }} aria-label={up === i ? "プレゼントが出ている" : "穴"}>
            <span className="wh-gift"><i /></span>
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ───────── 迷路 ───────── */
// 7×7。# が壁、S がスタート、G がゴール
const MAZE = [
  "S..#...",
  ".#.#.#.",
  ".#...#.",
  ".####..",
  "...#.#.",
  ".#.#.#.",
  ".#...#G",
];
function MazeGate({ date, onDone, onCancel }: GateProps) {
  const [p, setP] = useState({ r: 0, c: 0 });
  const [done, finish] = useFinish(onDone, 700);
  const go = useCallback((dr: number, dc: number) => {
    if (done) return;
    setP((q) => {
      const r = q.r + dr, c = q.c + dc;
      if (r < 0 || c < 0 || r > 6 || c > 6 || MAZE[r][c] === "#") return q;
      if (MAZE[r][c] === "G") finish();
      return { r, c };
    });
  }, [done, finish]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const m: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      const d = m[e.key];
      if (d) { e.preventDefault(); go(...d); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [go]);
  return (
    <Shell date={date} title="ゴールまで進んでね" game onCancel={onCancel} onGiveUp={finish} note={done ? "ゴール！" : "矢印で動かす"}>
      <div className="maze" role="img" aria-label={`迷路。いまは上から${p.r + 1}段目、左から${p.c + 1}列目`}>
        {MAZE.flatMap((row, r) => row.split("").map((ch, c) => (
          <span key={`${r}-${c}`} className={`mz ${ch === "#" ? "wall" : ""}${ch === "G" ? " goal" : ""}`}>
            {p.r === r && p.c === c && <i className="mz-me" />}
          </span>
        )))}
      </div>
      <div className="mz-pad">
        <button className="btn" onClick={() => go(-1, 0)} aria-label="上">▲</button>
        <span>
          <button className="btn" onClick={() => go(0, -1)} aria-label="左">◀</button>
          <button className="btn" onClick={() => go(1, 0)} aria-label="下">▼</button>
          <button className="btn" onClick={() => go(0, 1)} aria-label="右">▶</button>
        </span>
      </div>
    </Shell>
  );
}

/* ───────── 数字タッチ ───────── */
function NumbersGate({ date, onDone, onCancel }: GateProps) {
  const [order] = useState(() => shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]));
  const [next, setNext] = useState(1);
  const [miss, setMiss] = useState<number | null>(null);
  const [done, finish] = useFinish(onDone, 600);
  function tap(v: number) {
    if (done) return;
    if (v === next) { const nv = next + 1; setNext(nv); if (nv > 9) finish(); }
    else if (v > next) { setMiss(v); setTimeout(() => setMiss(null), 350); }
  }
  return (
    <Shell date={date} title="1から順番にタップ" game onCancel={onCancel} onGiveUp={finish} note={done ? "クリア！" : `つぎは ${next}`}>
      <div className="numbers">
        {order.map((v) => (
          <button key={v} className={`nm${v < next ? " ok" : ""}${miss === v ? " miss" : ""}`} onClick={() => tap(v)} disabled={v < next}>{v}</button>
        ))}
      </div>
    </Shell>
  );
}

/* ───────── 順番おぼえ ───────── */
function SimonGate({ date, onDone, onCancel }: GateProps) {
  const ROUNDS = 3;
  const [seq, setSeq] = useState<number[]>(() => [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)]);
  const [lit, setLit] = useState<number | null>(null);
  const [showing, setShowing] = useState(true);
  const [pos, setPos] = useState(0);
  const [round, setRound] = useState(0);
  const [msg, setMsg] = useState("");
  const [done, finish] = useFinish(onDone, 600);

  useEffect(() => {
    if (!showing) return;
    let i = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const step = () => {
      if (i >= seq.length) { setLit(null); setShowing(false); setPos(0); return; }
      setLit(seq[i]);
      timers.push(setTimeout(() => { setLit(null); i += 1; timers.push(setTimeout(step, 220)); }, 520));
    };
    timers.push(setTimeout(step, 600));
    return () => timers.forEach(clearTimeout);
  }, [showing, seq]);

  function press(k: number) {
    if (showing || done) return;
    setLit(k); setTimeout(() => setLit(null), 180);
    if (seq[pos] !== k) { setMsg("ちがったみたい。もう一度見てね"); setShowing(true); return; }
    if (pos + 1 < seq.length) { setPos(pos + 1); return; }
    const r = round + 1;
    setRound(r);
    if (r >= ROUNDS) { setMsg(""); finish(); return; }
    setMsg("");
    setSeq((s) => [...s, Math.floor(Math.random() * 4)]);
    setTimeout(() => setShowing(true), 500);
  }
  return (
    <Shell date={date} title="光った順番に押してね" game onCancel={onCancel} onGiveUp={finish}
      note={done ? "クリア！" : msg || (showing ? "よく見ててね…" : `あなたの番（${round + 1} / ${ROUNDS}）`)}>
      <div className="simon">
        {[0, 1, 2, 3].map((k) => (
          <button key={k} className={`sim-b c${k}${lit === k ? " lit" : ""}`} onClick={() => press(k)} disabled={showing || done} aria-label={["赤", "緑", "青", "黄"][k]} />
        ))}
      </div>
    </Shell>
  );
}

type GateProps = { date: string; onDone: () => void; onCancel: () => void };

export function Gate({ kind, ...p }: GateProps & { kind: Exclude<GateKind, "ribbon"> }) {
  switch (kind) {
    case "shake": return <ShakeGate {...p} />;
    case "envelope": return <EnvelopeGate {...p} />;
    case "key": return <KeyGate {...p} />;
    case "balloon": return <BalloonGate {...p} />;
    case "gacha": return <GachaGate {...p} />;
    case "memory": return <MemoryGate {...p} />;
    case "catch": return <CatchGate {...p} />;
    case "slide": return <SlideGate {...p} />;
    case "timing": return <TimingGate {...p} />;
    case "whack": return <WhackGate {...p} />;
    case "maze": return <MazeGate {...p} />;
    case "numbers": return <NumbersGate {...p} />;
    case "simon": return <SimonGate {...p} />;
  }
}
