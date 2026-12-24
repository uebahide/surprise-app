import type { Screen } from "./screen";

/** 埋め込むギフトカード（カフェのチケット、Amazon ギフトカード、手作りチケットなど） */
export type GiftCard = {
  id: string;
  brand: string;
  amount: string;
  code: string;
  pin: string;
  url: string;
  image: string; // バーコードや eギフトのスクショ (data URL)
  ticket?: boolean;
  style?: string; // QRチケットのデザイン（lib/ticketStyles） // QRチケット：開けると受け取る人の「わたしのチケット」に入り、会ったときに QR を読んで使う
};

/** 1日分のギフト（surprise.gifts の1行） */
export type Gift = {
  id: string;
  calendar_id: string;
  date: string; // YYYY-MM-DD
  emoji: string;
  title: string;
  message: string;
  cards: GiftCard[];
  opened_at: string | null; // 入ったらもう変更できない
  active: boolean; // false の日は受け取る人のカレンダーに出ない
  reveal?: Reveal; // 開け方の演出
  effect?: Effect; // 開いた瞬間に降らせるもの
  quiz?: Quiz | null; // reveal が quiz のときの合言葉
  photos?: string[]; // 手紙の下に並べる写真 (data URL、6枚まで)
};

/** 開け方：ふつう / こすって削る / 長押しでリボン / 合言葉 / ほかの演出とミニゲーム（components/effects の REVEALS） */
export type Reveal = "" | "scratch" | "ribbon" | "quiz" | "shake" | "envelope" | "key" | "balloon" | "gacha" | "frost" | "memory" | "catch" | "slide" | "timing" | "whack" | "maze" | "numbers" | "simon";
/** 開いた瞬間に降らせるもの：紙吹雪 / 雪 / 金のきらめき / ハート */
export type Effect = "" | "snow" | "sparkle" | "hearts";
/** 合言葉。a（答え）は受け取る人には届かない */
export type Quiz = { q: string; hint: string; a: string[]; after?: boolean }; // after: 演出（ミニゲームなど）のあとに「サンタからのメッセージ」として認証番号を聞く

/** 開けるほど見えてくる写真。pieces は見える順 */
export type Puzzle = { w: number; h: number; cols: number; rows: number; pieces: { i: number; img: string }[] };

/** ひみつの扉の中身 */
export type Secret = { emoji: string; title: string; message: string; cards: GiftCard[]; photos?: string[] };

/** 準備画面のパスワード（ハッシュのみ） */
export type GiftLock = { salt: string; hash: string };

/** カレンダー（surprise.calendars の1行） */
export type Calendar = {
  id: string;
  title: string;
  recipient_name: string;
  color: string;
  timezone: string;
  share_token: string;
  gift_lock: GiftLock | null;
  created_at: string;
  puzzle?: Puzzle | null;
  secret?: Secret | null;
  secret_opened_at?: string | null;
  box_style?: string; // 受け取る人の画面のお菓子箱の見た目（components/box の BOX_STYLES）
  box_pick?: boolean; // 受け取る人が自分で見た目を選べるか
  music?: string; // 受け取る人の画面で流す曲（lib/music の TUNES）。'' はなし
  screen?: Screen; // 受け取る人の画面の設定（降らせるもの・テーマ・ひとこと。lib/screen）
  oshi_id?: string | null; // 推しノートの推し。誕生日・記念日をそこから読む
};

/** 受け取る人に見えるギフト。開けるまで中身は届かない */
export type RecipientGift =
  | { date: string; opened: false; ready: boolean; reveal?: Reveal; quiz?: { q: string; hint: string; after?: boolean } }
  | { date: string; opened: true; opened_at: string; emoji: string; title: string; message: string; cards: GiftCard[]; effect?: Effect; photos?: string[] };

/** 受け取る人に見える写真：開けた扉の割合ぶんのピースだけ */
export type RecipientPuzzle = { w: number; h: number; cols: number; rows: number; total: number; pieces: { i: number; img: string }[] };
export type RecipientSecret =
  | { opened: false; ready: boolean }
  | ({ opened: true; date?: string } & Secret);

export type RecipientCalendar = {
  title: string; recipient_name: string; color: string; today: string; gifts: RecipientGift[];
  puzzle?: RecipientPuzzle; secret?: RecipientSecret; doors_total?: number; doors_opened?: number; box_style?: string; box_pick?: boolean; music?: string; screen?: Screen;
};

/** 受け取る人の「わたしのチケット」（未使用のものだけ） */
export type RecipientTicket = { code: string; name: string; emoji: string; gift_date: string; style?: string };

/** 贈る人が見るチケット（surprise.tickets の1行） */
export type Ticket = RecipientTicket & { id: string; calendar_id: string; card_id: string; used_at: string | null; created_at: string };
