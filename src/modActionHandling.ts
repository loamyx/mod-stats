import { TriggerContext } from '@devvit/public-api';
import { TRACKED_ACTIONS } from './constants.js';
import {
  keyLeaderboard,
  keyActionCounts,
  keyDailyCounts,
  keyTargetCounts,
  keyDedup,
  incrementMember,
} from './redisHelper.js';

export async function handleModAction(
  event: any,
  context: TriggerContext
): Promise<void> {
  // The ModAction trigger provides the action type as event.action (a string like "removelink")
  const actionType: string = (event.action ?? '').toLowerCase();
  if (!actionType) return;
  if (!TRACKED_ACTIONS.includes(actionType as any)) return;

  const actionId: string = event.id ?? '';
  if (!actionId) return;

  const { redis } = context;

  // Deduplication
  const dedupKey = keyDedup(actionId);
  const seen = await redis.get(dedupKey);
  if (seen) return;
  await redis.set(dedupKey, '1', { expiration: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) });

  const now = event.createdAt ? new Date(event.createdAt) : new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const day = String(now.getUTCDate()).padStart(2, '0');

  const moderator: string = event.moderator?.name ?? event.moderatorName ?? 'unknown';
  const target: string = event.targetUser?.name ?? event.targetUserName ?? '';

  await Promise.all([
    incrementMember(redis, keyLeaderboard(year, month), moderator),
    incrementMember(redis, keyActionCounts(year, month), actionType),
    incrementMember(redis, keyDailyCounts(year, month), day),
    target ? incrementMember(redis, keyTargetCounts(year, month), target) : Promise.resolve(),
  ]);
}
