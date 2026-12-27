/**
 * Mathematics with the same result in every browser (v0.30, online play).
 *
 * All players of an online match run the simulation on their own machine, so it must come out equal to the last bit.
 * `+ - * /` and `Math.sqrt` are exact by standard; `Math.sin`, `cos`, `atan2`, `hypot` and `pow` may differ between
 * browsers. Simulation code (game-data, game-core, game-ai) uses these instead; `det.test.ts` watches over it.
 */

const HALF_PI = Math.PI / 2;
/** π/2 in two parts, for an exact reduction of the angle. */
const PIO2_HI = 1.57079632673412561417;
const PIO2_LO = 6.07710050650619224932e-11;

export function hypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

/** sin on [-π/4, π/4] (polynomials of fdlibm). */
function kSin(x: number): number {
  const z = x * x;
  return (
    x +
    x * z * (-1.66666666666666324348e-1 +
      z * (8.33333333332248946124e-3 +
        z * (-1.98412698298579493134e-4 +
          z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))))
  );
}

function kCos(x: number): number {
  const z = x * x;
  return (
    1 - z / 2 +
    z * z * (4.16666666666666019037e-2 +
      z * (-1.38888888888741095749e-3 +
        z * (2.48015872894767294178e-5 +
          z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))))
  );
}

/** sin(x + quarter·π/2). */
function wave(x: number, quarter: number): number {
  const n = Math.round(x / HALF_PI);
  const r = x - n * PIO2_HI - n * PIO2_LO;
  switch ((((n + quarter) % 4) + 4) % 4) {
    case 0:
      return kSin(r);
    case 1:
      return kCos(r);
    case 2:
      return -kSin(r);
    default:
      return -kCos(r);
  }
}

export const sin = (x: number): number => wave(x, 0);
export const cos = (x: number): number => wave(x, 1);

/** atan on [0, 1]. */
function kAtan(x: number): number {
  // Below tan(π/8) the series is short; above it the angle is measured from π/4.
  if (x > 0.41421356237309503) return Math.PI / 4 + kAtan((x - 1) / (x + 1));
  const z = x * x;
  return (
    x -
    x * z * (3.33333333333329318027e-1 +
      z * (-1.99999999998764832476e-1 +
        z * (1.42857142725034663711e-1 +
          z * (-1.11111104054623557880e-1 +
            z * (9.09088713343650656196e-2 +
              z * (-7.69187620504482999495e-2 +
                z * (6.66107313738753120669e-2 +
                  z * (-5.83357013379057348645e-2 +
                    z * (4.97687799461593236017e-2 + z * (-3.65315727442169155270e-2 + z * 1.62858201153657823623e-2))))))))))
  );
}

export function atan2(y: number, x: number): number {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax === 0 && ay === 0) return 0;
  let a = ay <= ax ? kAtan(ay / ax) : HALF_PI - kAtan(ax / ay);
  if (x < 0) a = Math.PI - a;
  return y < 0 ? -a : a;
}

/** 0.5 ** x for x ≥ 0. */
export function halved(x: number): number {
  const n = Math.floor(x);
  let r = 1;
  for (let i = 0; i < n; i++) r /= 2;
  // The rest is < 1: the exponential series is exact to the last digits after 20 terms.
  const e = -(x - n) * Math.LN2;
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 20; i++) {
    term *= e / i;
    sum += term;
  }
  return r * sum;
}
