import type { TriggerContext } from '@devvit/public-api';
import {
  BACKFILL_CHUNK_ENTRIES,
  BACKFILL_MAX_AGE_DAYS,
  BACKFILL_MAX_ENTRIES,
  BACKFILL_PAGE_SIZE,
  ENFORCEMENT_ACTIONS,
  TRACKED_SET,
} from './constants.js';
import {
  keyArchivedMonths,
  keyBackfillDone,
  keyBackfillState,
  keyTrackingSince,
  resolveSubredditName,
  Tally,
} from './redisHelper.js';
import { loadConfig } from './settings.js';
import { getLocalParts } from './time.js';

type BackfillState = {
  /** Mod log cursor: ID of the last entry already processed. */
  after?: string;
  /** Timestamp (ms) of that entry, to verify the cursor really advanced. */
  lastAt?: number;
  scanned: number;
  imported: number;
  /** Ignore entries older than this (ms). */
  cutoff: number;
  /** Ignore entries at or after this (ms): live tracking already has them. */
  before: number;
};

export type BackfillProgress = { done: boolean; imported: number; scanned: number };

/**
 * Import one chunk of the mod log into Redis.
 *
 * The whole log (up to BACKFILL_MAX_ENTRIES / BACKFILL_MAX_AGE_DAYS) is too
 * much for one job run, so each run handles BACKFILL_CHUNK_ENTRIES and saves
 * a cursor. The chunk's counters and the cursor are written in a single
 * transaction, so a run that dies midway leaves nothing behind and the next
 * run repeats the same chunk without double counting.
 *
 * The caller reschedules the job while `done` is false.
 */
export async function backfillChunk(
  context: TriggerContext,
  subredditName?: string
): Promise<BackfillProgress> {
  const { redis, reddit } = context;
  const subreddit = subredditName || (await resolveSubredditName(context));

  const doneKey = keyBackfillDone(subreddit);
  const stateKey = keyBackfillState(subreddit);

  const alreadyDone = await redis.get(doneKey);
  if (alreadyDone !== undefined && alreadyDone !== null && alreadyDone !== '') {
    return { done: true, imported: 0, scanned: 0 };
  }

  let state: BackfillState;
  const saved = await redis.get(stateKey);
  if (saved) {
    state = JSON.parse(saved) as BackfillState;
  } else {
    const since = Number(await redis.get(keyTrackingSince())) || Date.now();
    state = {
      scanned: 0,
      imported: 0,
      cutoff: Date.now() - BACKFILL_MAX_AGE_DAYS * 86_400_000,
      before: since,
    };
    console.log(`[mod-stats] Starting backfill for r/${subreddit}`);
  }

  const config = await loadConfig(context);
  const want = Math.min(BACKFILL_CHUNK_ENTRIES, BACKFILL_MAX_ENTRIES - state.scanned);

  let entries =
    want > 0
      ? await reddit
          .getModerationLog({
            subredditName: subreddit,
            limit: want,
            pageSize: BACKFILL_PAGE_SIZE,
            after: state.after,
          })
          .all()
      : [];

  // The log is newest first, so a chunk that starts newer than the last one
  // ended means the cursor was ignored. Stop rather than count entries twice.
  if (state.lastAt !== undefined && entries.length > 0 && entries[0].createdAt.getTime() > state.lastAt) {
    console.error('[mod-stats] Mod log cursor was not honored; stopping backfill early.');
    entries = [];
  }

  const tally = new Tally();
  let reachedCutoff = false;

  // The mod log is newest first.
  for (const entry of entries) {
    state.scanned++;
    state.after = entry.id;

    const at = entry.createdAt.getTime();
    state.lastAt = at;
    if (at < state.cutoff) {
      reachedCutoff = true;
      break;
    }
    if (at >= state.before) continue;

    const actionType = (entry.type ?? '').toLowerCase();
    if (!TRACKED_SET.has(actionType)) continue;

    const moderator = entry.moderatorName ?? '';
    if (!moderator || moderator === '[deleted]') continue;

    const target = entry.target?.author ?? '';
    tally.addAction({
      actionType,
      moderator,
      target: target === '[deleted]' ? '' : target,
      local: getLocalParts(entry.createdAt, config.tz),
      excludedMods: config.excludedMods,
      countsTarget: ENFORCEMENT_ACTIONS.has(actionType),
    });
    state.imported++;
  }

  const done =
    reachedCutoff || entries.length < want || want <= 0 || state.scanned >= BACKFILL_MAX_ENTRIES;

  await tally.commit(redis, stateKey, async (txn) => {
    if (done) {
      await txn.set(doneKey, String(state.imported));
      await txn.del(stateKey);
      // Archived month pages were rendered before this history existed.
      await txn.del(keyArchivedMonths());
    } else {
      await txn.set(stateKey, JSON.stringify(state));
    }
  });

  console.log(
    `[mod-stats] Backfill ${done ? 'complete' : 'progress'} for r/${subreddit}: ` +
      `${state.imported} imported of ${state.scanned} scanned`
  );
  return { done, imported: state.imported, scanned: state.scanned };
}
