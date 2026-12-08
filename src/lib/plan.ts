import { newCard, ymd } from "./gifts";
import type { GiftCard } from "./types";

type Day = { d: number; emoji: string; title: string; message: string; cards?: string[] };

/**
 * 12月のおすすめプラン（下書き）。12/23 まではテスト応援、24日からはごほうび。
 * ギフトカードは3回だけ。手渡しが要るものは入れない。コードや画像は空なので準備画面で仕上げる。
 */
const DECEMBER: Day[] = [
  { d: 9, emoji: "📣", title: "テスト期間スタート！", message: "毎日ひとつ、ドアを開けてね。無理しすぎずに、応援してる。" },
  { d: 10, emoji: "💌", title: "好きなところ①", message: "" },
  { d: 11, emoji: "🎟️", title: "肩もみ券", message: "次に会ったとき、いつでも使ってね。", cards: ["肩もみ券"] },
  { d: 12, emoji: "☕", title: "週末はカフェで勉強", message: "あったかいものでも飲みながら。", cards: ["カフェのギフトカード"] },
  { d: 13, emoji: "📸", title: "思い出①", message: "" },
  { d: 14, emoji: "✍️", title: "テストが終わったらしたいことメニュー", message: "好きなのを選んでね。\n1. \n2. \n3. \n4. \n5. " },
  { d: 15, emoji: "❓", title: "思い出クイズ①", message: "答えは明日のドアで。" },
  { d: 16, emoji: "💌", title: "好きなところ②", message: "（昨日のクイズの答え：）" },
  { d: 17, emoji: "🎟️", title: "夜食つくります券", message: "いつでも使える。", cards: ["夜食つくります券"] },
  { d: 18, emoji: "🎙️", title: "がんばれ", message: "ボイスメモを聞いてね。" },
  { d: 19, emoji: "☕", title: "ラストスパート", message: "あと少し。カフェで一息ついてね。", cards: ["カフェのギフトカード"] },
  { d: 20, emoji: "📸", title: "思い出②", message: "" },
  { d: 21, emoji: "🎟️", title: "愚痴を全部聞く券", message: "どんな話でも、最後まで聞きます。", cards: ["愚痴を全部聞く券"] },
  { d: 22, emoji: "📣", title: "明日で最後", message: "あと1日。絶対いける。" },
  { d: 23, emoji: "🎬", title: "テストお疲れさま！", message: "ごほうびはこれ。26日か27日に一緒に観に行こう。", cards: ["映画のチケット", "ポップコーンおごる券"] },
  { d: 24, emoji: "🍣", title: "特製お寿司ご招待券", message: "お寿司、全部おごります。好きなだけ食べてね。", cards: ["特製お寿司ご招待券"] },
  { d: 25, emoji: "🎥", title: "メリークリスマス", message: "ビデオメッセージを見てね。" },
  { d: 26, emoji: "💌", title: "好きなところ③", message: "" },
  { d: 27, emoji: "❓", title: "思い出クイズ②", message: "" },
  { d: 28, emoji: "📦", title: "来年使いたいもの", message: "新しい年に向けて、欲しいものを1つ。", cards: ["Amazonギフトカード"] },
  { d: 29, emoji: "🎟️", title: "一日なんでも言うこと聞く券", message: "有効期限なし。好きな日に使ってね。", cards: ["一日なんでも言うこと聞く券"] },
  { d: 30, emoji: "📸", title: "今年いちばん好きな写真", message: "" },
  { d: 31, emoji: "🌟", title: "来年一緒にしたいこと", message: "今年もありがとう。来年も一緒にいろんなことをしよう。" },
];

export type DraftGift = { date: string; emoji: string; title: string; message: string; cards: GiftCard[] };

/** today 以降で、まだギフトが無い日だけの下書き */
export function decemberPlan(year: number, today: string, taken: Set<string>): DraftGift[] {
  return DECEMBER.map((x) => ({ ...x, date: ymd(year, 12, x.d) }))
    .filter((x) => x.date >= today && !taken.has(x.date))
    .map((x) => ({ date: x.date, emoji: x.emoji, title: x.title, message: x.message, cards: (x.cards ?? []).map((b) => newCard(b)) }));
}
