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

async function getLocalParts(context: TriggerContext, date: Date) {
  const tz = ((await context.settings.get('timezone')) as string) ?? 'UTC';
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts
    ? formatter.formatToParts(date)
    : [];
  const get = (type: string) => parts.find((p: any) => p.type === type)?.value ?? '';
  return {
    year: parseInt(get('year')),
    month: parseInt(get('month')),
    day: get('day'),
  };
}

export async function handleModAction(
  event: any,
  context: TriggerContext
): Promise<void> {
  const actionType: string = (event.action ?? '').toLowerCase();

  if (!actionType) {
    console.log('[mod-stats] ModAction trigger fired with no action type:', JSON.stringify(event).slice(0, 200));
    return;
  }

  if (!TRACKED_ACTIONS.includes(actionType as any)) {
    console.log(`[mod-stats] Skipping untracked action type: ${actionType}`);
    return;
  }

  const actionId: string = event.id ?? `${event.action}-${event.moderator?.name}-${Date.now()}`;
  const { redis } = context;

  const dedupKey = keyDedup(actionId);
  const seen = await redis.get(dedupKey);
  if (seen) {
    console.log(`[mod-stats] Dedup hit, skipping action ${actionId}`);
    return;
  }
  await redis.set(dedupKey, '1', {
    expiration: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  const now = event.actionedAt ? new Date(event.actionedAt) : new Date();
  const { year, month, day } = await getLocalParts(context, now);

  const moderator: string =
    event.moderator?.name ?? event.moderatorName ?? 'unknown';
  const target: string =
    event.targetUser?.name ?? event.targetUserName ?? '';

  console.log(`[mod-stats] Recording action: ${actionType} by u/${moderator} → ${year}-${month}-${day}`);

  await Promise.all([
    incrementMember(redis, keyLeaderboard(year, month), moderator),
    incrementMember(redis, keyActionCounts(year, month), actionType),
    incrementMember(redis, keyDailyCounts(year, month), day),
    target
      ? incrementMember(redis, keyTargetCounts(year, month), target)
      : Promise.resolve(),
  ]);
}
