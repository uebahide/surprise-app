import { NextResponse } from "next/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 受け取る人がホーム画面に追加したとき、アイコンからこのカレンダーが開くようにする */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID.test(token)) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(
    {
      id: `/c/${token}`,
      name: "サプライズカレンダー",
      short_name: "サプライズ",
      start_url: `/c/${token}`,
      scope: "/",
      display: "standalone",
      background_color: "#f3f2f7",
      theme_color: "#f3f2f7",
      icons: [
        { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
        { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
