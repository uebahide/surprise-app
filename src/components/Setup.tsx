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
import type { Calendar, Gift, GiftCard, Quiz, Reveal as RevealKind, Secret } from "@/lib/types";
import { EFFECTS, QuizGate, REVEALS, RibbonGate } from "./effects";
import { Gate, isGate } from "./gates";
import { makePuzzle } from "@/lib/puzzle";
import { BoxChoices, TreatBox } from "./box";
import { MusicBox, TUNES, tuneOf } from "@/lib/music";
import { FALLS, NOTE_MAX, THEMES, screenOf, type Screen } from "@/lib/screen";
import { isXmasWeek } from "./xmas";
import { REMIND_DAYS, daysLabel, specialDays, type OshiLite, type SpecialDay } from "@/lib/oshiDates";

const SAVE_DELAY = 600;

/** 贈る人の準備画面。パスワードを外すと、日付ごとにギフトを入れられる */
export default function Setup({ calendar, initialGifts, oshis = [] }: { calendar: Calendar; initialGifts: Gift[]; oshis?: OshiLite[] }) {
  const [cal, setCal] = useState(calendar);
  const [unlocked, setUnlocked] = useState(false);
  const [toastEl, toast] = useToast();
  return (
    <>
      {unlocked ? (
        <Workspace cal={cal} setCal={setCal} initialGifts={initialGifts} oshis={oshis} toast={toast} />
      ) : (
        <LockGate cal={cal} setCal={setCal} onUnlock={() => setUnlocked(true)} toast={toast} />
      )}
      {toastEl}
    </>
  );
}

