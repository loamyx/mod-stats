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
  if (!actionType) return;
  if (!TRACKED_ACTIONS.includes(actionType as any)) return;

const actionId: string = event.id ?? `${event.action}-${event.moderator?.name}-${Date.now()}`;  
  const { redis } = context;

  const dedupKey = keyDedup(actionId);
  const seen = await redis.get(dedupKey);
  if (seen) return;
  await redis.set(dedupKey, '1', {
    expiration: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  const now = event.createdAt ? new Date(event.createdAt) : new Date();
  const { year, month, day } = await getLocalParts(context, now);

  const moderator: string =
    event.moderator?.name ?? event.moderatorName ?? 'unknown';
  const target: string =
    event.targetUser?.name ?? event.targetUserName ?? '';

  await Promise.all([
    incrementMember(redis, keyLeaderboard(year, month), moderator),
    incrementMember(redis, keyActionCounts(year, month), actionType),
    incrementMember(redis, keyDailyCounts(year, month), day),
    target
      ? incrementMember(redis, keyTargetCounts(year, month), target)
      : Promise.resolve(),
  ]);
}
