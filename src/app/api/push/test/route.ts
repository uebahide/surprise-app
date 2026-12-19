import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { pushReady, sendToUser } from "@/lib/push";

export const dynamic = "force-dynamic";

/** ログインしている本人の端末にテスト通知を送る */
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "ログインしてください" }, { status: 401 });
  if (!pushReady()) return NextResponse.json({ error: "通知の設定がまだです" }, { status: 503 });
  const sent = await sendToUser(user.id, { title: "サプライズカレンダー", body: "通知はこんなふうに届きます。特別な日が近いのに扉が空のとき、お知らせします。", url: "/", tag: "test" });
  return NextResponse.json({ sent });
}
