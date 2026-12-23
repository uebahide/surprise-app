"use client";

import { useEffect, useRef, useState } from "react";
import { MusicBox, tuneOf } from "@/lib/music";

const offKey = (token: string) => `surprise:music-off:${token}`;
const newsKey = (token: string) => `surprise:news:music:${token}`;
const FIRST_NEWS = "surprise:news:first-visit"; // 初めて開いたときの「届いたよ」のお知らせ（Recipient）

/** 音符の線画。鳴っているときは小さな波が出る */
function NoteIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18V5.5l10-2V16" />
      <circle cx="6.5" cy="18" r="2.5" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="16" r="2.5" fill="currentColor" stroke="none" />
      {!on && <path d="M3 3l18 18" />}
    </svg>
  );
}

/**
 * 受け取る人の画面の音楽。iPhone はタップしないと音を出せないので、
 * 最初にどこかをタップしたときに鳴り始める（前に止めていたら鳴らさない）。右上のボタンで止める・流す。
 */
export function MusicButton({ token, music, color }: { token: string; music?: string; color?: string }) {
  const tune = tuneOf(music);
  const box = useRef<MusicBox | null>(null);
  const [on, setOn] = useState(false);
  const [news, setNews] = useState(false);
  const [used, setUsed] = useState(true); // まだ一度もボタンを使っていなければ、ボタンをふわっと光らせる

  useEffect(() => {
    if (!tune) return;
    const mb = new MusicBox(tune);
    box.current = mb;
    let muted = false;
    let seen = true;
    try {
      muted = !!localStorage.getItem(offKey(token));
      seen = !!localStorage.getItem(newsKey(token));
    } catch {}
    setUsed(seen);
    // 「音楽が流れるようになったよ」は一度だけ。初めて開いた日の「届いたよ」と重なるときは、それを閉じてから
    let wait: ReturnType<typeof setInterval> | null = null;
    if (!seen) {
      const show = () => { let first = false; try { first = !localStorage.getItem(`${FIRST_NEWS}:${token}`); } catch {} if (!first) { setNews(true); if (wait) clearInterval(wait); return true; } return false; };
      if (!show()) wait = setInterval(show, 500);
    }
    const first = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.(".music-btn")) return; // ボタンのときはボタンにまかせる
      mb.start();
      setOn(true);
      off();
    };
    const off = () => { removeEventListener("pointerdown", first, true); removeEventListener("keydown", first, true); };
    if (!muted && seen) { addEventListener("pointerdown", first, true); addEventListener("keydown", first, true); }
    // 画面を離れたら止め、戻ったら続きから
    let was = false;
    const vis = () => {
      if (document.visibilityState === "hidden") { was = mb.playing; mb.stop(); }
      else if (was) mb.start();
    };
    document.addEventListener("visibilitychange", vis);
    return () => { if (wait) clearInterval(wait); off(); document.removeEventListener("visibilitychange", vis); mb.close(); box.current = null; };
  }, [tune, token]);

  if (!tune) return null;

  function closeNews(play: boolean) {
    try { localStorage.setItem(newsKey(token), String(Date.now())); } catch {}
    setNews(false);
    setUsed(true);
    if (play) { box.current?.start(); setOn(true); try { localStorage.removeItem(offKey(token)); } catch {} }
    else { try { localStorage.setItem(offKey(token), "1"); } catch {} }
  }

  function toggle() {
    setUsed(true);
    try { localStorage.setItem(newsKey(token), String(Date.now())); } catch {}
    const mb = box.current;
    if (!mb) return;
    if (mb.playing) {
      mb.stop();
      setOn(false);
      try { localStorage.setItem(offKey(token), "1"); } catch {}
    } else {
      mb.start();
      setOn(true);
      try { localStorage.removeItem(offKey(token)); } catch {}
    }
  }

  return (
    <>
    <button className={`music-btn${on ? " on" : ""}${used ? "" : " hint"}`} onClick={toggle} aria-pressed={on} aria-label={on ? `音楽を止める（${tune.name}）` : `音楽を流す（${tune.name}）`}>
      <NoteIcon on={on} />
    </button>
    {news && (
      <div className="gover" role="dialog" aria-modal="true" aria-label="お知らせ" style={{ "--c": color } as React.CSSProperties}>
        <div className="gpop music-news">
          <span className="gdate">NEW</span>
          <h2>音楽が流れるように<br />なったよ！</h2>
          <p className="gmsg">いまの曲は「{tune.name}」。</p>
          <div className="music-how">
            <span className="music-btn on demo" aria-hidden><NoteIcon on /></span>
            <p>画面の<b>右上の音符ボタン</b>を押すと、流れたり止まったりします。斜めの線が入っているときは止まっています。</p>
          </div>
          <button className="btn primary" autoFocus onClick={() => closeNews(true)}>音楽を流してみる</button>
          <button className="btn ghost" onClick={() => closeNews(false)}>今は静かにする</button>
        </div>
      </div>
    )}
    </>
  );
}
