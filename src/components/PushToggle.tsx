"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const b64 = (s: string) => {
  const p = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

type State = "loading" | "unsupported" | "needs-home" | "off" | "on" | "denied";

/** この端末で通知を受け取る設定（推しノートの特別な日が近いのに扉が空のとき） */
export function PushToggle({ toast }: { toast: (m: string) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState(ios && !standalone ? "needs-home" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function turnOn() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const res = await fetch("/api/push/key");
      const { key, error } = await res.json();
      if (!key) throw new Error(error || "鍵を取得できませんでした");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
      const j = sub.toJSON();
      const device = /iPhone/.test(navigator.userAgent) ? "iPhone" : /iPad/.test(navigator.userAgent) ? "iPad" : /Android/.test(navigator.userAgent) ? "Android" : "PC";
      const { error: e } = await supabase.from("push_subscriptions").upsert({ endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, device }, { onConflict: "endpoint" });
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
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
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
