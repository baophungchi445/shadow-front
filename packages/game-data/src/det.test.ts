import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { atan2, cos, halved, hypot, sin } from './det';

describe('deterministic mathematics', () => {
  it('agrees with the built-in functions', () => {
    for (let i = -4000; i <= 4000; i++) {
      const a = i * 0.01237;
      expect(sin(a)).toBeCloseTo(Math.sin(a), 13);
      expect(cos(a)).toBeCloseTo(Math.cos(a), 13);
      const y = Math.sin(i) * 40;
      const x = Math.cos(i * 1.7) * 40;
      expect(atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 13);
      expect(hypot(x, y)).toBeCloseTo(Math.hypot(x, y), 12);
    }
    for (const [y, x] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1]])
      expect(atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 14);
    for (const x of [0, 0.01, 0.5, 1, 2.75, 9.9]) expect(halved(x)).toBeCloseTo(0.5 ** x, 14);
  });

  it('is what the simulation uses', () => {
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.ts') && !/\.(test|sim)\.ts$/.test(p))
          readFileSync(p, 'utf8').split('\n').forEach((l, i) => {
            if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
            l = l.replace(/\/\*.*?\*\//g, '');
            if (/Math\.(a?sinh?|a?cosh?|a?tanh?|atan2|hypot|pow|exp|expm1|log\w*|cbrt|random)\(|\*\* ?[\w.(]/.test(l))
              bad.push(`${p}:${i + 1} ${l.trim()}`);
          });
      }
    };
    for (const pkg of ['game-data', 'game-core', 'game-ai']) walk(join(__dirname, '../..', pkg, 'src'));
    expect(bad).toEqual([]);
  });
});
