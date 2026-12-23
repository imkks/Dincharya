import { describe, expect, it } from 'vitest';
import {
  addJarDeposit, assignmentCounts, defaultTimer, fairnessPick, snapBlockEnd,
  timerDue, timerRemainingSec, withdrawJar,
} from '../domain';
import { seedState } from '../seed';

describe('jar withdraw', () => {
  it('withdraws with a negative ledger entry and clamps at zero', () => {
    const s = seedState();
    const jar = s.jars[0];
    const before = jar.saved;
    expect(withdrawJar(s, jar.id, 100)).toBe(before - 100);
    expect(s.jarDeposits[s.jarDeposits.length-1]?.amount).toBe(-100);
    expect(withdrawJar(s, jar.id, 999999)).toBe(0);
    expect(s.jars[0].saved).toBe(0);
    addJarDeposit(s, jar.id, 50);
    expect(s.jars[0].saved).toBe(50);
  });
});

describe('chore wheel fairness', () => {
  const members = [{ name: 'Ana' }, { name: 'Ben' }, { name: 'Cid' }];
  it('picks the least-assigned member', () => {
    const history = [
      { member: 'Ana', deletedAt: null }, { member: 'Ana', deletedAt: null },
      { member: 'Ben', deletedAt: null },
    ];
    expect(fairnessPick(members, history, () => 0)?.name).toBe('Cid');
    expect(assignmentCounts(members, history)).toEqual([
      { name: 'Ana', count: 2 }, { name: 'Ben', count: 1 }, { name: 'Cid', count: 0 },
    ]);
  });
  it('random tie-break stays within tied members and ignores tombstones', () => {
    const history = [{ member: 'Ana', deletedAt: '2026-01-01' }];
    const picks = new Set([0, 0.4, 0.9].map((r) => fairnessPick(members, history, () => r)?.name));
    expect(picks.size).toBe(3);
    expect(fairnessPick([], [], () => 0)).toBeNull();
  });
});

describe('block resize', () => {
  it('snaps end to 15m, enforces min length, rejects overlap', () => {
    const s = seedState();
    const blocks = s.blocks.filter((b) => b.date === s.date);
    const deep = blocks.find((b) => b.title.startsWith('Deep work'))!;
    expect(snapBlockEnd(blocks, deep.id, deep.end + 7)).toBe(deep.end);
    expect(snapBlockEnd(blocks, deep.id, deep.start + 1)).toBe(deep.start + 15);
    const next = blocks.filter((b) => b.start >= deep.end).sort((a, b) => a.start - b.start)[0];
    if (next) expect(snapBlockEnd(blocks, deep.id, next.end)).toBeNull();
  });
});

describe('focus timer endsAt math', () => {
  it('remaining derives from endsAt, due fires once at zero', () => {
    const t0 = 1_700_000_000_000;
    const timer = { presetMinutes: 25, endsAt: t0 + 25 * 60 * 1000, remainingSec: 25 * 60 };
    expect(timerRemainingSec(timer, t0)).toBe(1500);
    expect(timerRemainingSec(timer, t0 + 60_000)).toBe(1440);
    expect(timerDue(timer, t0 + 25 * 60 * 1000 - 1)).toBe(false);
    expect(timerDue(timer, t0 + 25 * 60 * 1000)).toBe(true);
    expect(timerRemainingSec(defaultTimer(), t0)).toBe(1500);
    expect(timerDue(defaultTimer(), t0 + 999999)).toBe(false);
  });
});
