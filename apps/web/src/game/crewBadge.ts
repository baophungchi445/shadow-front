const W = 168;
const H = 60;

/** Sign over a bunker or transport: a soldier and "inside / seats". Grey when nobody is in there. */
export function drawCrewBadge(ctx: CanvasRenderingContext2D, count: number, capacity: number): void {
  const color = count === 0 ? '#9aa3a8' : count >= capacity ? '#ffd34d' : '#9cf06a';
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(11,14,17,0.82)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(3, 3, W - 6, H - 6, 9);
  ctx.fill();
  ctx.stroke();
  // Helmet, face and shoulders.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(34, 24, 12, Math.PI, 0);
  ctx.rect(19, 23, 30, 4);
  ctx.rect(27, 27, 14, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(18, 37, 32, 15, [9, 9, 0, 0]);
  ctx.fill();
  ctx.font = '700 40px Rajdhani, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(`${count}/${capacity}`, 107, 33);
}

export function crewCanvas(count: number, capacity: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  drawCrewBadge(cv.getContext('2d')!, count, capacity);
  return cv;
}

export const CREW_ASPECT = W / H;
