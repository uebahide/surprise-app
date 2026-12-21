"use client";

import { useEffect, useState } from "react";
import { currentSub, deviceName, pushState, subscribePush, type PushState } from "@/lib/pushClient";

const flagKey = (token: string) => `surprise:rpush:${token}`;

/** ベルの線画（絵文字は使わない） */
function Bell({ on }: { on: boolean }) {
  return (
    <svg className="rpush-bell" viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9a6 6 0 1 1 12 0c0 4.5 1.6 6.4 2.4 7.2.3.3.1.8-.3.8H3.9c-.4 0-.6-.5-.3-.8C4.4 15.4 6 13.5 6 9Z" />
      <path d="M10 20.2a2.2 2.2 0 0 0 4 0" />
      {on && <circle cx="18.5" cy="5" r="2.6" fill="currentColor" stroke="none" />}
    </svg>
  );
}

/**
 * 受け取る人の画面の「毎朝のお知らせ」。ホーム画面に追加して開いたときだけオンにできる。
 * オンにすると、新しいドアが開けられる日の朝5時ごろにこの端末に知らせる（中身は書かない）。
 */
export function RecipientPush({ token, toast }: { token: string; toast: (m: string) => void }) {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    pushState().then((s) => {
      // 同じ端末で贈る人の通知だけオンのこともあるので、このカレンダーで登録したかを覚えておく
      let mine = false;
      try { mine = !!localStorage.getItem(flagKey(token)); } catch {}
      setState(s === "on" && !mine ? "off" : s);
    }, () => setState("unsupported"));
  }, [token]);

  async function turnOn() {
    setBusy(true);
    try {
      const r = await subscribePush();
      if (r === "denied" || !r) { setState(r ?? "off"); return; }
      const res = await fetch("/api/push/recipient", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth, device: deviceName() }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "登録できませんでした");
      try { localStorage.setItem(flagKey(token), "1"); } catch {}
      setState("on");
      toast("毎朝のお知らせをオンにしました");
    } catch (e) {
      toast(`オンにできませんでした：${(e as Error).message}`);
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const sub = await currentSub();
      // 端末の購読そのものは消さない（同じ端末の、贈る人の通知まで止まらないように）
      if (sub) await fetch("/api/push/recipient", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, endpoint: sub.endpoint }) });
      try { localStorage.removeItem(flagKey(token)); } catch {}
      setState("off");
      toast("毎朝のお知らせをオフにしました");
    } finally { setBusy(false); }
  }

  async function test() {
    setBusy(true);
    try {
      const r = await fetch("/api/push/recipient", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
      const j = await r.json().catch(() => ({}));
      toast(j.sent ? "テストのお知らせを送りました" : j.error || "送れませんでした。もう一度オンにしてみてね");
    } finally { setBusy(false); }
  }

  if (state === "loading" || state === "unsupported") return null;
  return (
    <section className={`rpush${state === "on" ? " on" : ""}`}>
      <Bell on={state === "on"} />
      <div className="rpush-text">
        <b>毎朝のお知らせ</b>
        <p>
          {state === "off" && "新しいドアが開けられる日の朝5時ごろに、お知らせが届きます。"}
          {state === "on" && "オン：新しいドアが開けられる日の朝5時ごろに知らせるね。"}
          {state === "needs-home" && <>Safari の共有ボタン →「ホーム画面に追加」をして、ホーム画面のアイコンから開くとオンにできます。</>}
          {state === "denied" && "お知らせが拒否されています。iPhone の「設定」→「通知」→「サプライズ」から許可してね。"}
        </p>
      </div>
      <div className="rpush-act">
        {state === "off" && <button className="btn sm primary" disabled={busy} onClick={turnOn}>オンにする</button>}
        {state === "on" && <>
          <button className="btn sm" disabled={busy} onClick={test}>テスト</button>
          <button className="btn sm ghost" disabled={busy} onClick={turnOff}>オフ</button>
        </>}
      </div>
    </section>
  );
}
