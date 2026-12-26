"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { XmasBg, XmasRibbon, isXmasWeek } from "./xmas";
import { BoxChoices, TreatBox } from "./box";
import { Confetti, Qr, Reveal, useToast, type ShownGift } from "./doors";
import { TicketArt } from "./TicketArt";
import { PuzzleBoard, QuizGate, RibbonGate } from "./effects";
import { Gate, isGate, type GateKind } from "./gates";
import { RecipientPush } from "./RecipientPush";
import { MusicButton } from "./MusicButton";
import { Falling } from "./Falling";
import { screenOf } from "@/lib/screen";
import { openHint } from "@/lib/gifts";
import { createClient } from "@/lib/supabase/client";
import type { RecipientCalendar, RecipientGift, RecipientSecret, RecipientTicket } from "@/lib/types";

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
  const [tickets, setTickets] = useState<RecipientTicket[]>([]);
  const [wallet, setWallet] = useState(false);
  const [showing, setShowing] = useState<RecipientTicket | null>(null);
  const [scratch, setScratch] = useState<boolean | "frost">(false);
  const [gate, setGate] = useState<{ kind: GateKind | "quiz"; date: string; q: string; hint: string; santa?: boolean } | null>(null);
  const [secretShown, setSecretShown] = useState<ShownGift | null>(null);
  const [picking, setPicking] = useState(false);
  const [pickBusy, setPickBusy] = useState(false);

  // 贈る側が許可しているときだけ、受け取る人が箱の見た目を変えられる
  async function pickStyle(id: string) {
    if (id === cal.box_style) { setPicking(false); return; }
    setPickBusy(true);
    const { error } = await supabase.rpc("set_box_style", { p_token: token, p_style: id });
    setPickBusy(false);
    if (error) { toast("変えられませんでした。通信状態を確認してください"); refresh(); return; }
    setCal((c) => ({ ...c, box_style: id }));
    setPicking(false);
  }

  // 扉を開けたら、写真のピースとひみつの扉の状態を読み直す（新しいピースはこのとき初めて届く）
  const refresh = useCallback(async () => {
    const { data } = await supabase.rpc("recipient_calendar", { p_token: token });
    if (data) setCal(data as RecipientCalendar);
  }, [supabase, token]);

  // 未使用のチケットだけが届く。使用済みにされたものは次に読み込んだときに消える
  const loadTickets = useCallback(async () => {
    const { data, error } = await supabase.rpc("recipient_tickets", { p_token: token });
    if (!error && Array.isArray(data)) {
      const list = data as RecipientTicket[];
      setTickets(list);
      setShowing((s) => (s && !list.some((t) => t.code === s.code) ? null : s));
    }
  }, [supabase, token]);
  useEffect(() => {
    loadTickets();
    const onFocus = () => { if (document.visibilityState === "visible") loadTickets(); };
    document.addEventListener("visibilitychange", onFocus);
    // QR を見せている間に使用済みにされたら、画面からも消えるように少しずつ確かめる
    const t = setInterval(loadTickets, 5000);
    return () => { document.removeEventListener("visibilitychange", onFocus); clearInterval(t); };
  }, [loadTickets]);

  useEffect(() => {
    try { if (!localStorage.getItem(`${NEWS_KEY}:${token}`)) setNews(true); } catch {}
  }, [token]);
  const closeNews = () => { try { localStorage.setItem(`${NEWS_KEY}:${token}`, String(Date.now())); } catch {} setNews(false); };

  const byDate = new Map(cal.gifts.map((g) => [g.date, g]));
  const today = cal.today;
  const scr = screenOf(cal.screen, isXmasWeek(today));
  const xmas = scr.xmas;
  const waiting = cal.gifts.filter((g) => !g.opened && g.ready).length;
  const next = cal.gifts.find((g) => !g.opened && !g.ready);

  async function tap(date: string) {
    const g = byDate.get(date);
    if (!g) { toast("この日のドアは空っぽです"); return; }
    if (g.opened) { setScratch(false); setShown(g); return; }
    if (!g.ready) {
      setShake(date);
      setTimeout(() => setShake(null), 500);
      toast(openHint(date, today));
      return;
    }
    if (g.reveal === "quiz" || isGate(g.reveal)) {
      setGate({ kind: g.reveal, date, q: g.quiz?.q ?? "", hint: g.quiz?.hint ?? "" });
      return;
    }
    if (g.quiz?.after) { setGate({ kind: "quiz", date, q: g.quiz.q, hint: g.quiz.hint, santa: true }); return; }
    await open(date, undefined, g.reveal === "frost" ? "frost" : g.reveal === "scratch");
  }

  async function open(date: string, answer?: string, withScratch: boolean | "frost" = false): Promise<"ok" | "wrong" | "error"> {
    setOpening(date);
    const started = Date.now();
    const { data, error } = await supabase.rpc("open_gift", answer === undefined ? { p_token: token, p_date: date } : { p_token: token, p_date: date, p_answer: answer });
    if (error || !data) {
      setOpening(null);
      if (error?.message?.includes("ちがい")) return "wrong";
      toast(error?.message?.includes("まだ") ? openHint(date, today) : "開けられませんでした。通信状態を確認してください");
      return "error";
    }
    setGate(null);
    const opened = data as RecipientGift & { opened: true };
    setTimeout(() => {
      setCal((c) => ({ ...c, gifts: c.gifts.map((x) => (x.date === date ? opened : x)) }));
      setOpening(null);
      setScratch(withScratch);
      setShown(opened);
      if (opened.cards.some((c) => c.ticket)) loadTickets();
      refresh();
    }, Math.max(0, OPEN_MS - (Date.now() - started)));
    return "ok";
  }

  // 演出（ゲーム）をクリアしたあと。認証番号つきの扉なら、中身の前に「サンタからのメッセージ」を出す
  async function afterGate() {
    if (!gate) return;
    const g = byDate.get(gate.date);
    if (g && !g.opened && g.quiz?.after && gate.kind !== "quiz") { setGate({ kind: "quiz", date: gate.date, q: g.quiz.q, hint: g.quiz.hint, santa: true }); return; }
    if ((await open(gate.date)) !== "ok") setGate(null);
  }

  async function openSecret() {
    const s = cal.secret;
    if (!s) return;
    if (s.opened) { setSecretShown({ date: s.date ?? today, emoji: s.emoji, title: s.title, message: s.message, cards: s.cards, photos: s.photos, effect: "sparkle" }); return; }
    const { data, error } = await supabase.rpc("open_secret", { p_token: token });
    if (error || !data) { toast(error?.message?.includes("まだ") ? "全部の扉を開けると開きます" : "開けられませんでした。通信状態を確認してください"); return; }
    const o = data as RecipientSecret & { opened: true };
    setCal((c) => ({ ...c, secret: o }));
    setSecretShown({ date: o.date ?? today, emoji: o.emoji, title: o.title, message: o.message, cards: o.cards, photos: o.photos, effect: "sparkle" });
    if (o.cards.some((c) => c.ticket)) loadTickets();
  }

  return (
    <main className={`wrap${xmas ? " xmas" : ""}`}>
      {xmas && <XmasBg />}
      <Falling kind={scr.fall} />
      <MusicButton token={token} music={cal.music} color={cal.color} />
      <article className="sheet gcal" style={{ "--c": cal.color } as React.CSSProperties}>
        {xmas ? (
          <div className="ghead xmas-head">
            <span className="xmas-kicker">Merry</span>
            <span className="xmas-word">Christmas</span>
            <h2>{cal.title || (cal.recipient_name ? `${cal.recipient_name}へのドア` : "あなたへのドア")}</h2>
            <XmasRibbon />
          </div>
        ) : (
          <div className="ghead">
            <span className="mini-door big" aria-hidden><i /></span>
            <div className="gtitle">
              <span className="label">サプライズカレンダー</span>
              <h2>{cal.title || (cal.recipient_name ? `${cal.recipient_name}へのドア` : "あなたへのドア")}</h2>
            </div>
          </div>
        )}
        {scr.note && <p className="screen-note">{scr.note}</p>}
        <p className="gnote">
          {waiting > 0 ? <>開けられるドアが <b>{waiting}</b> つあります 🎀</> : next ? <>次のドアが開くまで、もう少し待っててね</> : cal.gifts.length ? "用意されたギフトはすべて開けました" : "まだギフトが入っていません"}
        </p>
        {tickets.length > 0 && (
          <button className="btn wallet-btn" onClick={() => setWallet(true)}>🎟️ わたしのチケット <b>{tickets.length}</b></button>
        )}
        <TreatBox
          today={today}
          style={cal.box_style}
          info={(d) => { const g = byDate.get(d); return { has: !!g, opened: !!g?.opened, locked: !!g && !g.opened && !g.ready, emoji: g?.opened ? g.emoji : undefined }; }}
          onTap={tap}
          opening={opening}
          shake={shake}
        />
        {cal.box_pick && <button className="btn sm boxpick-open" onClick={() => setPicking(true)}>箱のデザインを変える</button>}
        {(cal.puzzle || cal.secret) && (
          <PuzzleBoard p={cal.puzzle} opened={cal.doors_opened ?? 0} total={cal.doors_total ?? 0} secret={cal.secret && { opened: cal.secret.opened, ready: cal.secret.opened || cal.secret.ready }} onSecret={openSecret} />
        )}
        <RecipientPush token={token} toast={toast} />
      </article>

      {shown && <Reveal g={shown} scratch={scratch} onClose={() => { setShown(null); setScratch(false); }} toast={toast} closeLabel="ありがとう！" />}
      {secretShown && <Reveal g={secretShown} secret label="ひみつの扉" onClose={() => setSecretShown(null)} toast={toast} closeLabel="ありがとう！" />}
      {gate?.kind === "ribbon" && <RibbonGate date={gate.date} onCancel={() => setGate(null)} onDone={afterGate} />}
      {gate && gate.kind !== "ribbon" && gate.kind !== "quiz" && <Gate kind={gate.kind} date={gate.date} onCancel={() => setGate(null)} onDone={afterGate} />}
      {gate?.kind === "quiz" && <QuizGate key={gate.santa ? "santa" : "quiz"} santa={gate.santa} date={gate.date} q={gate.q} hint={gate.hint} onCancel={() => setGate(null)} check={(a) => { const g = byDate.get(gate.date); const r = g && !g.opened ? g.reveal : undefined; return open(gate.date, a, r === "frost" ? "frost" : r === "scratch"); }} />}

      {picking && (
        <div className="gover" role="dialog" aria-modal="true" aria-label="箱のデザイン" onClick={() => setPicking(false)} style={{ "--c": cal.color } as React.CSSProperties}>
          <div className="gpop boxpick-pop" onClick={(e) => e.stopPropagation()}>
            <h2>箱のデザイン</h2>
            <p className="gmsg">好きな見た目をえらんでね。あとからいつでも変えられます。</p>
            <BoxChoices cur={cal.box_style} color={cal.color} today={today} onPick={pickStyle} busy={pickBusy} />
            <button className="btn" onClick={() => setPicking(false)}>とじる</button>
          </div>
        </div>
      )}

      {wallet && (
        <div className="gover" role="dialog" aria-modal="true" aria-label="わたしのチケット" onClick={() => { setWallet(false); setShowing(null); }} style={{ "--c": cal.color } as React.CSSProperties}>
          <div className="gpop" onClick={(e) => e.stopPropagation()}>
            {showing ? (
              <>
                <TicketArt name={showing.name} date={showing.gift_date} style={showing.style} />
                <Qr text={`${location.origin}/t/${showing.code}`} />
                <p className="gmsg" style={{ textAlign: "center" }}>使うときにこの QR を見せてね。読み取って使用済みになると、一覧から消えます。</p>
                <button className="btn primary" onClick={() => setShowing(null)} autoFocus>← 一覧にもどる</button>
              </>
            ) : (
              <>
                <span className="gdate">わたしのチケット</span>
                {tickets.length ? (
                  <div className="tlist">
                    {tickets.map((t) => (
                      <button key={t.code} className="tart-btn" aria-label={`${t.name}のQRを見る`} onClick={() => setShowing(t)}>
                        <TicketArt name={t.name} date={t.gift_date} style={t.style} stub={<span className="tart-stub-t">QR ›</span>} />
                      </button>
                    ))}
                  </div>
                ) : <p className="gmsg" style={{ textAlign: "center" }}>使えるチケットはもうありません</p>}
                <button className="btn primary" onClick={() => setWallet(false)} autoFocus>閉じる</button>
              </>
            )}
          </div>
        </div>
      )}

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
