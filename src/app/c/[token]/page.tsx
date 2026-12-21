import type { Metadata } from "next";
import Recipient from "@/components/Recipient";
import { createClient } from "@/lib/supabase/server";
import type { RecipientCalendar } from "@/lib/types";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  return {
    title: "サプライズカレンダー",
    robots: { index: false, follow: false },
    // ホーム画面のアイコンから、トップ（/）ではなくこのカレンダーが開くように
    ...(UUID.test(token) ? { manifest: `/c/${token}/manifest.webmanifest` } : {}),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 受け取る人の共有リンク。ログインは要らない */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let cal: RecipientCalendar | null = null;
  if (UUID.test(token)) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("recipient_calendar", { p_token: token });
    cal = (data as RecipientCalendar | null) ?? null;
  }
  if (!cal) {
    return (
      <main className="login">
        <h1>🚪</h1>
        <p>このリンクのカレンダーは見つかりませんでした。リンクが正しいか、送ってくれた人に確かめてください。</p>
      </main>
    );
  }
  return <Recipient token={token} initial={cal} />;
}
