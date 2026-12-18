"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DoorMonth, Reveal, useToast, type ShownGift } from "./doors";
import { TicketArt } from "./TicketArt";
import { TICKET_STYLES, ticketStyle } from "@/lib/ticketStyles";
import { BRANDS, COLORS, GIFT_EMOJIS, brandOf, fitImage, newCard, newTicket, safeUrl, todayIn } from "@/lib/gifts";
import { checkLock, makeLock } from "@/lib/lock";
import { decemberPlan } from "@/lib/plan";
import { createClient } from "@/lib/supabase/client";
import type { Calendar, Gift, GiftCard } from "@/lib/types";

const SAVE_DELAY = 600;

/** 贈る人の準備画面。パスワードを外すと、日付ごとにギフトを入れられる */
export default function Setup({ calendar, initialGifts }: { calendar: Calendar; initialGifts: Gift[] }) {
  const [cal, setCal] = useState(calendar);
  const [unlocked, setUnlocked] = useState(false);
  const [toastEl, toast] = useToast();
  return (
    <>
      {unlocked ? (
        <Workspace cal={cal} setCal={setCal} initialGifts={initialGifts} toast={toast} />
      ) : (
        <LockGate cal={cal} setCal={setCal} onUnlock={() => setUnlocked(true)} toast={toast} />
      )}
      {toastEl}
    </>
  );
}

