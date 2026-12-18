"use client";

import { useMemo, useState } from "react";
import { Confetti, useToast } from "./doors";
import { createClient } from "@/lib/supabase/client";
import type { Ticket } from "@/lib/types";

export const fmtDate = (d: string) => `${+d.slice(5, 7)}月${+d.slice(8, 10)}日`;
export const fmtTime = (t: string) =>
  new Date(t).toLocaleString("ja-JP", { timeZone: "Europe/Budapest", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** QR を読んだあとの画面。「使用済みにする」を押すと二度と使えなくなり、受け取る人の一覧からも消える */
export default function UseTicket({ initial }: { initial: Ticket | null }) {
  const supabase = useMemo(() => createClient(), []);
  const [t, setT] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [justUsed, setJustUsed] = useState(false);
  const [toastEl, toast] = useToast();

  if (!t) {
    return (
      <article className="sheet tuse">
        <div className="gbig" aria-hidden>🤔</div>
        <h2>このチケットは見つかりません</h2>
        <p className="status">別のアカウントで作ったチケットか、QR が正しく読めていない可能性があります。</p>
      </article>
    );
  }

  async function use() {
    setBusy(true);
    const { data, error } = await supabase.from("tickets").update({ used_at: new Date().toISOString() }).eq("id", t!.id).is("used_at", null).select("*").maybeSingle();
    setBusy(false);
    if (error) return toast("使用済みにできませんでした。通信状態を確認してください");
    if (!data) {
      const { data: now } = await supabase.from("tickets").select("*").eq("id", t!.id).maybeSingle();
      if (now) setT(now as Ticket);
      return toast("このチケットはもう使われています");
    }
    setT(data as Ticket);
    setJustUsed(true);
  }

  const used = !!t.used_at;
  return (
    <article className={`sheet tuse${used ? " used" : ""}`}>
      {justUsed && <Confetti n={20} />}
      <span className="gdate">{fmtDate(t.gift_date)}のドアのチケット</span>
      <div className="gbig" aria-hidden>{t.emoji}</div>
      <h2>{t.name}</h2>
      {used ? (
        <>
          <p className="tstamp">使用済み</p>
          <p className="status">{fmtTime(t.used_at!)} に使いました。{justUsed ? "相手の「わたしのチケット」からも消えます。" : "もう一度は使えません。"}</p>
        </>
      ) : (
        <>
          <p className="status">まだ使っていないチケットです。押すと使用済みになり、二度と使えなくなります。</p>
          <button className="btn primary big" disabled={busy} onClick={use}>✅ 使用済みにする</button>
        </>
      )}
      {toastEl}
    </article>
  );
}
