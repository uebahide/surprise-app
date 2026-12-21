/** ブラウザ側の Web Push の共通処理（贈る人の PushToggle と、受け取る人の RecipientPush で使う） */

const b64 = (s: string) => {
  const p = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export type PushState = "loading" | "unsupported" | "needs-home" | "off" | "on" | "denied";

export const deviceName = () =>
  /iPhone/.test(navigator.userAgent) ? "iPhone" : /iPad/.test(navigator.userAgent) ? "iPad" : /Android/.test(navigator.userAgent) ? "Android" : "PC";

/** この端末で通知が使えるか・もうオンになっているか */
export async function pushState(): Promise<PushState> {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return ios && !standalone ? "needs-home" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.register("/sw.js");
  return (await reg.pushManager.getSubscription()) ? "on" : "off";
}

/** 許可をもらって購読する。断られたら null */
export async function subscribePush(): Promise<{ sub: PushSubscription; endpoint: string; p256dh: string; auth: string } | "denied" | null> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : null;
  const res = await fetch("/api/push/key");
  const { key, error } = await res.json();
  if (!key) throw new Error(error || "鍵を取得できませんでした");
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
  const j = sub.toJSON();
  return { sub, endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth };
}

export async function currentSub() {
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  return (await reg?.pushManager.getSubscription()) ?? null;
}
