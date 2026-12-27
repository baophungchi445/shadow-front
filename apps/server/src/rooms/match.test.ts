import { describe, expect, it } from 'vitest';
import { MatchHost } from './match';

const match = () => {
  const m = new MatchHost('m', 1, ['a', 'b'], 0);
  m.setLoaded(0);
  m.setLoaded(1);
  return m;
};

describe('MatchHost', () => {
  it('starts when everyone has loaded, or without the ones who take too long', () => {
    const m = new MatchHost('m', 1, ['a', 'b'], 0);
    m.setLoaded(0);
    expect(m.run([0, 1], 5000)).toEqual([]);
    m.setLoaded(1);
    expect(m.run([0, 1], 6000)).toHaveLength(1);
    const late = new MatchHost('m', 1, ['a', 'b'], 0);
    late.setLoaded(0);
    expect(late.run([0, 1], 59_000)).toEqual([]);
    expect(late.run([0, 1], 60_000)).toHaveLength(1);
  });

  it('keeps ten turns a second and does not race after a stall', () => {
    const m = match();
    let n = 0;
    for (let t = 0; t < 10_000; t += 33) n += m.run([0, 1], t).length;
    expect(n).toBe(100);
    expect(m.run([0, 1], 60_000)).toHaveLength(1);
    expect(m.run([0, 1], 60_100)).toHaveLength(1);
  });

  it('refuses what is no order and limits the rest', () => {
    const m = match();
    m.run([0, 1], 0);
    const bad = [
      null, 5, [], {}, { type: 'seat', ai: true }, { type: 'toString' }, { type: 'stop', units: ['x'] },
      { type: 'move', x: { a: 1 } }, { type: 'move', units: new Array(2000).fill(1) }, { type: 'build', building: 'x'.repeat(99) },
    ];
    expect(m.give(0, bad, 0)).toBe(0);
    expect(m.give(0, 'move', 0)).toBe(0);
    const many = new Array(1000).fill({ type: 'stop', units: [1] });
    expect(m.give(0, many, 0)).toBe(400);
    expect(m.give(0, many, 500)).toBe(0);
    expect(m.give(1, many, 500)).toBe(400);
    expect(m.give(0, many, 1000)).toBe(400);
  });

  it('notices machines that do not agree, once', () => {
    const m = match();
    m.run([0, 1], 0);
    expect(m.setHash(0, 0, 5)).toBe(false);
    expect(m.setHash(1, 0, 5)).toBe(false);
    m.run([0, 1], 100);
    m.setHash(0, 1, 5);
    expect(m.setHash(1, 1, 6)).toBe(true);
    expect(m.setHash(1, 1, 7)).toBe(false);
  });
});
