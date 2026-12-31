import type { TriggerContext } from '@devvit/public-api';
import type { ModAction } from '@devvit/protos';
import { DEDUP_TTL_SECONDS, ENFORCEMENT_ACTIONS, TRACKED_SET } from './constants.js';
import { keyDedup, Tally } from './redisHelper.js';
import { loadConfig } from './settings.js';
import { getLocalParts } from './time.js';

export type ModActionResult = 'recorded' | 'untracked' | 'duplicate' | 'ignored';

/**
 * The ModAction trigger payload carries no action ID, so build one from every
 * stable property of the action. Millisecond timestamp plus all three target
 * IDs keeps bulk actions (same mod, same user, same second) distinct, and the
 * value is identical across Devvit's retries of the same event.
 */
export function buildActionId(event: ModAction): string {
  const at = event.actionedAt ? new Date(event.actionedAt).getTime() : 0;
  return [
    (event.action ?? '').toLowerCase(),
    event.moderator?.name || 'unknown',
    event.targetUser?.name || '',
    event.targetPost?.id || '',
    event.targetComment?.id || '',
    Number.isFinite(at) ? at : 0,
  ].join('~');
}

export async function handleModAction(
  event: ModAction,
  context: TriggerContext
): Promise<ModActionResult> {
  const actionType = (event.action ?? '').toLowerCase();
  if (!actionType) return 'ignored';

  const { redis } = context;
  const dedupKey = keyDedup(buildActionId(event));

  // INCR is atomic: exactly one delivery of this event sees 1.
  const claims = await redis.incrBy(dedupKey, 1);
  if (claims > 1) {
    console.log(`[mod-stats] Duplicate delivery skipped: ${actionType}`);
    return 'duplicate';
  }

  try {
    await redis.expire(dedupKey, DEDUP_TTL_SECONDS);
    if (!TRACKED_SET.has(actionType)) return 'untracked';

    const config = await loadConfig(context);
    const when = event.actionedAt ? new Date(event.actionedAt) : new Date();

    const tally = new Tally();
    tally.addAction({
      actionType,
      moderator: event.moderator?.name || 'unknown',
      target: event.targetUser?.name || '',
      local: getLocalParts(when, config.tz),
      excludedMods: config.excludedMods,
      countsTarget: ENFORCEMENT_ACTIONS.has(actionType),
    });
    // Watch a key nobody writes: a duplicate delivery bumping dedupKey at the
    // same moment must not abort this transaction and lose the action.
    await tally.commit(redis, `${dedupKey}:txn`);
    return 'recorded';
  } catch (e) {
    // Nothing was counted. Release the claim so Devvit's retry can record it.
    try {
      await redis.del(dedupKey);
    } catch {
      /* best effort */
    }
    throw e;
  }
}
