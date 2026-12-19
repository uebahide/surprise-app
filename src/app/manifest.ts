import type { MetadataRoute } from "next";

// ホーム画面に追加したときの設定（iPhone の通知はホーム画面から開いたアプリでだけ使える）
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "サプライズカレンダー",
    short_name: "サプライズ",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f2f7",
    theme_color: "#f3f2f7",
    icons: [
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