function Workspace({ cal, setCal, initialGifts, toast }: { cal: Calendar; setCal: (c: Calendar) => void; initialGifts: Gift[]; toast: (m: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const today = todayIn(cal.timezone);
  const [gifts, setGifts] = useState(initialGifts);
  const [selected, setSelected] = useState(today);
  const [preview, setPreview] = useState<ShownGift | null>(null);
  const [saving, setSaving] = useState(0);
  const latest = useRef(gifts);
  latest.current = gifts;
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const byDate = new Map(gifts.map((g) => [g.date, g]));

  const flush = useCallback(async (id: string) => {
    timers.current.delete(id);
    const g = latest.current.find((x) => x.id === id);
    if (!g) return;
    setSaving((n) => n + 1);
    const { error } = await supabase.from("gifts").update({ emoji: g.emoji, title: g.title, message: g.message, cards: g.cards }).eq("id", id);
    setSaving((n) => n - 1);
    if (error) {
      toast(error.message.includes("開けた") ? "このギフトはもう開けられたので、変更できません" : "保存できませんでした。通信状態を確認してください");
      if (error.message.includes("開けた")) router.refresh();
    }
  }, [supabase, toast, router]);

  useEffect(() => {
    const onHide = () => { for (const [id, t] of timers.current) { clearTimeout(t); flush(id); } };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [flush]);

  const edit = (id: string, fn: (g: Gift) => Gift) => {
    setGifts((list) => list.map((g) => (g.id === id && !g.opened_at ? fn(g) : g)));
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.set(id, setTimeout(() => flush(id), SAVE_DELAY));
  };

  async function create(date: string) {
    const { data, error } = await supabase.from("gifts").insert({ calendar_id: cal.id, date }).select().single();
    if (error || !data) return toast("ギフトを入れられませんでした");
    setGifts((l) => [...l, data as Gift]);
  }

  async function remove(g: Gift) {
    const { error } = await supabase.from("gifts").delete().eq("id", g.id);
    if (error) return toast(error.message.includes("開けた") ? "外せませんでした" : "外せませんでした");
    setGifts((l) => l.filter((x) => x.id !== g.id));
  }

  async function setActive(ids: string[], active: boolean) {
    if (!ids.length) return;
    const { error } = await supabase.from("gifts").update({ active }).in("id", ids).is("opened_at", null);
    if (error) return toast("切り替えられませんでした");
    setGifts((l) => l.map((g) => (ids.includes(g.id) && !g.opened_at ? { ...g, active } : g)));
  }

  const pastOn = gifts.filter((g) => g.date < today && !g.opened_at && g.active);
  const pastOff = gifts.filter((g) => g.date < today && !g.opened_at && !g.active);

  async function addPlan() {
    const plan = decemberPlan(+today.slice(0, 4), today, new Set(gifts.map((g) => g.date)));
    if (!plan.length) return;
    const { data, error } = await supabase.from("gifts").insert(plan.map((p) => ({ ...p, calendar_id: cal.id }))).select();
    if (error || !data) return toast("下書きを入れられませんでした");
    setGifts((l) => [...l, ...(data as Gift[])]);
    setSelected(plan[0].date);
    toast(`${plan.length}日分の下書きを入れました`);
  }

  async function saveMeta(patch: Partial<Calendar>) {
    setCal({ ...cal, ...patch });
    const { error } = await supabase.from("calendars").update(patch).eq("id", cal.id);
    if (error) toast("保存できませんでした");
  }

  const shareUrl = typeof window !== "undefined" ? `${location.origin}/c/${cal.share_token}` : "";
  const planCount = decemberPlan(+today.slice(0, 4), today, new Set(gifts.map((g) => g.date))).length;

  return (
    <article className="sheet gcal" style={{ "--c": cal.color } as React.CSSProperties}>
      <div className="ghead">
        <span className="mini-door big" aria-hidden><i /></span>
        <div className="gtitle">
          <span className="label">ギフトの準備 {saving > 0 ? "・保存中…" : "・自動保存"}</span>
          <input className="namein" value={cal.title} placeholder="カレンダーの名前" aria-label="カレンダーの名前"
            onChange={(e) => setCal({ ...cal, title: e.target.value })} onBlur={(e) => saveMeta({ title: e.target.value })} />
        </div>
      </div>

      <section className="gsec">
        <div className="row">
          <label className="row" style={{ gap: 6 }}>
            <span className="label">贈る相手</span>
            <input className="field" value={cal.recipient_name} placeholder="名前" style={{ width: "9em" }}
              onChange={(e) => setCal({ ...cal, recipient_name: e.target.value })} onBlur={(e) => saveMeta({ recipient_name: e.target.value })} />
          </label>
          <div className="swatches left">
            {COLORS.map((c) => <button key={c} className="sw" style={{ "--s": c } as React.CSSProperties} aria-label={`色 ${c}`} aria-pressed={cal.color === c} onClick={() => saveMeta({ color: c })} />)}
          </div>
        </div>
        <div className="share">
          <span className="label">受け取る人に送るリンク</span>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input className="field mono" readOnly value={shareUrl} aria-label="共有リンク" onFocus={(e) => e.target.select()} style={{ flex: 1 }} />
            <button className="btn sm primary" onClick={async () => { try { await navigator.clipboard.writeText(shareUrl); toast("リンクをコピーしました"); } catch { toast("コピーできませんでした"); } }}>コピー</button>
          </div>
          <span className="status">このリンクを開くと、ログインなしでドアを開けられます。自分で開くとドアが開封済みになるので、中身の確認は下の「プレビュー」を使ってください。</span>
        </div>
      </section>

      <p className="gnote">日付をタップして、その日のドアの向こうに入れるギフトを書きます。ドアはその日になったら開けられます。一度開けたドアのギフトは変更できません。</p>

      {planCount > 0 && <PlanButton count={planCount} onAdd={addPlan} />}

      {(pastOn.length > 0 || pastOff.length > 0) && (
        <div className="row bulk-active">
          {pastOn.length > 0 && <button className="btn sm" onClick={async () => { await setActive(pastOn.map((g) => g.id), false); toast(`今日より前の${pastOn.length}日をオフにしました`); }}>🌙 今日より前の{pastOn.length}日をまとめてオフ</button>}
          {pastOff.length > 0 && <button className="btn sm" onClick={async () => { await setActive(pastOff.map((g) => g.id), true); toast(`今日より前の${pastOff.length}日をオンに戻しました`); }}>☀️ 今日より前のオフを{pastOff.length}日ぶんオンに戻す</button>}
        </div>
      )}

      <DoorMonth
        today={today}
        setup
        selected={selected}
        info={(d) => { const g = byDate.get(d); return { has: !!g, opened: !!g?.opened_at, locked: false, emoji: g?.emoji, off: !!g && !g.active && !g.opened_at }; }}
        onTap={setSelected}
      />

      <Editor key={selected} date={selected} gift={byDate.get(selected)} create={create} remove={remove} edit={edit} setActive={setActive} toast={toast} onPreview={setPreview} />

      <ChangePassword cal={cal} saveMeta={saveMeta} toast={toast} />

      {gifts.length > 0 && (
        <section className="gsec">
          <h3 className="gsub">入れたギフト（{gifts.length}）</h3>
          <ul className="glist">
            {[...gifts].sort((a, b) => a.date.localeCompare(b.date)).map((g) => (
              <li key={g.id}>
                <button onClick={() => { setSelected(g.date); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  <span className="ge">{g.emoji}</span>
                  <span className="gd">{g.date.replaceAll("-", ".")}</span>
                  <b>{g.title || "（タイトルなし）"}</b>
                  {g.cards.length > 0 && <small>🎟️×{g.cards.length}</small>}
                  {g.opened_at && <small className="opened-tag">開封済み</small>}
                  {!g.opened_at && !g.active && <small className="opened-tag">オフ</small>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {preview && <Reveal g={preview} preview onClose={() => setPreview(null)} toast={toast} />}
    </article>
  );
}

function OpenedGift({ head, gift, remove }: { head: string; gift: Gift; remove: (g: Gift) => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="gsec geditor">
      <h3 className="gsub">{head} <span className="opened-tag">開封済み</span></h3>
      <p className="status">{new Date(gift.opened_at!).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" })} に開けられたので、中身はもう書き換えられません。扉ごと消すことはできます。</p>
      <div className="glock">
        <span className="ge">{gift.emoji}</span>
        <div><b>{gift.title || "（タイトルなし）"}</b>{gift.message && <p>{gift.message}</p>}{gift.cards.length > 0 && <small>ギフトカード・チケット {gift.cards.map((c) => (c.ticket ? `🎟️${c.brand || "チケット"}` : c.brand)).join("、")}</small>}</div>
      </div>
      {confirm ? (
        <div className="row">
          <span className="status">消すと、受け取る人のカレンダーからもこの扉がなくなります。元には戻せません。</span>
          <button className="btn sm danger" onClick={() => remove(gift)}>消す</button>
          <button className="btn sm" onClick={() => setConfirm(false)}>やめる</button>
        </div>
      ) : (
        <button className="btn sm danger" onClick={() => setConfirm(true)}>この扉を消す</button>
      )}
    </section>
  );
}

function PlanButton({ count, onAdd }: { count: number; onAdd: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="gplan">
      {confirm ? (
        <>
          <span>12月のまだ空いている {count} 日に、おすすめプランの下書きを入れます。すでに入れたギフトはそのままです。</span>
          <div className="row">
            <button className="btn sm primary" onClick={() => { setConfirm(false); onAdd(); }}>入れる</button>
            <button className="btn sm ghost" onClick={() => setConfirm(false)}>やめる</button>
          </div>
        </>
      ) : (
        <button className="btn sm" onClick={() => setConfirm(true)}>✨ 12月のおすすめプランを下書きで入れる</button>
      )}
    </div>
  );
}

function Editor({ date, gift, create, remove, edit, setActive, toast, onPreview }: {
  date: string; gift: Gift | undefined;
  create: (date: string) => void; remove: (g: Gift) => void;
  setActive: (ids: string[], active: boolean) => void;
  edit: (id: string, fn: (g: Gift) => Gift) => void;
  toast: (m: string) => void; onPreview: (g: ShownGift) => void;
}) {
  const [, m, d] = date.split("-").map(Number);
  const head = `${m}月${d}日のドア`;

  if (!gift) {
    return (
      <section className="gsec geditor">
        <h3 className="gsub">{head}</h3>
        <p className="status">この日のドアはまだ空っぽです。</p>
        <button className="btn primary" onClick={() => create(date)}>＋ この日にギフトを入れる</button>
      </section>
    );
  }

  if (gift.opened_at) {
    return <OpenedGift head={head} gift={gift} remove={remove} />;
  }
  const set = (fn: (g: Gift) => Gift) => edit(gift.id, fn);
  const setCard = (id: string, patch: Partial<GiftCard>) => set((g) => ({ ...g, cards: g.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  async function onImage(id: string, file: File) {
    try { setCard(id, { image: await fitImage(file) }); } catch { toast("この画像は読み込めませんでした。JPEG か PNG を選んでください"); }
  }

  return (
    <section className="gsec geditor">
      <h3 className="gsub">{head}<button className="btn sm danger" onClick={() => remove(gift)}>ギフトを外す</button></h3>
      <label className="active-toggle">
        <input type="checkbox" checked={gift.active} onChange={(e) => setActive([gift.id], e.target.checked)} />
        <span><b>{gift.active ? "オン" : "オフ"}</b>　{gift.active ? "受け取る人のカレンダーに出ます" : "受け取る人のカレンダーには出ません（中身は残っています）"}</span>
      </label>
      <div>
        <span className="label">ドアの中身</span>
        <div className="glyphs left" style={{ marginTop: 4 }}>
          {GIFT_EMOJIS.map((e) => <button key={e} aria-pressed={gift.emoji === e} onClick={() => set((g) => ({ ...g, emoji: e }))}>{e}</button>)}
        </div>
      </div>
      <input className="field" placeholder="タイトル（例：今日のおやつはこれで）" aria-label="タイトル" value={gift.title} onChange={(e) => set((g) => ({ ...g, title: e.target.value }))} />
      <textarea className="field" placeholder="メッセージ" aria-label="メッセージ" value={gift.message} onChange={(e) => set((g) => ({ ...g, message: e.target.value }))} />

      <div className="gcards-ed">
        <span className="label">ギフトカード・チケット</span>
        {gift.cards.map((c) => c.ticket ? (
          <div key={c.id} className="custom ticket-ed">
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <span className="ticket-tag">🎟️ QRチケット</span>
              <input className="field" style={{ flex: 1 }} placeholder="チケットの名前（例：肩もみ券）" aria-label="チケットの名前" value={c.brand} onChange={(e) => setCard(c.id, { brand: e.target.value })} />
              <button className="xbtn" aria-label="チケットを外す" onClick={() => set((g) => ({ ...g, cards: g.cards.filter((y) => y.id !== c.id) }))}>×</button>
            </div>
            <span className="label">デザイン</span>
            <div className="tstyles" role="group" aria-label="チケットのデザイン">
              {TICKET_STYLES.map((s) => (
                <button key={s.id} type="button" aria-pressed={ticketStyle(c.style, date) === s.id} onClick={() => setCard(c.id, { style: s.id })}>
                  <TicketArt name={c.brand} date={date} style={s.id} />
                  {s.name}
                </button>
              ))}
            </div>
            <span className="status">開けると受け取る人の「わたしのチケット」に入ります。会ったときにその QR をスマホのカメラで読んで「使用済み」にすると、相手の一覧から消えます。</span>
          </div>
        ) : (
          <div key={c.id} className="custom" style={{ "--b": brandOf(c.brand).color } as React.CSSProperties}>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <select className="field" aria-label="種類" style={{ flex: 1 }} value={BRANDS.some((b) => b.name === c.brand) ? c.brand : "__other"}
                onChange={(e) => setCard(c.id, { brand: e.target.value === "__other" ? "" : e.target.value })}>
                {BRANDS.map((b) => <option key={b.name} value={b.name}>{b.icon} {b.name}</option>)}
                <option value="__other">🎟️ その他・手作りチケット</option>
              </select>
              <button className="xbtn" aria-label="ギフトカードを外す" onClick={() => set((g) => ({ ...g, cards: g.cards.filter((y) => y.id !== c.id) }))}>×</button>
            </div>
            {!BRANDS.some((b) => b.name === c.brand) && (
              <input className="field" placeholder="名前（例：特製お寿司ご招待券）" aria-label="カードの名前" value={c.brand} onChange={(e) => setCard(c.id, { brand: e.target.value })} />
            )}
            <div className="gfields">
              <input className="field" placeholder="金額（例：5000 Ft）" aria-label="金額" value={c.amount} onChange={(e) => setCard(c.id, { amount: e.target.value })} />
              <input className="field mono" placeholder="ギフトコード" aria-label="ギフトコード" autoComplete="off" spellCheck={false} value={c.code} onChange={(e) => setCard(c.id, { code: e.target.value })} />
              <input className="field mono" placeholder="PIN（あれば）" aria-label="PIN" autoComplete="off" spellCheck={false} value={c.pin} onChange={(e) => setCard(c.id, { pin: e.target.value })} />
              <input className="field" type="url" inputMode="url" placeholder="受け取りリンク https://…" aria-label="受け取りリンク" value={c.url} onChange={(e) => setCard(c.id, { url: e.target.value })} />
            </div>
            {c.url && !safeUrl(c.url) && <span className="status err">https:// から始まるリンクを入れてください</span>}
            <div className="row">
              <label className="btn sm" style={{ cursor: "pointer" }}>
                {c.image ? "画像を変える" : "🖼 バーコード・チケットの画像"}
                <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onImage(c.id, f); }} />
              </label>
              {c.image && <button className="btn sm ghost" onClick={() => setCard(c.id, { image: "" })}>画像を外す</button>}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.image && <img className="gimg" src={c.image} alt="" />}
          </div>
        ))}
        <div className="row">
          <button className="btn sm" onClick={() => set((g) => ({ ...g, cards: [...g.cards, newCard()] }))}>＋ ギフトカード・チケットを埋め込む</button>
          <button className="btn sm" onClick={() => set((g) => ({ ...g, cards: [...g.cards, newTicket()] }))}>＋ 🎟️ QRチケットを入れる</button>
        </div>
      </div>
      <button className="btn primary" style={{ alignSelf: "flex-start" }} onClick={() => onPreview(gift)}>👀 開けたときの見た目をプレビュー</button>
    </section>
  );
}

/* ───────── 準備画面のパスワード ───────── */

function LockGate({ cal, setCal, onUnlock, toast }: { cal: Calendar; setCal: (c: Calendar) => void; onUnlock: () => void; toast: (m: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const first = !cal.gift_lock;
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (first) {
      if (pw.length < 4) return setErr("4文字以上にしてください");
      if (pw !== pw2) return setErr("確認用のパスワードが違います");
      setBusy(true);
      const lock = await makeLock(pw);
      const { error } = await supabase.from("calendars").update({ gift_lock: lock }).eq("id", cal.id);
      setBusy(false);
      if (error) return setErr("保存できませんでした。通信状態を確認してください");
      setCal({ ...cal, gift_lock: lock });
      toast("パスワードを設定しました");
      onUnlock();
      return;
    }
    setBusy(true);
    const ok = await checkLock(cal.gift_lock!, pw);
    setBusy(false);
    if (ok) onUnlock();
    else { setErr("パスワードが違います"); setPw(""); }
  }

  return (
    <article className="sheet gcal" style={{ "--c": cal.color } as React.CSSProperties}>
      <form className="glockform" onSubmit={submit}>
        <div className="gbig" aria-hidden>🔐</div>
        <h2>{first ? "準備用のパスワードを決める" : "ギフトの準備はパスワードが必要です"}</h2>
        <p className="status">
          {first ? "ドアの中身を入れたり変えたりできるのは、このパスワードを知っている人だけになります。忘れると戻せないので、控えておいてください。" : `「${cal.title || "カレンダー"}」の準備画面です。`}
        </p>
        <input className="field" type="password" autoComplete={first ? "new-password" : "current-password"} placeholder="パスワード" aria-label="パスワード" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
        {first && <input className="field" type="password" autoComplete="new-password" placeholder="もう一度" aria-label="パスワード（確認）" value={pw2} onChange={(e) => setPw2(e.target.value)} />}
        {err && <span className="err">{err}</span>}
        <button className="btn primary" disabled={busy}>{first ? "設定して準備をはじめる" : "ロックを外す"}</button>
      </form>
    </article>
  );
}

function ChangePassword({ cal, saveMeta, toast }: { cal: Calendar; saveMeta: (p: Partial<Calendar>) => Promise<void>; toast: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const close = () => { setPw(""); setPw2(""); setOpen(false); };
  if (!open) return <div className="gpw"><button className="btn sm ghost" onClick={() => setOpen(true)}>🔐 準備用パスワードを変える</button></div>;
  return (
    <form className="gpw row" onSubmit={async (e) => {
      e.preventDefault();
      if (pw.length < 4) return toast("4文字以上にしてください");
      if (pw !== pw2) return toast("確認用のパスワードが違います");
      await saveMeta({ gift_lock: await makeLock(pw) });
      close();
      toast("パスワードを変えました");
    }}>
      <input className="field" type="password" autoComplete="new-password" placeholder="新しいパスワード" aria-label="新しいパスワード" value={pw} onChange={(e) => setPw(e.target.value)} />
      <input className="field" type="password" autoComplete="new-password" placeholder="もう一度" aria-label="新しいパスワード（確認）" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      <button className="btn sm primary">変える</button>
      <button type="button" className="btn sm ghost" onClick={close}>やめる</button>
    </form>
  );
}
