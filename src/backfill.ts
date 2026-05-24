import { TriggerContext } from '@devvit/public-api';
import { TRACKED_ACTIONS } from './constants.js';
import {
  keyLeaderboard,
  keyActionCounts,
  keyDailyCounts,
  keyTargetCounts,
  incrementMember,
} from './redisHelper.js';

const TRACKED = new Set(TRACKED_ACTIONS);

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
  maxAgeDays: number = 90
): Promise<number> {
  const { redis, reddit } = context;

  // Guard: getCurrentSubreddit can throw during OnAppInstall
  let subreddit: any;
  try {
    subreddit = await reddit.getCurrentSubreddit();
  } catch (e) {
    console.log('[mod-stats] Backfill skipped — cannot access subreddit during install:', e);
    return 0;
  }
  if (!subreddit?.name) {
    console.log('[mod-stats] Backfill skipped — subreddit context not yet available.');
    return 0;
  }
  const backfillKey = `modstats:backfill_done:${subreddit.name}`;
  const alreadyDone = await redis.get(backfillKey);
  if (alreadyDone) {
    console.log(`[mod-stats] Backfill already done for r/${subreddit.name} — skipping.`);
    return 0;
  }

  console.log(`[mod-stats] Starting backfill for r/${subreddit.name}...`);
  const cutoff = new Date(Date.now() - maxAgeDays * 86400000);
  let count = 0;
  let after: string | null = null;

  // Paginate through mod log
  for (let page = 0; page < 10; page++) {
    const params: any = { limit: 100, type: 'all' };
    if (after) params.after = after;

    const pageData = await reddit.getModerationLog(params).all();

    if (!pageData || pageData.length === 0) break;

    for (const entry of pageData) {
      const actionType = (entry.action ?? '').toLowerCase();
      if (!TRACKED.has(actionType)) continue;

      const entryDate = new Date(entry.createdUtc * 1000);
      if (entryDate < cutoff) {
        // We've gone past the cutoff — stop processing this page
        // but continue to next page in case order isn't perfectly chronological
        continue;
      }

      const { year, month, day } = await getLocalParts(context, entryDate);

      const modName = entry.mod?.name ?? entry.moderator ?? 'unknown';
      if (modName === '[deleted]' || !modName) continue;

      // Write leaderboard
      await incrementMember(redis, keyLeaderboard(year, month), modName);

      // Write action counts
      await redis.zIncrBy(keyActionCounts(year, month), actionType, 1);

      // Daily bucket (just YYYY-MM-DD)
      const dailyMember = `${year}-${String(month).padStart(2, '0')}-${day}`;
      await redis.zIncrBy(keyDailyCounts(year, month), dailyMember, 1);

      // Target user
      const target = entry.target?.name ?? entry.targetAuthor ?? '';
      if (target && target !== '[deleted]') {
        await incrementMember(redis, keyTargetCounts(year, month), target);
      }

      count++;
      if (count % 100 === 0) {
        console.log(`[mod-stats] Backfill progress: ${count} actions...`);
      }
    }

    // Set after for pagination
    if (pageData.length < 100) break;
    after = pageData[pageData.length - 1].id;
  }

  // Mark done
  await redis.set(backfillKey, String(count));
  console.log(`[mod-stats] Backfill complete: ${count} actions imported for r/${subreddit.name}`);
  return count;
}
