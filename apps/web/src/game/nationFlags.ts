import type { NationId } from '@shadow-front/shared-types';

/** National flags as SVG (3:2), used by the menus and as the cloth of the flags in the 3D battle. */

/** Five-pointed star, point at `turn` degrees from straight up. */
function star(cx: number, cy: number, r: number, fill: string, turn = 0): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = ((i * 36 - 90 + turn) * Math.PI) / 180;
    const q = i % 2 ? r * 0.382 : r;
    return `${(cx + Math.cos(a) * q).toFixed(2)},${(cy + Math.sin(a) * q).toFixed(2)}`;
  });
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}
const rect = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

const W = 180;
const H = 120;

function usa(): string {
  let s = rect(0, 0, W, H, '#fff');
  for (let i = 0; i < 13; i += 2) s += rect(0, (i * H) / 13, W, H / 13, '#B22234');
  const cw = W * 0.4;
  const ch = (H * 7) / 13;
  s += rect(0, 0, cw, ch, '#3C3B6E');
  for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) s += star((cw / 12) * (1 + c * 2 + (r % 2)), (ch / 10) * (r + 1), 3.4, '#fff');
  return s;
}

function china(): string {
  // Small stars point one tip at the centre of the large one.
  const u = 6;
  let s = rect(0, 0, W, H, '#EE1C25') + star(5 * u, 5 * u, 3 * u, '#FFFF00');
  for (const [x, y] of [[10, 2], [12, 4], [12, 7], [10, 9]]) s += star(x * u, y * u, u, '#FFFF00', (Math.atan2(5 - y, 5 - x) * 180) / Math.PI + 90);
  return s;
}

function uk(): string {
  const line = (a: string, w: number, c: string, clip = '') => `<path d="${a}" stroke="${c}" stroke-width="${w}"${clip} fill="none"/>`;
  const diag = `M0 0L${W} ${H}M${W} 0L0 ${H}`;
  // Red diagonals sit off-centre: they are cut to the pinwheel quarters.
  const clip = `<clipPath id="p"><path d="M90 60H180V120zM90 60V120H0zM90 60H0V0zM90 60V0H180z"/></clipPath>`;
  return clip + rect(0, 0, W, H, '#012169') + line(diag, 24, '#fff') + line(diag, 16, '#C8102E', ' clip-path="url(#p)"') + line('M90 0V120M0 60H180', 40, '#fff') + line('M90 0V120M0 60H180', 24, '#C8102E');
}

const ART: Record<NationId, string> = {
  usa: usa(),
  russia: rect(0, 0, W, 40, '#fff') + rect(0, 40, W, 40, '#0039A6') + rect(0, 80, W, 40, '#D52B1E'),
  china: china(),
  uk: uk(),
  france: rect(0, 0, 60, H, '#000091') + rect(60, 0, 60, H, '#fff') + rect(120, 0, 60, H, '#E1000F'),
  vietnam: rect(0, 0, W, H, '#DA251D') + star(90, 60 + 2, 36, '#FFFF00'),
};

export const flagUrl = (n: NationId): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="240" viewBox="0 0 ${W} ${H}">${ART[n]}</svg>`)}`;
