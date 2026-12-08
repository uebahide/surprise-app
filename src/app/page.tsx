import { redirect } from "next/navigation";
import Home from "@/components/Home";
import { createClient } from "@/lib/supabase/server";
import type { Calendar } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 共有DBのルール：初めて使うときに core.app_members に自分を登録する
  await supabase.schema("core").from("app_members").upsert({ user_id: user.id, app_slug: "surprise" }, { onConflict: "user_id,app_slug", ignoreDuplicates: true });

  const { data: cals, error } = await supabase.from("calendars").select("*").order("created_at");
  const { data: counts } = await supabase.from("gifts").select("calendar_id, opened_at");
  const stats: Record<string, { gifts: number; opened: number }> = {};
  for (const r of counts ?? []) {
    const s = (stats[r.calendar_id as string] ??= { gifts: 0, opened: 0 });
    s.gifts++;
    if (r.opened_at) s.opened++;
  }
  return <Home calendars={(cals ?? []) as Calendar[]} stats={stats} email={user.email ?? ""} loadError={error?.message ?? null} />;
}
