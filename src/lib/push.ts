import * as webpush from "web-push";
import { db, mcpEnv } from "@/lib/mcp/store";

/**
 * スマホへの通知（Web Push）。鍵（VAPID）は最初に必要になったときに作って DB に置く
 * （service_role だけが読める surprise.push_config）。Vercel に新しい環境変数を足さなくて済む。
 */
export const pushReady = () => !!mcpEnv().serviceKey;

let cached: { public_key: string; private_key: string } | null = null;

export async function vapid() {
  if (cached) return cached;
  const read = async () => (await db().from("push_config").select("public_key, private_key").eq("id", 1).maybeSingle()).data;
  let row = await read();
  if (!row) {
    const k = webpush.generateVAPIDKeys();
    await db().from("push_config").insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey });
    row = await read(); // 同時に作られたときは先に入った方を使う
  }
  if (!row) throw new Error("通知の鍵を用意できませんでした");
  cached = row;
  return row;
}

export type PushMessage = { title: string; body: string; url?: string; tag?: string };

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

/** 端末のリストに送る。もう使えない端末（410/404）はそのテーブルから消す。送れた数を返す */
async function sendTo(table: "push_subscriptions" | "recipient_push", subs: Sub[], msg: PushMessage) {
  const keys = await vapid();
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(msg),
        { vapidDetails: { subject: "https://surprise-app-two.vercel.app", publicKey: keys.public_key, privateKey: keys.private_key }, TTL: 60 * 60 * 12 },
      );
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db().from(table).delete().eq("id", s.id);
    }
  }
  return sent;
}

/** 贈る人の全端末に送る */
export async function sendToUser(userId: string, msg: PushMessage) {
  const { data: subs } = await db().from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  return sendTo("push_subscriptions", (subs ?? []) as Sub[], msg);
}

/** 受け取る人（そのカレンダーの共有リンクで通知をオンにした端末）に送る */
export async function sendToRecipient(calendarId: string, msg: PushMessage) {
  const { data: subs } = await db().from("recipient_push").select("id, endpoint, p256dh, auth").eq("calendar_id", calendarId);
  return sendTo("recipient_push", (subs ?? []) as Sub[], msg);
}
