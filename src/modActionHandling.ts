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
