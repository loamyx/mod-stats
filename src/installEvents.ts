import type { TriggerContext } from '@devvit/public-api';
import { CRON, JOBS } from './constants.js';
import { backfillChunk } from './backfill.js';
import { keyTrackingSince } from './redisHelper.js';

type InstallEvent = { subreddit?: { name?: string } };

async function onInstallOrUpgrade(
  event: InstallEvent,
  context: TriggerContext,
  what: string
): Promise<void> {
  // Remember when live tracking began so the backfill only imports actions
  // from before this moment (anything later is counted by the live trigger).
  const sinceKey = keyTrackingSince();
  if (!(await context.redis.get(sinceKey))) {
    await context.redis.set(sinceKey, String(Date.now()));
  }

  await scheduleJobs(context);
  console.log(`[mod-stats] App ${what}: scheduled wiki update and weekly digest jobs.`);

  // Run the backfill as a separate job shortly after, so it gets a full
  // context. It is a no-op once finished and resumes if it was interrupted.
  await scheduleBackfill(context, event?.subreddit?.name, 30_000);
}

export const handleInstall = (event: InstallEvent, context: TriggerContext) =>
  onInstallOrUpgrade(event, context, 'installed');

export const handleUpgrade = (event: InstallEvent, context: TriggerContext) =>
  onInstallOrUpgrade(event, context, 'upgraded');

async function scheduleBackfill(
  context: TriggerContext,
  subredditName: string | undefined,
  delayMs: number
): Promise<void> {
  await context.scheduler.runJob({
    name: JOBS.BACKFILL,
    runAt: new Date(Date.now() + delayMs),
    data: subredditName ? { subredditName } : {},
  });
}

export async function runBackfillJob(
  event: { data?: { subredditName?: string } },
  context: TriggerContext
): Promise<void> {
  const subredditName = event?.data?.subredditName;
  const progress = await backfillChunk(context, subredditName);
  if (!progress.done) {
    await scheduleBackfill(context, subredditName, 5_000);
  }
}

/**
 * Cancel every job this install has scheduled, then schedule the recurring
 * ones fresh. This way a changed cron expression takes effect on upgrade and
 * jobs never pile up as duplicates. If listing fails we throw so the trigger
 * is retried, since scheduling blind could create duplicates.
 */
async function scheduleJobs(context: TriggerContext): Promise<void> {
  const { scheduler } = context;

  const existing = await scheduler.listJobs();
  for (const job of existing) {
    await scheduler.cancelJob(job.id);
  }

  await scheduler.runJob({ name: JOBS.WIKI_UPDATE, cron: CRON.WIKI_UPDATE });
  await scheduler.runJob({ name: JOBS.WEEKLY_DIGEST, cron: CRON.WEEKLY });
}
