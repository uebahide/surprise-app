import { NextResponse } from "next/server";
import { db } from "@/lib/mcp/store";
import { pushReady, sendToRecipient } from "@/lib/push";
import { todayIn } from "@/lib/gifts";

export const dynamic = "force-dynamic";

/**
 * 毎朝 Vercel Cron から呼ばれる（vercel.json、UTC 4:00 = ブダペストの冬時間 5:00）。
 * 今日の扉（オンで未開封）があるカレンダーの、受け取る人の端末に「今日のドアが開けられるよ」と知らせる。
 * 中身は書かない。同じ日の知らせは一度だけ。
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!pushReady()) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const { data: subs } = await db().from("recipient_push").select("calendar_id");
  const ids = [...new Set((subs ?? []).map((s) => s.calendar_id as string))];
  if (!ids.length) return NextResponse.json({ ok: true, sent: [] });

  const { data: cals } = await db().from("calendars").select("id, user_id, title, recipient_name, timezone, share_token").in("id", ids);
  const out: string[] = [];
  for (const c of cals ?? []) {
    const today = todayIn(c.timezone as string);
    const { data: g } = await db().from("gifts").select("id").eq("calendar_id", c.id).eq("date", today).eq("active", true).is("opened_at", null).maybeSingle();
    if (!g) continue;
    const key = `open:${c.id}:${today}`;
    const { error } = await db().from("push_log").insert({ user_id: c.user_id, key });
    if (error) continue; // もう送った
    const name = c.recipient_name ? `${c.recipient_name}、` : "";
    const sent = await sendToRecipient(c.id as string, {
      title: c.title || "サプライズカレンダー",
      body: `${name}おはよう！今日のドアが開けられるようになったよ`,
      url: `/c/${c.share_token}`,
      tag: key,
    }).catch(() => 0);
    if (!sent) await db().from("push_log").delete().eq("user_id", c.user_id).eq("key", key); // 端末がなければ次回また試す
    out.push(`${key} → ${sent}`);
  }
  return NextResponse.json({ ok: true, sent: out });
}
