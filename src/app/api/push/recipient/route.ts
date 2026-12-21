import { NextResponse } from "next/server";
import { db } from "@/lib/mcp/store";
import { pushReady, sendToRecipient } from "@/lib/push";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 共有リンクの token からカレンダーを探す（受け取る人はログインしないので、token が鍵） */
async function calendarOf(token: unknown) {
  if (typeof token !== "string" || !UUID.test(token)) return null;
  const { data } = await db().from("calendars").select("id").eq("share_token", token).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

const str = (v: unknown, max = 2048) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);

/**
 * 受け取る人の端末を登録する（POST）・解除する（DELETE）・テスト通知を送る（PUT）。
 * body: { token, endpoint, p256dh?, auth?, device? }
 */
export async function POST(req: Request) {
  if (!pushReady()) return NextResponse.json({ error: "通知の設定がまだです" }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const cal = await calendarOf(b.token);
  if (!cal) return NextResponse.json({ error: "カレンダーが見つかりません" }, { status: 404 });
  const endpoint = str(b.endpoint), p256dh = str(b.p256dh, 512), auth = str(b.auth, 512);
  if (!endpoint || !endpoint.startsWith("https://") || !p256dh || !auth) return NextResponse.json({ error: "端末の情報が足りません" }, { status: 400 });
  const device = (str(b.device, 20) ?? "").slice(0, 20);
  const { error } = await db().from("recipient_push").upsert({ calendar_id: cal, endpoint, p256dh, auth, device }, { onConflict: "endpoint" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const b = await req.json().catch(() => ({}));
  const cal = await calendarOf(b.token);
  const endpoint = str(b.endpoint);
  if (!cal || !endpoint) return NextResponse.json({ ok: true });
  await db().from("recipient_push").delete().eq("calendar_id", cal).eq("endpoint", endpoint);
  return NextResponse.json({ ok: true });
}

export async function PUT(req: Request) {
  if (!pushReady()) return NextResponse.json({ error: "通知の設定がまだです" }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const cal = await calendarOf(b.token);
  if (!cal) return NextResponse.json({ error: "カレンダーが見つかりません" }, { status: 404 });
  const sent = await sendToRecipient(cal, { title: "サプライズカレンダー", body: "お知らせはこんなふうに届きます。新しいドアが開けられる日の朝5時ごろに知らせるね。", url: `/c/${b.token}`, tag: "test" });
  return NextResponse.json({ sent });
}