function Workspace({ cal, setCal, initialGifts, oshis, toast }: { cal: Calendar; setCal: React.Dispatch<React.SetStateAction<Calendar>>; initialGifts: Gift[]; oshis: OshiLite[]; toast: (m: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const today = todayIn(cal.timezone);
  const [gifts, setGifts] = useState(initialGifts);
  const [selected, setSelected] = useState(today);
  const [preview, setPreview] = useState<Gift | null>(null);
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
    const { error } = await supabase.from("gifts").update({ emoji: g.emoji, title: g.title, message: g.message, cards: g.cards, reveal: g.reveal ?? "", effect: g.effect ?? "", quiz: g.quiz ?? null }).eq("id", id);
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

  /** 写真は大きいので、文字の自動保存とは別にすぐ保存する */
  async function savePhotos(id: string, photos: string[]) {
    const before = latest.current.find((g) => g.id === id)?.photos ?? [];
    setGifts((l) => l.map((g) => (g.id === id && !g.opened_at ? { ...g, photos } : g)));
    setSaving((n) => n + 1);
    const { error } = await supabase.from("gifts").update({ photos }).eq("id", id);
    setSaving((n) => n - 1);
    if (error) {
      setGifts((l) => l.map((g) => (g.id === id ? { ...g, photos: before } : g)));
      toast(error.message.includes("開けた") ? "このギフトはもう開けられたので、変更できません" : "写真を保存できませんでした。通信状態を確認してください");
    }
  }

  async function create(date: string, init: Partial<Gift> = {}) {
    const { data, error } = await supabase.from("gifts").insert({ ...init, calendar_id: cal.id, date }).select().single();
    if (error || !data) return toast("ギフトを入れられませんでした");
    setGifts((l) => [...l, data as Gift]);
  }

  // 推しノートの誕生日・記念日（1年先まで）
  const oshi = oshis.find((o) => o.id === cal.oshi_id) ?? null;
  const special = useMemo(() => (oshi ? specialDays(oshi, today) : []), [oshi, today]);
  const specialBy = new Map<string, SpecialDay>();
  for (const sp of special) if (!specialBy.has(sp.date)) specialBy.set(sp.date, sp);
  const makeSpecial = async (sp: SpecialDay) => {
    await create(sp.date, { emoji: sp.kind === "birthday" ? "🎂" : "💐", title: sp.sub ? `${sp.label}（${sp.sub}）` : sp.label });
    setSelected(sp.date);
  };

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
    setCal((c) => ({ ...c, ...patch }));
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
          {oshis.length > 0 && (
            <label className="row" style={{ gap: 6 }}>
              <span className="label">推しノート</span>
              <select className="field" value={cal.oshi_id ?? ""} aria-label="推しノートの推しと連携" style={{ width: "auto" }}
                onChange={(e) => {
                  const o = oshis.find((x) => x.id === e.target.value);
                  saveMeta({ oshi_id: o?.id ?? null, ...(o && !cal.recipient_name ? { recipient_name: o.name } : {}) });
                }}>
                <option value="">連携しない</option>
                {oshis.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </label>
          )}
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

      {oshi && <SpecialList oshi={oshi} list={special} has={(d) => byDate.has(d)} onMake={makeSpecial} onPick={setSelected} />}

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
        info={(d) => { const g = byDate.get(d); const sp = specialBy.get(d); return { has: !!g, opened: !!g?.opened_at, locked: false, emoji: g?.emoji, off: !!g && !g.active && !g.opened_at, mark: sp && `${sp.label}${sp.sub ? `・${sp.sub}` : ""}` }; }}
        onTap={setSelected}
      />

      <Editor key={selected} date={selected} gift={byDate.get(selected)} special={specialBy.get(selected)} create={(d) => { const sp = specialBy.get(d); return sp ? makeSpecial(sp) : create(d); }} remove={remove} edit={edit} setActive={setActive} toast={toast} onPreview={setPreview} savePhotos={savePhotos} />

      <ScreenPicker cal={cal} today={today} saveMeta={saveMeta} />
      <MusicPicker cal={cal} saveMeta={saveMeta} />
      <BoxPicker cal={cal} today={today} saveMeta={saveMeta} gifts={gifts} onPick={(d) => { setSelected(d); window.scrollTo({ top: 0, behavior: "smooth" }); }} />

      <Extras cal={cal} gifts={gifts} saveMeta={saveMeta} toast={toast} />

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

      {preview && <PreviewFlow g={preview} onClose={() => setPreview(null)} toast={toast} />}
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
        <div><b>{gift.title || "（タイトルなし）"}</b>{gift.message && <p>{gift.message}</p>}{!!gift.photos?.length && <small>写真 {gift.photos.length}枚　</small>}{gift.cards.length > 0 && <small>ギフトカード・チケット {gift.cards.map((c) => (c.ticket ? `🎟️${c.brand || "チケット"}` : c.brand)).join("、")}</small>}</div>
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

/** 受け取る人の画面の飾り：降らせるもの・見た目のテーマ・上に出すひとこと */
function ScreenPicker({ cal, today, saveMeta }: { cal: Calendar; today: string; saveMeta: (p: Partial<Calendar>) => void }) {
  const scr = screenOf(cal.screen, isXmasWeek(today));
  const [note, setNote] = useState(cal.screen?.note ?? "");
  const save = (patch: Screen) => saveMeta({ screen: { ...(cal.screen ?? {}), ...patch } });
  return (
    <section className="gsec">
      <h3 className="gsub">受け取る人の画面の飾り</h3>
      <p className="status">選ぶとすぐ受け取る人の画面に反映されます。</p>
      <p className="scr-label">画面に降らせるもの</p>
      <div className="chip-row" role="radiogroup" aria-label="画面に降らせるもの">
        {FALLS.map((f) => (
          <button key={f.id} role="radio" aria-checked={scr.fall === f.id} className={`btn sm${scr.fall === f.id ? " primary" : ""}`} onClick={() => save({ fall: f.id })}>{f.name}</button>
        ))}
      </div>
      <p className="scr-label">見た目のテーマ</p>
      <div className="chip-row" role="radiogroup" aria-label="見た目のテーマ">
        {THEMES.map((t) => (
          <button key={t.id} role="radio" aria-checked={scr.theme === t.id} className={`btn sm${scr.theme === t.id ? " primary" : ""}`} onClick={() => save({ theme: t.id })}>{t.name}</button>
        ))}
      </div>
      <p className="status">{THEMES.find((t) => t.id === scr.theme)?.hint}</p>
      <label className="scr-label" htmlFor="scr-note">タイトルの下に出すひとこと（{NOTE_MAX}文字まで）</label>
      <input id="scr-note" className="scr-note" value={note} maxLength={NOTE_MAX} placeholder="例：テストおつかれさま！あと少しでクリスマス"
        onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note !== (cal.screen?.note ?? "")) save({ note }); }} />
    </section>
  );
}

/** 受け取る人の画面で流す曲。押すとここでも試し聴きできる */
function MusicPicker({ cal, saveMeta }: { cal: Calendar; saveMeta: (p: Partial<Calendar>) => void }) {
  const box = useRef<MusicBox | null>(null);
  const [trying, setTrying] = useState<string | null>(null);
  useEffect(() => () => box.current?.close(), []);
  function listen(id: string) {
    box.current?.close();
    box.current = null;
    if (trying === id) { setTrying(null); return; }
    const t = tuneOf(id);
    if (!t) return;
    box.current = new MusicBox(t);
    box.current.start();
    setTrying(id);
  }
  const cur = cal.music ?? "";
  return (
    <section className="gsec">
      <h3 className="gsub">受け取る人の画面の音楽</h3>
      <p className="status">受け取る人が画面をタップすると、オルゴールの音で流れます。右上の音符ボタンで止めたり流したりできます。</p>
      <div className="music-list" role="radiogroup" aria-label="曲">
        {[{ id: "", name: "なし" }, ...TUNES].map((t) => (
          <div key={t.id || "none"} className={`music-row${cur === t.id ? " cur" : ""}`}>
            <label>
              <input type="radio" name="music" checked={cur === t.id} onChange={() => saveMeta({ music: t.id })} />
              <span>{t.name}</span>
            </label>
            {t.id && <button className="btn sm ghost" onClick={() => listen(t.id)}>{trying === t.id ? "止める" : "試し聴き"}</button>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** 受け取る人の画面のお菓子箱の見た目。小さな見本で選ぶ */
function BoxPicker({ cal, today, saveMeta, gifts, onPick }: { cal: Calendar; today: string; saveMeta: (p: Partial<Calendar>) => void; gifts: Gift[]; onPick: (date: string) => void }) {
  // 受け取る人に見えるのは、オンの扉と開封済みの扉だけ
  const seen = new Map(gifts.filter((g) => g.active || g.opened_at).map((g) => [g.date, g]));
  return (
    <section className="gsec">
      <h3 className="gsub">受け取る人の画面の見た目</h3>
      <p className="status">開けられる日の扉が、お菓子のアドベントカレンダーの窓になります。</p>
      <BoxChoices cur={cal.box_style} color={cal.color} today={today} onPick={(id) => saveMeta({ box_style: id })} />
      <label className="active-toggle boxpick-allow">
        <input type="checkbox" checked={!!cal.box_pick} onChange={(e) => saveMeta({ box_pick: e.target.checked })} />
        <span>受け取る人が自分で見た目を選べるようにする</span>
      </label>
      <p className="status">{cal.box_pick ? "受け取る人の画面に「箱のデザインを変える」ボタンが出ます。選ばれた見た目はここにも反映されます。" : "オフのあいだは、上で選んだ見た目で固定されます。"}</p>
      <h3 className="gsub boxprev-head">受け取る人の見え方</h3>
      <p className="status">いま入っているギフトで、受け取る人の画面と同じように表示しています。オフの日は出ません。窓を押すと、その日の編集に移ります。</p>
      <div className="boxprev" style={{ "--c": cal.color } as React.CSSProperties}>
        <TreatBox
          key={cal.box_style || "mix"}
          today={today}
          style={cal.box_style}
          info={(d) => { const g = seen.get(d); return { has: !!g, opened: !!g?.opened_at, locked: !!g && !g.opened_at && d > today, emoji: g?.opened_at ? g.emoji : undefined }; }}
          onTap={onPick}
        />
      </div>
    </section>
  );
}

/** 推しノートから読んだ特別な日。近いのに扉が空なら目立たせる */
function SpecialList({ oshi, list, has, onMake, onPick }: { oshi: OshiLite; list: SpecialDay[]; has: (d: string) => boolean; onMake: (sp: SpecialDay) => void; onPick: (d: string) => void }) {
  const [all, setAll] = useState(false);
  const missing = list.filter((sp) => sp.days <= REMIND_DAYS && !has(sp.date));
  const shown = all ? list : list.slice(0, 4);
  return (
    <section className="gsec special">
      {missing.map((sp) => (
        <div key={sp.date} className="special-alert" role="status">
          <span><b>{daysLabel(sp.days)}</b>で{oshi.name}の{sp.label}{sp.sub && sp.kind === "date" ? `（${sp.sub}）` : ""}。扉がまだ空です</span>
          <button className="btn sm primary" onClick={() => onMake(sp)}>扉をつくる</button>
        </div>
      ))}
      <h3 className="gsub">{oshi.name}の特別な日 <span className="status">推しノートから</span></h3>
      {list.length === 0 ? (
        <p className="status">推しノートに誕生日や記念日が入っていません。推しノートで入れると、ここに出てきます。</p>
      ) : (
        <ul className="special-list">
          {shown.map((sp) => {
            const [, mm, dd] = sp.date.split("-").map(Number);
            const ok = has(sp.date);
            return (
              <li key={sp.date + sp.label}>
                <button className="special-day" onClick={() => onPick(sp.date)}>
                  <span className="sd-date">{sp.date.slice(0, 4)}.{mm}.{dd}</span>
                  <span className="sd-name"><b>{sp.label}</b>{sp.sub && <small> {sp.sub}</small>}</span>
                  <span className={`sd-left${sp.days <= REMIND_DAYS ? " soon" : ""}`}>{daysLabel(sp.days)}</span>
                </button>
                {ok ? <span className="sd-ok">扉あり</span> : <button className="btn sm" onClick={() => onMake(sp)}>扉をつくる</button>}
              </li>
            );
          })}
        </ul>
      )}
      {list.length > 4 && <button className="btn sm ghost" style={{ alignSelf: "flex-start" }} onClick={() => setAll(!all)}>{all ? "近いものだけ" : `1年分を見る（${list.length}）`}</button>}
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

function Editor({ date, gift, special, create, remove, edit, setActive, toast, onPreview, savePhotos }: {
  savePhotos: (id: string, photos: string[]) => void; special?: SpecialDay;
  date: string; gift: Gift | undefined;
  create: (date: string) => void; remove: (g: Gift) => void;
  setActive: (ids: string[], active: boolean) => void;
  edit: (id: string, fn: (g: Gift) => Gift) => void;
  toast: (m: string) => void; onPreview: (g: Gift) => void;
}) {
  const [, m, d] = date.split("-").map(Number);
  const head = `${m}月${d}日のドア${special ? `・${special.label}` : ""}`;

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

      <PhotosEditor photos={gift.photos ?? []} toast={toast} onChange={(p) => savePhotos(gift.id, p)} />

      <CardsEditor cards={gift.cards} date={date} toast={toast} onChange={(fn) => set((g) => ({ ...g, cards: fn(g.cards) }))} />

      <OpenStyle gift={gift} set={set} />

      <button className="btn primary" style={{ alignSelf: "flex-start" }} onClick={() => onPreview(gift)}>👀 開けたときの見た目をプレビュー</button>
    </section>
  );
}

const MAX_PHOTOS = 6;

/** 手紙の下に並べる写真（6枚まで）。並べ替え・外すもここで */
function PhotosEditor({ photos, toast, onChange }: { photos: string[]; toast: (m: string) => void; onChange: (p: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  async function add(files: File[]) {
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return toast(`写真は${MAX_PHOTOS}枚までです`);
    if (files.length > room) toast(`写真は${MAX_PHOTOS}枚までなので、${room}枚だけ入れます`);
    setBusy(true);
    const out: string[] = [];
    for (const f of files.slice(0, room)) {
      try { out.push(await fitImage(f, 1280)); } catch { toast("読み込めない画像がありました。JPEG か PNG を選んでください"); }
    }
    setBusy(false);
    if (out.length) onChange([...photos, ...out]);
  }
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= photos.length) return;
    const l = [...photos];
    [l[i], l[j]] = [l[j], l[i]];
    onChange(l);
  };
  return (
    <div className="gphotos-ed">
      <span className="label">写真（{photos.length}/{MAX_PHOTOS}）</span>
      {photos.length > 0 && (
        <div className="gphotos-list">
          {photos.map((src, i) => (
            <div key={i} className="gphoto-ed">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`写真 ${i + 1}`} />
              <div className="gphoto-ctl">
                <button className="btn sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="前へ">←</button>
                <button className="btn sm danger" onClick={() => onChange(photos.filter((_, k) => k !== i))} aria-label="この写真を外す">×</button>
                <button className="btn sm" onClick={() => move(i, 1)} disabled={i === photos.length - 1} aria-label="後ろへ">→</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {photos.length < MAX_PHOTOS && (
        <label className="btn sm" style={{ cursor: "pointer", alignSelf: "flex-start" }} aria-disabled={busy}>
          {busy ? "読み込んでいます…" : "＋ 写真を入れる（まとめて選べます）"}
          <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) add(f); }} />
        </label>
      )}
      <span className="status">メッセージの下に並びます。タップすると大きく見られます。開けるまで受け取る人のスマホには届きません。</span>
    </div>
  );
}

/** ギフトカード・QRチケットの編集（日付の扉とひみつの扉で共通） */
function CardsEditor({ cards, date, toast, onChange }: { cards: GiftCard[]; date: string; toast: (m: string) => void; onChange: (fn: (l: GiftCard[]) => GiftCard[]) => void }) {
  const setCard = (id: string, patch: Partial<GiftCard>) => onChange((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  async function onImage(id: string, file: File) {
    try { setCard(id, { image: await fitImage(file) }); } catch { toast("この画像は読み込めませんでした。JPEG か PNG を選んでください"); }
  }
  return (
    <div className="gcards-ed">
          <span className="label">ギフトカード・チケット</span>
          {cards.map((c) => c.ticket ? (
            <div key={c.id} className="custom ticket-ed">
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <span className="ticket-tag">🎟️ QRチケット</span>
                <input className="field" style={{ flex: 1 }} placeholder="チケットの名前（例：肩もみ券）" aria-label="チケットの名前" value={c.brand} onChange={(e) => setCard(c.id, { brand: e.target.value })} />
                <button className="xbtn" aria-label="チケットを外す" onClick={() => onChange((l) => l.filter((y) => y.id !== c.id))}>×</button>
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
                <button className="xbtn" aria-label="ギフトカードを外す" onClick={() => onChange((l) => l.filter((y) => y.id !== c.id))}>×</button>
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
            <button className="btn sm" onClick={() => onChange((l) => [...l, newCard()])}>＋ ギフトカード・チケットを埋め込む</button>
            <button className="btn sm" onClick={() => onChange((l) => [...l, newTicket()])}>＋ 🎟️ QRチケットを入れる</button>
          </div>
        </div>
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

/* ───────── 開け方の演出 ───────── */

function OpenStyle({ gift, set }: { gift: Gift; set: (fn: (g: Gift) => Gift) => void }) {
  const reveal = gift.reveal ?? "";
  const effect = gift.effect ?? "";
  const quiz = gift.quiz ?? { q: "", hint: "", a: [] };
  const [answers, setAnswers] = useState(quiz.a.join(" / "));
  const setQuiz = (patch: Partial<Quiz>) => set((g) => ({ ...g, quiz: { ...(g.quiz ?? { q: "", hint: "", a: [] }), ...patch } }));
  return (
    <div className="openstyle">
      <span className="label">開け方</span>
      <div className="choices" role="group" aria-label="開け方">
        {REVEALS.filter((r) => !r.game).map((r) => (
          <button key={r.id || "plain"} type="button" aria-pressed={reveal === r.id} onClick={() => set((g) => ({ ...g, reveal: r.id }))}>
            <b>{r.name}</b><small>{r.note}</small>
          </button>
        ))}
      </div>
      <span className="label">ミニゲーム（クリアしたら開く）</span>
      <div className="choices" role="group" aria-label="ミニゲーム">
        {REVEALS.filter((r) => r.game).map((r) => (
          <button key={r.id} type="button" aria-pressed={reveal === r.id} onClick={() => set((g) => ({ ...g, reveal: r.id }))}>
            <b>{r.name}</b><small>{r.note}</small>
          </button>
        ))}
      </div>
      {reveal === "quiz" && (
        <div className="quiz-ed">
          <input className="field" placeholder="質問（例：はじめてデートした場所は？）" aria-label="合言葉の質問" value={quiz.q} onChange={(e) => setQuiz({ q: e.target.value })} />
          <input className="field" placeholder="答え（いくつかあるときは / で区切る）" aria-label="合言葉の答え" value={answers} autoComplete="off"
            onChange={(e) => { setAnswers(e.target.value); setQuiz({ a: e.target.value.split(/[/／、,\n]/).map((x) => x.trim()).filter(Boolean) }); }} />
          <input className="field" placeholder="ヒント（3回まちがえると出ます）" aria-label="ヒント" value={quiz.hint} onChange={(e) => setQuiz({ hint: e.target.value })} />
          <span className={`status${quiz.a.length ? "" : " err"}`}>{quiz.a.length ? "ひらがな・カタカナ、全角・半角、大文字・小文字、空白の違いは気にしません。答えは受け取る人には届きません。" : "答えを入れてください（空のままだと、何を入れても開きます）"}</span>
        </div>
      )}
      {reveal !== "quiz" && (
        <div className="quiz-ed">
          <label className="active-toggle">
            <input type="checkbox" checked={!!quiz.after} onChange={(e) => setQuiz({ after: e.target.checked })} />
            <span>開ける前に「サンタからのメッセージ」で認証番号を聞く（そりが走ったあとに出ます）</span>
          </label>
          {quiz.after && <>
            <input className="field" placeholder="メッセージ（例：認証番号は下に降りたらわかるよ）" aria-label="サンタからのメッセージ" value={quiz.q} onChange={(e) => setQuiz({ q: e.target.value })} />
            <input className="field" placeholder="認証番号（例：1225）" aria-label="認証番号" value={answers} autoComplete="off" inputMode="numeric"
              onChange={(e) => { setAnswers(e.target.value); setQuiz({ a: e.target.value.split(/[/／、,\n]/).map((x) => x.trim()).filter(Boolean) }); }} />
            <input className="field" placeholder="ヒント（3回まちがえると出ます）" aria-label="ヒント" value={quiz.hint} onChange={(e) => setQuiz({ hint: e.target.value })} />
            <span className={`status${quiz.a.length ? "" : " err"}`}>{quiz.a.length ? "ミニゲームのあとに出ます。番号は受け取る人には届きません。" : "認証番号を入れてください（空のままだと、何を入れても開きます）"}</span>
          </>}
        </div>
      )}
      <span className="label">開いた瞬間</span>
      <div className="choices" role="group" aria-label="開いた瞬間に降らせるもの">
        {EFFECTS.map((f) => (
          <button key={f.id || "confetti"} type="button" aria-pressed={effect === f.id} onClick={() => set((g) => ({ ...g, effect: f.id }))}>
            <span className={`fx-chip fx-chip-${f.id || "confetti"}`} aria-hidden /><b>{f.name}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 準備画面のプレビュー：開け方の演出もそのまま試せる（扉は開封済みにならない） */
function PreviewFlow({ g, onClose, toast, secret = false }: { g: ShownGift & { reveal?: RevealKind; quiz?: Quiz | null }; onClose: () => void; toast: (m: string) => void; secret?: boolean }) {
  const after = !!g.quiz?.after && g.reveal !== "quiz";
  const [stage, setStage] = useState<"gate" | "santa" | "open">(g.reveal === "quiz" || isGate(g.reveal) ? "gate" : after ? "santa" : "open");
  const passed = () => setStage(after ? "santa" : "open");
  if (stage === "gate" && g.reveal === "ribbon") return <RibbonGate date={g.date} onCancel={onClose} onDone={passed} />;
  if (stage === "gate" && isGate(g.reveal) && g.reveal !== "ribbon") return <Gate kind={g.reveal} date={g.date} onCancel={onClose} onDone={passed} />;
  if (stage === "santa") {
    const ans = g.quiz?.a ?? [];
    return (
      <QuizGate santa date={g.date} q={g.quiz?.q ?? ""} hint={g.quiz?.hint ?? ""} onCancel={onClose}
        check={async (a) => {
          const ok = !ans.some((x) => normAnswer(x)) || ans.some((x) => normAnswer(x) && normAnswer(x) === normAnswer(a));
          if (ok) setStage("open");
          return ok ? "ok" : "wrong";
        }} />
    );
  }
  if (stage === "gate" && g.reveal === "quiz") {
    const ans = g.quiz?.a ?? [];
    return (
      <QuizGate date={g.date} q={g.quiz?.q ?? ""} hint={g.quiz?.hint ?? ""} onCancel={onClose}
        check={async (a) => {
          const ok = !ans.some((x) => normAnswer(x)) || ans.some((x) => normAnswer(x) && normAnswer(x) === normAnswer(a));
          if (ok) setStage("open");
          return ok ? "ok" : "wrong";
        }} />
    );
  }
  return <Reveal g={g} preview scratch={g.reveal === "frost" ? "frost" : g.reveal === "scratch"} secret={secret} label={secret ? "ひみつの扉" : undefined} onClose={onClose} toast={toast} />;
}

/** サーバーの surprise.norm_answer と同じそろえ方 */
function normAnswer(t: string) {
  return t.normalize("NFKC").replace(/\s/g, "").toLowerCase().replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/* ───────── 開けるほど見える写真とひみつの扉 ───────── */

function Extras({ cal, gifts, saveMeta, toast }: { cal: Calendar; gifts: Gift[]; saveMeta: (p: Partial<Calendar>) => Promise<void>; toast: (m: string) => void }) {
  const doors = gifts.filter((g) => g.active || g.opened_at).length;
  const [busy, setBusy] = useState(false);
  const [sec, setSec] = useState<Secret | null>(cal.secret ?? null);
  const [preview, setPreview] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDate = [...gifts].map((g) => g.date).sort().pop() ?? todayIn(cal.timezone);
  const p = cal.puzzle;

  // 保存待ちの中身。画面を閉じたり離れたりするときは、待たずにすぐ保存する
  const pending = useRef<Secret | null>(null);
  const saveRef = useRef(saveMeta);
  saveRef.current = saveMeta;
  const flushSecret = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const next = pending.current;
    pending.current = null;
    if (next) saveRef.current({ secret: next });
  }, []);
  const editSecret = (fn: (s: Secret) => Secret) => {
    setSec((s) => {
      if (!s) return s;
      const next = fn(s);
      pending.current = next;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flushSecret, SAVE_DELAY);
      return next;
    });
  };
  useEffect(() => {
    window.addEventListener("pagehide", flushSecret);
    return () => { window.removeEventListener("pagehide", flushSecret); flushSecret(); };
  }, [flushSecret]);

  async function onPhoto(file: File) {
    setBusy(true);
    try {
      const pz = await makePuzzle(file, doors);
      await saveMeta({ puzzle: pz });
      toast(`写真を ${pz.pieces.length} ピースに分けました`);
    } catch { toast("この画像は読み込めませんでした。JPEG か PNG を選んでください"); }
    setBusy(false);
  }

  const ordered = p ? [...p.pieces].sort((a, b) => a.i - b.i) : [];
  return (
    <section className="gsec extras">
      <h3 className="gsub">開けるほど見える写真と、ひみつの扉</h3>
      <p className="status">扉を開けるたびに写真が少しずつ見えてきて、全部開けると「ひみつの扉」が現れます。どちらか片方だけでも使えます。</p>

      <span className="label">写真</span>
      {p ? (
        <div className="pz-ed">
          <div className="pz done" style={{ aspectRatio: `${p.w} / ${p.h}`, gridTemplateColumns: `repeat(${p.cols}, 1fr)` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {ordered.map((x) => <img key={x.i} src={x.img} alt="" />)}
          </div>
          <span className="status">{p.cols}×{p.rows}＝{p.pieces.length} ピース。いまオンの扉は {doors} こです。{doors > p.pieces.length ? "扉のほうが多いので、ピースが増えない扉があります。写真を入れ直すと、扉の数に合わせて分け直します。" : ""}</span>
        </div>
      ) : <span className="status">二人の写真などを1枚選んでください。扉の数に合わせて自動で分けます。まだ開けていない部分の画像は、受け取る人のスマホに届きません。</span>}
      <div className="row">
        <label className="btn sm" style={{ cursor: "pointer" }} aria-disabled={busy}>
          {busy ? "分けています…" : p ? "写真を入れ直す" : "＋ 写真を選ぶ"}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPhoto(f); }} />
        </label>
        {p && <button className="btn sm ghost" onClick={() => saveMeta({ puzzle: null })}>写真を外す</button>}
      </div>

      <span className="label">ひみつの扉</span>
      {!sec ? (
        <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => { const s: Secret = { emoji: "💎", title: "", message: "", cards: [] }; setSec(s); saveMeta({ secret: s }); }}>＋ ひみつの扉をつくる</button>
      ) : cal.secret_opened_at ? (
        <div className="glock">
          <span className="ge">{sec.emoji}</span>
          <div><b>{sec.title || "（タイトルなし）"}</b> <span className="opened-tag">開封済み</span>{sec.message && <p>{sec.message}</p>}</div>
        </div>
      ) : (
        <div className="secret-ed">
          <div className="glyphs left">
            {GIFT_EMOJIS.map((e) => <button key={e} aria-pressed={sec.emoji === e} onClick={() => editSecret((s) => ({ ...s, emoji: e }))}>{e}</button>)}
          </div>
          <input className="field" placeholder="タイトル（例：全部開けてくれてありがとう）" aria-label="ひみつの扉のタイトル" value={sec.title} onChange={(e) => editSecret((s) => ({ ...s, title: e.target.value }))} />
          <textarea className="field" placeholder="メッセージ" aria-label="ひみつの扉のメッセージ" value={sec.message} onChange={(e) => editSecret((s) => ({ ...s, message: e.target.value }))} />
          <PhotosEditor photos={sec.photos ?? []} toast={toast} onChange={(p) => editSecret((s) => ({ ...s, photos: p }))} />
          <CardsEditor cards={sec.cards} date={lastDate} toast={toast} onChange={(fn) => editSecret((s) => ({ ...s, cards: fn(s.cards) }))} />
          <div className="row">
            <button className="btn primary" onClick={() => setPreview(true)}>👀 ひみつの扉をプレビュー</button>
            <button className="btn sm danger" onClick={() => { if (timer.current) clearTimeout(timer.current); pending.current = null; setSec(null); saveMeta({ secret: null }); }}>ひみつの扉をなくす</button>
          </div>
        </div>
      )}
      {preview && sec && <PreviewFlow g={{ date: lastDate, ...sec, effect: "sparkle" }} secret onClose={() => setPreview(false)} toast={toast} />}
    </section>
  );
}
