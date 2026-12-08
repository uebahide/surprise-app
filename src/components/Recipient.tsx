"use client";

import { useEffect, useMemo, useState } from "react";
import { Confetti, DoorMonth, Reveal, useToast, type ShownGift } from "./doors";
import { openHint } from "@/lib/gifts";
import { createClient } from "@/lib/supabase/client";
import type { RecipientCalendar, RecipientGift } from "@/lib/types";

const OPEN_MS = 700;
const NEWS_KEY = "surprise:news:first-visit";

/** 受け取る人の画面（共有リンク・ログインなし）。中身は開けたときに初めてサーバーから届く */
export default function Recipient({ token, initial }: { token: string; initial: RecipientCalendar }) {
  const supabase = useMemo(() => createClient(), []);
  const [cal, setCal] = useState(initial);
  const [opening, setOpening] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [shown, setShown] = useState<ShownGift | null>(null);
  const [toastEl, toast] = useToast();
  const [news, setNews] = useState(false);

  useEffect(() => {
    try { if (!localStorage.getItem(`${NEWS_KEY}:${token}`)) setNews(true); } catch {}
  }, [token]);
  const closeNews = () => { try { localStorage.setItem(`${NEWS_KEY}:${token}`, String(Date.now())); } catch {} setNews(false); };

  const byDate = new Map(cal.gifts.map((g) => [g.date, g]));
  const today = cal.today;
  const waiting = cal.gifts.filter((g) => !g.opened && g.ready).length;
  const next = cal.gifts.find((g) => !g.opened && !g.ready);

  async function tap(date: string) {
    const g = byDate.get(date);
    if (!g) { toast("この日のドアは空っぽです"); return; }
    if (g.opened) { setShown(g); return; }
    if (!g.ready) {
      setShake(date);
      setTimeout(() => setShake(null), 500);
      toast(openHint(date, today));
      return;
    }
    setOpening(date);
    const started = Date.now();
    const { data, error } = await supabase.rpc("open_gift", { p_token: token, p_date: date });
    if (error || !data) {
      setOpening(null);
      toast(error?.message?.includes("まだ") ? openHint(date, today) : "開けられませんでした。通信状態を確認してください");
      return;
    }
    const opened = data as RecipientGift & { opened: true };
    setTimeout(() => {
      setCal((c) => ({ ...c, gifts: c.gifts.map((x) => (x.date === date ? opened : x)) }));
      setOpening(null);
      setShown(opened);
    }, Math.max(0, OPEN_MS - (Date.now() - started)));
  }

  return (
    <main className="wrap">
      <article className="sheet gcal" style={{ "--c": cal.color } as React.CSSProperties}>
        <div className="ghead">
          <span className="mini-door big" aria-hidden><i /></span>
          <div className="gtitle">
            <span className="label">サプライズカレンダー</span>
            <h2>{cal.title || (cal.recipient_name ? `${cal.recipient_name}へのドア` : "あなたへのドア")}</h2>
          </div>
        </div>
        <p className="gnote">
          {waiting > 0 ? <>開けられるドアが <b>{waiting}</b> つあります 🎀</> : next ? <>次のドアが開くまで、もう少し待っててね</> : cal.gifts.length ? "用意されたギフトはすべて開けました" : "まだギフトが入っていません"}
        </p>
        <DoorMonth
          today={today}
          info={(d) => { const g = byDate.get(d); return { has: !!g, opened: !!g?.opened, locked: !!g && !g.opened && !g.ready, emoji: g?.opened ? g.emoji : undefined }; }}
          onTap={tap}
          opening={opening}
          shake={shake}
        />
      </article>

      {shown && <Reveal g={shown} onClose={() => setShown(null)} toast={toast} closeLabel="ありがとう！" />}

      {news && (
        <div className="gover" role="dialog" aria-modal="true" aria-label="お知らせ" onClick={closeNews} style={{ "--c": cal.color } as React.CSSProperties}>
          <Confetti n={20} />
          <div className="gpop" onClick={(e) => e.stopPropagation()}>
            <span className="gdate">NEW</span>
            <div className="newsdoors" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className={`door has t${i}${i === 1 ? " opened" : ""}`}>
                  <span className="behind">{i === 1 ? "🎁" : ""}</span>
                  <span className="leaf"><span className="knob" />{i !== 1 && <span className="bow">🎀</span>}</span>
                </span>
              ))}
            </div>
            <h2>サプライズカレンダーが<br />届いたよ！</h2>
            <p className="gmsg" style={{ textAlign: "center" }}>毎日ひとつ、小さなドアを開けると、その日のサプライズギフトが出てきます。</p>
            <button className="btn primary" autoFocus onClick={closeNews}>🚪 ドアを見にいく</button>
          </div>
        </div>
      )}
      {toastEl}
    </main>
  );
}
