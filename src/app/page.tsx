import { redirect } from "next/navigation";
import Home from "@/components/Home";
import { createClient } from "@/lib/supabase/server";
import type { Calendar } from "@/lib/types";
import { todayIn } from "@/lib/gifts";
import { REMIND_DAYS, specialDays, toOshiLite } from "@/lib/oshiDates";

export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 共有DBのルール：初めて使うときに core.app_members に自分を登録する
  await supabase.schema("core").from("app_members").upsert({ user_id: user.id, app_slug: "surprise" }, { onConflict: "user_id,app_slug", ignoreDuplicates: true });

  const { data: cals, error } = await supabase.from("calendars").select("*").order("created_at");
  const { data: counts } = await supabase.from("gifts").select("calendar_id, opened_at, date");
  const stats: Record<string, { gifts: number; opened: number }> = {};
  for (const r of counts ?? []) {
    const s = (stats[r.calendar_id as string] ??= { gifts: 0, opened: 0 });
    s.gifts++;
    if (r.opened_at) s.opened++;
  }
  // 推しノートと連携したカレンダー：近い特別な日なのに扉が空のもの
  const alerts: Record<string, { text: string; days: number }[]> = {};
  const linked = (cals ?? []).filter((c) => c.oshi_id);
  if (linked.length) {
    const { data: rows } = await supabase.schema("oshi").from("oshis").select("id, data").in("id", linked.map((c) => c.oshi_id));
    const taken = new Set((counts ?? []).map((r) => `${r.calendar_id}:${r.date}`));
    for (const c of linked) {
      const row = (rows ?? []).find((r) => r.id === c.oshi_id);
      const o = row && toOshiLite(row);
      if (!o) continue;
      const list = specialDays(o, todayIn(c.timezone), REMIND_DAYS).filter((sp) => !taken.has(`${c.id}:${sp.date}`));
      if (list.length) alerts[c.id] = list.map((sp) => ({ text: `${o.name}の${sp.label}`, days: sp.days }));
    }
  }
  return <Home calendars={(cals ?? []) as Calendar[]} stats={stats} alerts={alerts} email={user.email ?? ""} loadError={error?.message ?? null} />;
}
