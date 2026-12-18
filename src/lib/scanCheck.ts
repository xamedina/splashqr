import jsQR from 'jsqr';

/** The sizes, in pixels across, that the check reads the finished code at. These are about the sizes
 *  a phone camera sees a printed code at. The decoder misreads some clean, very large images of
 *  rounded and dot styles that phones read fine, so the full 1024 px download isn't one of them. */
export const CHECK_SIZES = [512, 384, 256] as const;

export type ScanCheck =
  | { state: 'checking' }
  | { state: 'ok' }
  /** failed lists what didn't read: a size, or 'blur' for the softened copy. */
  | { state: 'fail'; failed: (number | 'blur')[] }
  /** The browser wouldn't let the page read its own drawing (a picture from another site). */
  | { state: 'unknown' };

type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

const browserCanvas: MakeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Copy the drawing at a new width, smoothing as it shrinks, the way a photo of a small print would. */
function resized(src: HTMLCanvasElement, w: number, make: MakeCanvas): ImageData {
  const h = Math.round(src.height * w / src.width);
  const c = make(w, h);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/** A box blur run twice, close to a soft camera focus. Radius is in pixels. Works in every browser,
 *  unlike the canvas filter property, which Safari doesn't support. */
export function blurred(im: ImageData, r: number): ImageData {
  const { width: w, height: h } = im;
  const a = new Float32Array(im.data);
  const b = new Float32Array(a.length);
  const pass = (src: Float32Array, dst: Float32Array, horizontal: boolean) => {
    const n = 2 * r + 1;
    const lines = horizontal ? h : w, len = horizontal ? w : h;
    for (let line = 0; line < lines; line++) {
      for (let ch = 0; ch < 3; ch++) {
        const at = (i: number) => {
          const k = Math.min(len - 1, Math.max(0, i));
          return (horizontal ? line * w + k : k * w + line) * 4 + ch;
        };
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += src[at(i)];
        for (let i = 0; i < len; i++) {
          dst[(horizontal ? line * w + i : i * w + line) * 4 + ch] = sum / n;
          sum += src[at(i + r + 1)] - src[at(i - r)];
        }
      }
    }
  };
  for (let round = 0; round < 2; round++) { pass(a, b, true); pass(b, a, false); }
  const out = new Uint8ClampedArray(im.data.length);
  for (let i = 0; i < out.length; i++) out[i] = (i & 3) === 3 ? 255 : a[i];
  return { data: out, width: w, height: h, colorSpace: 'srgb' } as ImageData;
}

const decodes = (im: ImageData, text: string) => {
  const r = jsQR(im.data, im.width, im.height, { inversionAttempts: 'attemptBoth' });
  return !!r && r.data === text;
};

/** A camera never sees perfectly sharp edges, and the decoder reads round dots better once their
 *  edges are a touch soft, so a code counts as read if either the sharp or a lightly softened copy reads. */
const reads = (im: ImageData, text: string) => decodes(im, text) || decodes(blurred(im, 1), text);

/**
 * Read a finished code back with a QR decoder at 512, 384 and 256 px, and a softened copy at
 * 512 px, and say whether each one gives back exactly the text the code should hold.
 * `source` is the code drawn at download size (1024 px across).
 */
export function checkScan(source: HTMLCanvasElement, text: string, make: MakeCanvas = browserCanvas): ScanCheck {
  const failed: (number | 'blur')[] = [];
  try {
    for (const size of CHECK_SIZES) {
      const im = resized(source, size, make);
      if (!reads(im, text)) failed.push(size);
      if (size === 512 && !decodes(blurred(im, 2), text)) failed.push('blur');
    }
  } catch {
    return { state: 'unknown' };
  }
  return failed.length ? { state: 'fail', failed } : { state: 'ok' };
}

/** WCAG contrast ratio between two #rrggbb colors, from 1 (same) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** The first change to try when a code doesn't pass, in plain words for the builder. */
export function scanFix(q: { bg: string; fg: string; eye: string; logo: boolean; art?: { dot: number; fade: number } | null },
  opts: { longStatic: boolean }): string {
  const hex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
  if (hex(q.eye) && hex(q.bg) && contrast(q.eye, q.bg) < 2.5) return 'Try darker corner squares, so they stand out from the background.';
  if (hex(q.fg) && hex(q.bg) && contrast(q.fg, q.bg) < 2.5) return 'Try darker dots or a lighter background.';
  if (q.art && q.art.dot < 0.5) return 'Try bigger dots, or turn up Soften the picture.';
  if (q.art) return 'Try turning up Soften the picture.';
  if (opts.longStatic) return 'Try a dynamic code. Its short link makes a simpler code that’s easier to read.';
  if (q.logo) return 'Try turning off the logo.';
  return 'Try the square dot style or darker colors.';
}
