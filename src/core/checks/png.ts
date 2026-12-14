import { inflateSync } from "node:zlib";

/**
 * A minimal PNG reader for the visual diff (D-096): 8-bit grayscale, gray+alpha, RGB, RGBA or palette images, not
 * interlaced, which is what screenshot tools write. Returns RGBA pixels, or null for anything else.
 */
export interface Image {
  width: number;
  height: number;
  /** RGBA, row by row. */
  data: Uint8Array;
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export function decodePng(buf: Uint8Array): Image | null {
  if (buf.length < 8 || SIGNATURE.some((b, i) => buf[i] !== b)) return null;
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let width = 0, height = 0, depth = 0, color = 0, interlace = 0;
  let palette: Uint8Array | null = null, alpha: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  for (let at = 8; at + 8 <= buf.length;) {
    const len = view.getUint32(at), type = String.fromCharCode(...buf.subarray(at + 4, at + 8)), body = buf.subarray(at + 8, at + 8 + len);
    if (type === "IHDR") { width = view.getUint32(at + 8); height = view.getUint32(at + 12); depth = body[8]!; color = body[9]!; interlace = body[12]!; }
    else if (type === "PLTE") palette = body;
    else if (type === "tRNS") alpha = body;
    else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
    at += 12 + len;
  }
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[color];
  if (!width || !height || depth !== 8 || interlace !== 0 || !channels) return null;
  let raw: Uint8Array;
  try {
    raw = inflateSync(Buffer.concat(idat));
  } catch {
    return null;
  }
  const stride = width * channels, rows = new Uint8Array(stride * height);
  for (let y = 0, src = 0; y < height; y++) {
    const filter = raw[src++]!, row = y * stride, prev = row - stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? rows[row + x - channels]! : 0, b = y ? rows[prev + x]! : 0, c = x >= channels && y ? rows[prev + x - channels]! : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : filter === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      rows[row + x] = (raw[src++]! + pred) & 255;
    }
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = i * channels, d = i * 4;
    if (color === 3) {
      const k = rows[s]!;
      data[d] = palette?.[k * 3] ?? 0; data[d + 1] = palette?.[k * 3 + 1] ?? 0; data[d + 2] = palette?.[k * 3 + 2] ?? 0; data[d + 3] = alpha?.[k] ?? 255;
    } else if (channels <= 2) {
      data[d] = data[d + 1] = data[d + 2] = rows[s]!; data[d + 3] = channels === 2 ? rows[s + 1]! : 255;
    } else {
      data[d] = rows[s]!; data[d + 1] = rows[s + 1]!; data[d + 2] = rows[s + 2]!; data[d + 3] = channels === 4 ? rows[s + 3]! : 255;
    }
  }
  return { width, height, data };
}

/** The image as a grid of average colors (alpha blended on white), `cols` wide and as tall as the aspect gives. */
function grid(img: Image, cols: number, rowsWanted: number): Float64Array {
  const out = new Float64Array(cols * rowsWanted * 3), counts = new Float64Array(cols * rowsWanted);
  for (let y = 0; y < img.height; y++) {
    const gy = Math.min(rowsWanted - 1, Math.floor((y * rowsWanted) / img.height));
    for (let x = 0; x < img.width; x++) {
      const gx = Math.min(cols - 1, Math.floor((x * cols) / img.width)), i = (y * img.width + x) * 4, cell = gy * cols + gx, a = img.data[i + 3]! / 255;
      for (let ch = 0; ch < 3; ch++) out[cell * 3 + ch]! += img.data[i + ch]! * a + 255 * (1 - a);
      counts[cell]!++;
    }
  }
  for (let c = 0; c < counts.length; c++) for (let ch = 0; ch < 3; ch++) out[c * 3 + ch] = out[c * 3 + ch]! / Math.max(1, counts[c]!);
  return out;
}

/**
 * How alike a screenshot is to its design image, 0–100 (D-096): both are reduced to a 48-column grid of average colors
 * at the design's aspect, so device size, scale and small anti-aliasing do not count; a cell differs when its colors
 * are more than 10% apart. Advisory, like the plan says, until it proves accurate.
 */
export function similarity(design: Image, shot: Image): { score: number; differingCells: number; cells: number; aspectDelta: number } {
  const cols = 48, rows = Math.max(8, Math.round((cols * design.height) / design.width));
  const a = grid(design, cols, rows), b = grid(shot, cols, rows);
  let differing = 0;
  for (let c = 0; c < cols * rows; c++) {
    const d = (Math.abs(a[c * 3]! - b[c * 3]!) + Math.abs(a[c * 3 + 1]! - b[c * 3 + 1]!) + Math.abs(a[c * 3 + 2]! - b[c * 3 + 2]!)) / (3 * 255);
    if (d > 0.1) differing++;
  }
  const aspectDelta = Math.abs(design.width / design.height - shot.width / shot.height) / (design.width / design.height);
  return { score: Math.round((1 - differing / (cols * rows)) * 1000) / 10, differingCells: differing, cells: cols * rows, aspectDelta: Math.round(aspectDelta * 100) / 100 };
}
