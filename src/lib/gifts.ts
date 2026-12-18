import type { GiftCard } from "./types";

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export const COLORS = ["#ff6fa8", "#ff8a4c", "#f2b705", "#3cb371", "#2bb3c0", "#4a7bf7", "#8a5cf5", "#e05cc8", "#e2474b"];

export const GIFT_EMOJIS = ["🎁", "💌", "☕", "🍰", "🍓", "🌸", "💐", "🧸", "🎀", "⭐", "🌙", "🍫", "🎟️", "🎬", "🍣", "📸", "🎙️", "❓", "✍️", "📣", "📦", "🌟", "💎", "🐱"];

/** よく使うギフトカード。色はカード表示の地の色 */
export const BRANDS: { name: string; color: string; icon: string }[] = [
  { name: "スターバックス", color: "#00704a", icon: "☕" },
  { name: "Amazonギフトカード", color: "#232f3e", icon: "📦" },
  { name: "Wolt", color: "#009de0", icon: "🛵" },
  { name: "ドトール", color: "#e0a100", icon: "☕" },
  { name: "タリーズ", color: "#1d3c34", icon: "☕" },
  { name: "コメダ珈琲", color: "#8b3a1f", icon: "☕" },
  { name: "Apple Gift Card", color: "#1c1c1e", icon: "🍎" },
  { name: "LINEギフト", color: "#06c755", icon: "💬" },
];

export const brandOf = (name: string) => BRANDS.find((b) => b.name === name) ?? { name, color: "#5b4bd6", icon: "🎟️" };

export const newCard = (brand = BRANDS[0].name): GiftCard => ({ id: uid(), brand, amount: "", code: "", pin: "", url: "", image: "" });
/** QRチケット（肩もみ券など）。名前だけ持ち、コードは開けたときにサーバーで発行される */
export const newTicket = (name = "", style = ""): GiftCard => ({ ...newCard(name), ticket: true, ...(style ? { style } : {}) });

/** http(s) のリンクだけを開けるようにする */
export function safeUrl(u: string) {
  try {
    const x = new URL(u.trim());
    return x.protocol === "https:" || x.protocol === "http:" ? x.href : null;
  } catch {
    return null;
  }
}

export const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** 2つの YYYY-MM-DD の日数差（b - a） */
export function dayDiff(a: string, b: string) {
  const p = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(b) - p(a)) / 86400000);
}

/** タイムゾーンでの今日（YYYY-MM-DD） */
export function todayIn(timezone: string) {
  try {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    const d = new Date();
    return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
}

/** ドアはその日になったら開けられる */
export const canOpen = (date: string, today: string) => date <= today;

export const openHint = (date: string, today: string) => {
  const n = dayDiff(today, date);
  return n <= 1 ? "明日になったら開けられます" : `あと${n}日で開けられます`;
};

/** 縦横比を保ったまま長辺を max px に縮める（バーコードや QR を切り取らないように） */
export function fitImage(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.88));
      };
      img.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
}
