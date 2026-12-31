import { describe, expect, it } from 'vitest';
import { backfillChunk } from '../src/backfill.js';

/** In-memory stand-in for the Devvit context, with a fake mod log. */
function fakeContext(total: number, honorCursor: boolean) {
  const kv = new Map<string, string>();
  const z = new Map<string, Map<string, number>>();
  const start = Date.now() - 60_000;
  const log = Array.from({ length: total }, (_, i) => ({
    id: `ModAction_${i}`,
    type: 'removelink',
    moderatorName: 'mod',
    createdAt: new Date(start - i * 1000),
    target: { id: `t3_${i}`, author: 'user' },
  }));
  const ops = {
    set: async (k: string, v: string) => void kv.set(k, v),
    del: async (...ks: string[]) => ks.forEach((k) => (kv.delete(k), z.delete(k))),
    expire: async () => {},
    zIncrBy: async (k: string, m: string, n: number) => {
      if (!z.has(k)) z.set(k, new Map());
      z.get(k)!.set(m, (z.get(k)!.get(m) ?? 0) + n);
    },
  };
  const context = {
    appName: 'mod-stats',
    settings: { getAll: async () => ({}) },
    redis: {
      ...ops,
      get: async (k: string) => kv.get(k),
      watch: async () => ({ ...ops, multi: async () => {}, exec: async () => [] }),
    },
    reddit: {
      getModerationLog: ({ after, limit }: { after?: string; limit: number }) => {
        const from = after && honorCursor ? log.findIndex((e) => e.id === after) + 1 : 0;
        return { all: async () => log.slice(from, from + limit) };
      },
    },
  } as any;
  const counted = () =>
    [...z].filter(([k]) => k.includes(':actions:'))
      .reduce((sum, [, m]) => sum + (m.get('removelink') ?? 0), 0);
  return { context, counted };
}

async function runAll(context: any): Promise<number> {
  for (let runs = 1; runs <= 50; runs++) {
    if ((await backfillChunk(context, 'sub')).done) return runs;
  }
  throw new Error('backfill never finished');
}

describe('backfillChunk', () => {
  it('imports every entry exactly once across chunks', async () => {
    const { context, counted } = fakeContext(2_500, true);
    await runAll(context);
    expect(counted()).toBe(2_500);
  });
  it('stops at 10,000 entries', async () => {
    const { context, counted } = fakeContext(12_000, true);
    await runAll(context);
    expect(counted()).toBe(10_000);
  });
  it('does not double count if the cursor is ignored', async () => {
    const { context, counted } = fakeContext(5_000, false);
    await runAll(context);
    expect(counted()).toBe(1_000);
  });
  it('is a no-op once finished', async () => {
    const { context, counted } = fakeContext(10, true);
    await runAll(context);
    await backfillChunk(context, 'sub');
    expect(counted()).toBe(10);
  });
});
