import type { RedisClient, TriggerContext } from '@devvit/public-api';
import { PER_DAY_TTL_SECONDS, REDIS_PREFIX } from './constants.js';
import { monthKey } from './time.js';

// ── Key builders ── all stats live in sorted sets (no key scanning needed)

// Monthly sets (kept for the lifetime of the install)
export const keyLeaderboard = (year: number, month: number) =>
  `${REDIS_PREFIX}:leaderboard:${monthKey(year, month)}`;
export const keyActionCounts = (year: number, month: number) =>
  `${REDIS_PREFIX}:actions:${monthKey(year, month)}`;
/** Members are two-digit days of the month. */
export const keyDailyCounts = (year: number, month: number) =>
  `${REDIS_PREFIX}:daily:${monthKey(year, month)}`;
export const keyTargetCounts = (year: number, month: number) =>
  `${REDIS_PREFIX}:targets:${monthKey(year, month)}`;

// Per-day sets (expire after PER_DAY_TTL_SECONDS; used by the weekly digest)
export const keyDayMods = (dateKey: string) => `${REDIS_PREFIX}:daymods:${dateKey}`;
export const keyDayActions = (dateKey: string) => `${REDIS_PREFIX}:dayactions:${dateKey}`;

export const keyDedup = (actionId: string) => `${REDIS_PREFIX}:dedup:${actionId}`;
export const keyTrackingSince = () => `${REDIS_PREFIX}:tracking_since`;
export const keyBackfillDone = (subreddit: string) => `${REDIS_PREFIX}:backfill_done:${subreddit}`;
export const keyBackfillState = (subreddit: string) => `${REDIS_PREFIX}:backfill_state:${subreddit}`;
export const keyArchivedMonths = () => `${REDIS_PREFIX}:archived_months`;
export const keyWikiPerm = (page: string) => `${REDIS_PREFIX}:wikiperm:${page}`;

/** Top N members of a sorted set, highest score first. */
export async function getTopMembers(
  redis: RedisClient,
  key: string,
  count: number = 10
): Promise<{ member: string; score: number }[]> {
  return await redis.zRange(key, 0, count - 1, { by: 'rank', reverse: true });
}

/** Every member of a sorted set, highest score first. */
export async function getAllMembers(
  redis: RedisClient,
  key: string
): Promise<{ member: string; score: number }[]> {
  return await redis.zRange(key, 0, -1, { by: 'rank', reverse: true });
}

export async function resolveSubredditName(context: TriggerContext): Promise<string> {
  if (context.subredditName) return context.subredditName;
  return (await context.reddit.getCurrentSubreddit()).name;
}

type TxClient = Awaited<ReturnType<RedisClient['watch']>>;

/**
 * Accumulates sorted-set increments in memory, then writes them all in one
 * Redis transaction. Either every counter moves or none do.
 */
export class Tally {
  private counts = new Map<string, Map<string, number>>();
  private expiring = new Set<string>();

  get size(): number {
    return this.counts.size;
  }

  add(key: string, member: string, amount: number = 1, expires: boolean = false): void {
    let members = this.counts.get(key);
    if (!members) {
      members = new Map();
      this.counts.set(key, members);
    }
    members.set(member, (members.get(member) ?? 0) + amount);
    if (expires) this.expiring.add(key);
  }

  /** Record one mod action across every stat it feeds. */
  addAction(a: {
    actionType: string;
    moderator: string;
    target: string;
    local: { year: number; month: number; day: string; dateKey: string };
    excludedMods: ReadonlySet<string>;
    countsTarget: boolean;
  }): void {
    const { year, month, day, dateKey } = a.local;
    this.add(keyActionCounts(year, month), a.actionType);
    this.add(keyDailyCounts(year, month), day);
    this.add(keyDayActions(dateKey), a.actionType, 1, true);
    if (a.moderator && !a.excludedMods.has(a.moderator.toLowerCase())) {
      this.add(keyLeaderboard(year, month), a.moderator);
      this.add(keyDayMods(dateKey), a.moderator, 1, true);
    }
    if (a.countsTarget && a.target) {
      this.add(keyTargetCounts(year, month), a.target);
    }
  }

  /**
   * Write everything atomically. `watchKey` is watched so a concurrent writer
   * touching it aborts this transaction. `extra` can queue more commands
   * (e.g. saving a cursor) into the same transaction.
   */
  async commit(
    redis: RedisClient,
    watchKey: string,
    extra?: (txn: TxClient) => Promise<void>
  ): Promise<void> {
    const txn = await redis.watch(watchKey);
    await txn.multi();
    for (const [key, members] of this.counts) {
      for (const [member, amount] of members) {
        await txn.zIncrBy(key, member, amount);
      }
      if (this.expiring.has(key)) {
        await txn.expire(key, PER_DAY_TTL_SECONDS);
      }
    }
    if (extra) await extra(txn);
    const result = await txn.exec();
    if (result === null || result === undefined) {
      throw new Error('Redis transaction aborted (watched key changed)');
    }
  }
}
