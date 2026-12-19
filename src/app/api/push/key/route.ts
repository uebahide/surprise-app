import { NextResponse } from "next/server";
import { pushReady, vapid } from "@/lib/push";

export const dynamic = "force-dynamic";

/** 端末を登録するときに使う公開鍵 */
export async function GET() {
  if (!pushReady()) return NextResponse.json({ error: "通知の設定がまだです" }, { status: 503 });
  try {
    return NextResponse.json({ key: (await vapid()).public_key });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
