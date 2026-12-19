import type { Puzzle } from "./types";

/** 写真の縦横比に近く、n マス以上になる分け方（扉1つで少なくとも1ピース見えるように） */
export function gridFor(n: number, w: number, h: number) {
  const need = Math.max(4, Math.min(n, 40));
  let best = { cols: 2, rows: 2, score: Infinity };
  for (let cols = 2; cols <= 8; cols++) {
    const rows = Math.max(2, Math.ceil(need / cols));
    const cell = (w / cols) / (h / rows); // 1 に近いほど正方形
    const score = Math.abs(Math.log(cell)) * 2 + (cols * rows - need) * 0.15;
    if (score < best.score) best = { cols, rows, score };
  }
  return { cols: best.cols, rows: best.rows };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => resolve(img);
      img.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
}

/** 写真をマスに切り分け、見える順をばらばらにする。ピースごとに別の画像なので、まだ見えていない部分は届かない */
export async function makePuzzle(file: File, doors: number, max = 960): Promise<Puzzle> {
  const img = await loadImage(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * k);
  const h = Math.round(img.height * k);
  const { cols, rows } = gridFor(doors, w, h);
  const pieces: Puzzle["pieces"] = [];
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const x0 = Math.round((q * w) / cols), x1 = Math.round(((q + 1) * w) / cols);
      const y0 = Math.round((r * h) / rows), y1 = Math.round(((r + 1) * h) / rows);
      c.width = x1 - x0;
      c.height = y1 - y0;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, x0 / k, y0 / k, (x1 - x0) / k, (y1 - y0) / k, 0, 0, c.width, c.height);
      pieces.push({ i: r * cols + q, img: c.toDataURL("image/jpeg", 0.84) });
    }
  }
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  return { w, h, cols, rows, pieces };
}
