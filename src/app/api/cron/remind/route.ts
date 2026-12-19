import { NextResponse } from "next/server";
import { db } from "@/lib/mcp/store";
import { pushReady, sendToUser } from "@/lib/push";
import { todayIn } from "@/lib/gifts";
import { REMIND_DAYS, daysLabel, specialDays, toOshiLite } from "@/lib/oshiDates";
import type { Calendar } from "@/lib/types";

export const dynamic = "force-dynamic";

/** 2週間前・1週間前・3日前・前日〜当日の4回まで知らせる */
const stageOf = (days: number) => (days <= 1 ? 1 : days <= 3 ? 3 : days <= 7 ? 7 : 14);

/**
 * 毎朝 Vercel Cron から呼ばれる（vercel.json）。推しノートと連携したカレンダーで、
 * 14日以内の特別な日なのに扉が空なら、贈る人の端末に通知する。同じ段階の知らせは一度だけ。
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!pushReady()) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const { data: cals } = await db().from("calendars").select("id, user_id, title, timezone, oshi_id").not("oshi_id", "is", null);
  const out: string[] = [];
  for (const c of (cals ?? []) as (Calendar & { user_id: string })[]) {
    const { data: row } = await db().schema("oshi").from("oshis").select("id, data").eq("id", c.oshi_id!).eq("user_id", c.user_id).maybeSingle();
    const o = row && toOshiLite(row);
    if (!o) continue;
    const list = specialDays(o, todayIn(c.timezone), REMIND_DAYS);
    if (!list.length) continue;
    const { data: gifts } = await db().from("gifts").select("date").eq("calendar_id", c.id).in("date", list.map((s) => s.date));
    const has = new Set((gifts ?? []).map((g) => g.date as string));
    for (const sp of list.filter((s) => !has.has(s.date))) {
      const key = `${c.id}:${sp.date}:${sp.label}:${stageOf(sp.days)}`;
      const { error } = await db().from("push_log").insert({ user_id: c.user_id, key });
      if (error) continue; // もう送った
      const sent = await sendToUser(c.user_id, {
        title: `${daysLabel(sp.days)}は${o.name}の${sp.label}`,
        body: `「${c.title || "サプライズカレンダー"}」のその日の扉がまだ空です。タップして準備しよう`,
        url: `/cal/${c.id}`,
        tag: key,
      }).catch(() => 0);
      if (!sent) await db().from("push_log").delete().eq("user_id", c.user_id).eq("key", key); // 端末がなければ次回また試す
      out.push(`${key} → ${sent}`);
    }
  }
  return NextResponse.json({ ok: true, sent: out });
}
