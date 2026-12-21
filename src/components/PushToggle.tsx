"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { currentSub, deviceName, pushState, subscribePush, type PushState } from "@/lib/pushClient";

/** この端末で通知を受け取る設定（推しノートの特別な日が近いのに扉が空のとき） */
export function PushToggle({ toast }: { toast: (m: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => { pushState().then(setState, () => setState("unsupported")); }, []);

  async function turnOn() {
    setBusy(true);
    try {
      const r = await subscribePush();
      if (r === "denied" || !r) { setState(r ?? "off"); return; }
      const device = deviceName();
      const { error: e } = await supabase.from("push_subscriptions").upsert({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth, device }, { onConflict: "endpoint" });
      if (e) throw new Error(e.message);
      setState("on");
      toast("この端末で通知を受け取ります");
    } catch (e) {
      toast(`通知をオンにできませんでした：${(e as Error).message}`);
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const sub = await currentSub();
      if (sub) { await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); }
      setState("off");
      toast("この端末の通知をオフにしました");
    } finally { setBusy(false); }
  }

  async function test() {
    setBusy(true);
    try {
      const r = await fetch("/api/push/test", { method: "POST" });
      const j = await r.json();
      toast(j.sent ? "テスト通知を送りました" : j.error || "送れる端末がありませんでした");
    } finally { setBusy(false); }
  }

  if (state === "loading") return null;
  return (
    <section className="pushbox">
      <div>
        <b>スマホに通知</b>
        <p className="status">
          {state === "on" && "オン：推しノートの特別な日が近いのに扉が空のとき、2週間前・1週間前・3日前・前日にこの端末へ知らせます。"}
          {state === "off" && "推しノートの特別な日が近いのに扉が空のとき、この端末に知らせます。"}
          {state === "needs-home" && "iPhone では、Safari の共有ボタン →「ホーム画面に追加」をして、ホーム画面のアイコンから開くと通知をオンにできます。"}
          {state === "denied" && "通知が拒否されています。iPhone の「設定」→「通知」→「サプライズ」から許可してください。"}
          {state === "unsupported" && "このブラウザでは通知を使えません。"}
        </p>
      </div>
      <div className="row">
        {state === "off" && <button className="btn sm primary" disabled={busy} onClick={turnOn}>通知をオンにする</button>}
        {state === "on" && <>
          <button className="btn sm" disabled={busy} onClick={test}>テスト通知</button>
          <button className="btn sm ghost" disabled={busy} onClick={turnOff}>オフにする</button>
        </>}
      </div>
    </section>
  );
}
