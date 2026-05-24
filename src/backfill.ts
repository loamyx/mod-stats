import { TriggerContext } from '@devvit/public-api';
import { TRACKED_ACTIONS, REDIS_PREFIX } from './constants.js';
import {
  keyLeaderboard,
  keyActionCounts,
  keyDailyCounts,
  keyTargetCounts,
  incrementMember,
} from './redisHelper.js';

const TRACKED = new Set<string>(TRACKED_ACTIONS);

async function getLocalParts(context: TriggerContext, date: Date) {
  const tz = ((await context.settings.get('timezone')) as string) ?? 'UTC';
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [y, m, d] = fmt.format(date).split('-');
  return { year: parseInt(y), month: parseInt(m), day: d };
}

/**
 * Backfill Redis from the subreddit mod log.
 * Only runs once per subreddit — checks a Redis flag.
 * Handles up to 90 days / 1000 entries.
 * Returns the number of actions imported.
 */
export async function backfillModLog(
  context: TriggerContext,
  maxAgeDays: number = 90,
  subredditName?: string
): Promise<number> {
  const { redis, reddit } = context;

  // Resolve subreddit name — prefer the one passed in (from a trigger payload)
  let resolvedName = subredditName;
  if (!resolvedName) {
    try {
      const sub = await reddit.getCurrentSubreddit();
      resolvedName = sub?.name;
    } catch (e) {
      console.log('[mod-stats] Backfill skipped — cannot access subreddit:', e);
      return 0;
    }
  }
  if (!resolvedName) {
    console.log('[mod-stats] Backfill skipped — no subreddit name available.');
    return 0;
  }
  const subreddit = { name: resolvedName };

  const backfillKey = `${REDIS_PREFIX}:backfill_done:${subreddit.name}`;
  const alreadyDone = await redis.get(backfillKey);
  if (alreadyDone) {
    console.log(`[mod-stats] Backfill already done for r/${subreddit.name} — skipping.`);
    return 0;
  }

  console.log(`[mod-stats] Starting backfill for r/${subreddit.name}...`);
  const cutoff = new Date(Date.now() - maxAgeDays * 86400000);
  let count = 0;

  // Listing.all() handles pagination internally
  const entries = await reddit
    .getModerationLog({ subredditName: subreddit.name, limit: 1000 })
    .all();

  if (!entries || entries.length === 0) {
    await redis.set(backfillKey, '0');
    console.log(`[mod-stats] Backfill complete: 0 actions found for r/${subreddit.name}`);
    return 0;
  }

  for (const entry of entries) {
    const actionType = (entry.type ?? '').toLowerCase();
    if (!TRACKED.has(actionType)) continue;

    const entryDate = entry.createdAt;
    if (entryDate < cutoff) continue;

    const { year, month, day } = await getLocalParts(context, entryDate);

    const modName = entry.moderatorName ?? 'unknown';
    if (modName === '[deleted]' || !modName) continue;

    // Write leaderboard
    await incrementMember(redis, keyLeaderboard(year, month), modName);

    // Write action counts
    await redis.zIncrBy(keyActionCounts(year, month), actionType, 1);

    // Daily bucket (member is just the day-of-month — year/month are already in the key)
    await redis.zIncrBy(keyDailyCounts(year, month), day, 1);

    // Target user
    const target = entry.target?.author ?? '';
    if (target && target !== '[deleted]') {
      await incrementMember(redis, keyTargetCounts(year, month), target);
    }

    count++;
    if (count % 100 === 0) {
      console.log(`[mod-stats] Backfill progress: ${count} actions...`);
    }
  }

  // Mark done
  await redis.set(backfillKey, String(count));
  console.log(`[mod-stats] Backfill complete: ${count} actions imported for r/${subreddit.name}`);
  return count;
}
