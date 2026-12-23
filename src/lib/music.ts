/**
 * 受け取る人の画面で流す曲。どれも著作権の切れた定番のクリスマスソングで、
 * 音のファイルは持たず、Web Audio でオルゴール風に鳴らす。
 * 音符は [音名, 拍]。音名が "-" は休み。
 */
type Note = [string, number];
/** 1オクターブ上（2番をオルゴールの高い音で） */
function up(n: string) { return n === "-" ? n : n.replace(/\d$/, (d) => String(+d + 1)); }
export type Tune = { id: string; name: string; bpm: number; notes: Note[] };

// ジングルベル（G）：1番の歌 →「ジングルベル」のサビ → 2番の歌 → サビ
const JV: Note[] = [
  ["D4", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["D4", 3], ["D4", 0.5], ["D4", 0.5],
  ["D4", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["E4", 4],
  ["E4", 1], ["C5", 1], ["B4", 1], ["A4", 1], ["F#4", 4],
  ["D5", 1], ["D5", 1], ["C5", 1], ["A4", 1], ["B4", 4],
  ["D4", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["D4", 4],
  ["D4", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["E4", 3], ["E4", 1],
  ["E4", 1], ["C5", 1], ["B4", 1], ["A4", 1], ["D5", 1], ["D5", 1], ["D5", 1], ["D5", 1],
  ["E5", 1], ["D5", 1], ["C5", 1], ["A4", 1], ["G4", 2], ["D5", 2],
];
const J1: Note[] = [["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["B4", 1], ["B4", 2], ["B4", 1], ["D5", 1], ["G4", 1.5], ["A4", 0.5], ["B4", 4]];
const J2: Note[] = [["C5", 1], ["C5", 1], ["C5", 1.5], ["C5", 0.5], ["C5", 1], ["B4", 1], ["B4", 1], ["B4", 0.5], ["B4", 0.5]];
const JC: Note[] = [...J1, ...J2, ["B4", 1], ["A4", 1], ["A4", 1], ["B4", 1], ["A4", 2], ["D5", 2], ...J1, ...J2, ["D5", 1], ["D5", 1], ["C5", 1], ["A4", 1], ["G4", 4]];

// We Wish You a Merry Christmas（G・3拍子）：サビ → Good tidings → サビ → Figgy pudding → サビ
const WA: Note[] = [
  ["D4", 1], ["G4", 1], ["G4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F#4", 0.5], ["E4", 1], ["E4", 1], ["E4", 1],
  ["A4", 1], ["A4", 0.5], ["B4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F#4", 1], ["D4", 1], ["D4", 1],
  ["B4", 1], ["B4", 0.5], ["C5", 0.5], ["B4", 0.5], ["A4", 0.5], ["G4", 1], ["E4", 1], ["D4", 0.5], ["D4", 0.5],
  ["E4", 1], ["A4", 1], ["F#4", 1], ["G4", 2],
];
const WB: Note[] = [
  ["D4", 1], ["G4", 1], ["G4", 1], ["G4", 1], ["F#4", 2], ["F#4", 1], ["G4", 1], ["F#4", 1], ["E4", 1], ["D4", 2],
  ["A4", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["D5", 1], ["D4", 1], ["D4", 0.5], ["D4", 0.5], ["E4", 1], ["A4", 1], ["F#4", 1], ["G4", 2],
];
// 「Now bring us some figgy pudding」：上のメロディを少し高く
const WC: Note[] = [
  ["D4", 1], ["G4", 1], ["G4", 1], ["G4", 1], ["F#4", 1], ["F#4", 1], ["F#4", 1], ["G4", 1], ["F#4", 1], ["E4", 1], ["D4", 2],
  ["A4", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["D5", 1], ["D4", 1], ["D4", 0.5], ["D4", 0.5], ["E4", 1], ["A4", 1], ["F#4", 1], ["G4", 2],
];

export const TUNES: Tune[] = [
  { id: "jingle", name: "ジングルベル", bpm: 168, notes: [...JV, ...JC, ...JV, ...JC] },
  {
    // 1番 → 2番（同じメロディを1オクターブ上のオルゴールで）
    id: "silent", name: "きよしこの夜", bpm: 132,
    notes: (() => {
      const v: Note[] = [
        ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
        ["D5", 2], ["D5", 1], ["B4", 3], ["C5", 2], ["C5", 1], ["G4", 3],
        ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
        ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
        ["D5", 2], ["D5", 1], ["F5", 1.5], ["D5", 0.5], ["B4", 1], ["C5", 3], ["E5", 3],
        ["C5", 1], ["G4", 1], ["E4", 1], ["G4", 1.5], ["F4", 0.5], ["D4", 1], ["C4", 6],
      ];
      return [...v, ["-", 3], ...v.map(([n, b]) => [up(n), b] as Note)];
    })(),
  },
  {
    // 1番 → 2番（2番は1オクターブ上）
    id: "joy", name: "もろびとこぞりて", bpm: 112,
    notes: (() => {
      const v: Note[] = [
        ["D5", 2], ["C#5", 1.5], ["B4", 0.5], ["A4", 3], ["G4", 1], ["F#4", 2], ["E4", 2], ["D4", 3],
        ["A4", 1], ["B4", 3], ["B4", 1], ["C#5", 3], ["C#5", 1], ["D5", 4],
        ["D5", 1], ["D5", 1], ["C#5", 1], ["B4", 1], ["A4", 1], ["A4", 1.5], ["G4", 0.5], ["F#4", 1],
        ["D5", 1], ["D5", 1], ["C#5", 1], ["B4", 1], ["A4", 1], ["A4", 1.5], ["G4", 0.5], ["F#4", 1],
        ["F#4", 1], ["F#4", 1], ["F#4", 1], ["F#4", 1], ["F#4", 0.5], ["G4", 0.5], ["A4", 3],
        ["G4", 0.5], ["F#4", 0.5], ["E4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["F#4", 0.5], ["G4", 3],
        ["F#4", 0.5], ["E4", 0.5], ["D4", 1], ["D5", 2], ["B4", 1], ["A4", 1.5], ["G4", 0.5], ["F#4", 1], ["G4", 1], ["F#4", 2], ["E4", 2], ["D4", 4],
      ];
      return [...v, ["-", 2], ...v.map(([n, b]) => [up(n), b] as Note)];
    })(),
  },
  { id: "wish", name: "We Wish You a Merry Christmas", bpm: 150, notes: [...WA, ...WB, ...WA, ...WC, ...WA, ["-", 1]] },
];

export const tuneOf = (id?: string | null) => TUNES.find((t) => t.id === id) ?? null;

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(name: string) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return 0;
  const n = SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (+m[3] + 1) * 12; // MIDI 番号
  return 440 * 2 ** ((n - 69) / 12);
}

/** オルゴールの1音：基音＋2倍音、すぐ立ち上がってゆっくり消える */
function chime(ctx: AudioContext, out: AudioNode, f: number, at: number, len: number) {
  const g = ctx.createGain();
  const decay = Math.min(1.8, Math.max(0.6, len * 1.6));
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.5, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  g.connect(out);
  for (const [mul, vol, type] of [[1, 1, "sine"], [2, 0.32, "sine"], [4, 0.08, "triangle"]] as const) {
    const o = ctx.createOscillator();
    const v = ctx.createGain();
    o.type = type;
    o.frequency.value = f * mul;
    v.gain.value = vol;
    o.connect(v).connect(g);
    o.start(at);
    o.stop(at + decay + 0.05);
  }
}

/**
 * iPhone は消音スイッチ（マナーモード）が入っていると Web Audio の音を出さない。
 * iOS 17 以降は audioSession を playback にすれば鳴る。それより前の iOS には、
 * 無音の <audio> を一緒に流しておくと Web Audio も「再生」扱いになって鳴る。
 */
let silent: HTMLAudioElement | null = null;
function silentWav() {
  // 0.5 秒・8kHz・8bit の無音 WAV
  const n = 4000, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}
function unlockSilentMode(on: boolean) {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) { try { nav.audioSession.type = on ? "playback" : "auto"; } catch {} return; }
  if (!/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) || !("ontouchend" in document)) return;
  if (on) {
    if (!silent) { silent = new Audio(silentWav()); silent.loop = true; silent.setAttribute("playsinline", ""); }
    void silent.play().catch(() => {});
  } else silent?.pause();
}

/** 曲をくり返し鳴らすプレーヤー。start は必ずタップの中で呼ぶ（iPhone の決まり） */
export class MusicBox {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private i = 0;
  private next = 0;
  constructor(private tune: Tune, private volume = 0.22) {}

  get playing() { return !!this.timer; }

  start() {
    if (this.timer) return;
    unlockSilentMode(true); // タップの中で呼ぶ必要があるので、いちばん最初に
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      // やわらかい響き（短いエコー）
      const d = this.ctx.createDelay();
      const fb = this.ctx.createGain();
      d.delayTime.value = 0.22;
      fb.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
      this.master.connect(d).connect(fb).connect(d);
      fb.connect(this.ctx.destination);
    }
    void this.ctx.resume();
    this.i = 0;
    this.next = this.ctx.currentTime + 0.1;
    const beat = 60 / this.tune.bpm;
    const tick = () => {
      const ctx = this.ctx!;
      while (this.next < ctx.currentTime + 0.4) {
        if (this.i >= this.tune.notes.length) { this.i = 0; this.next += beat * 3; continue; } // 1周したら少し休む
        const [n, b] = this.tune.notes[this.i++];
        const f = n === "-" ? 0 : freq(n);
        if (f) chime(ctx, this.master!, f, this.next, b * beat);
        this.next += b * beat;
      }
    };
    tick();
    this.timer = setInterval(tick, 120);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    unlockSilentMode(false);
    void this.ctx?.suspend();
  }

  close() {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
