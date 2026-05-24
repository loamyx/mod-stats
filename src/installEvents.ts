import { TriggerContext } from '@devvit/public-api';
import { JOBS, CRON } from './constants.js';
import { backfillModLog } from './backfill.js';

const BACKFILL_JOB = 'mod-stats-backfill-oneshot';

export async function handleInstall(
  event: any,
  context: TriggerContext
): Promise<void> {
  await scheduleJobs(context);
  console.log('[mod-stats] App installed — scheduled wiki update + weekly digest jobs.');

  // Schedule backfill as a one-shot job ~30s out, so it runs after install
  // completes and has a fully-wired context. Pass the subreddit name from
  // the event payload since getCurrentSubreddit() is unreliable here.
  const subredditName = event?.subreddit?.name;
  if (subredditName) {
    try {
      await context.scheduler.runJob({
        name: BACKFILL_JOB,
        runAt: new Date(Date.now() + 30_000),
        data: { subredditName },
      });
      console.log(`[mod-stats] Scheduled backfill job for r/${subredditName}.`);
    } catch (e) {
      console.error('[mod-stats] Could not schedule backfill job:', e);
    }
  } else {
    console.log('[mod-stats] No subreddit on install event — skipping backfill schedule.');
  }
}

export async function handleUpgrade(
  event: any,
  context: TriggerContext
): Promise<void> {
  await scheduleJobs(context);
  console.log('[mod-stats] App upgraded — rescheduled all jobs.');

  const subredditName = event?.subreddit?.name;
  if (subredditName) {
    try {
      await context.scheduler.runJob({
        name: BACKFILL_JOB,
        runAt: new Date(Date.now() + 30_000),
        data: { subredditName },
      });
      console.log(`[mod-stats] Scheduled backfill job for r/${subredditName}.`);
    } catch (e) {
      console.error('[mod-stats] Could not schedule backfill job:', e);
    }
  }
}

// Exported so main.ts can register it as a scheduler job
export async function runBackfillJob(
  event: { data?: { subredditName?: string } },
  context: TriggerContext
): Promise<void> {
  const subredditName = event?.data?.subredditName;
  const imported = await backfillModLog(context, 90, subredditName);
  console.log(`[mod-stats] Backfill imported ${imported} historical actions.`);
}

export { BACKFILL_JOB };

async function scheduleJobs(context: TriggerContext): Promise<void> {
  const { scheduler } = context;

  let existingNames: Set<string> = new Set();
  try {
    const existingJobs = await scheduler.listJobs();
    existingNames = new Set(existingJobs.map((j: any) => j.name));
  } catch (e) {
    console.log('[mod-stats] Could not list existing jobs — will schedule fresh:', e);
  }

  if (!existingNames.has(JOBS.DAILY_WIKI_UPDATE)) {
    await scheduler.runJob({
      name: JOBS.DAILY_WIKI_UPDATE,
      cron: CRON.DAILY,
    });
    console.log('[mod-stats] Scheduled daily wiki update job.');
  }

  if (!existingNames.has(JOBS.WEEKLY_DIGEST)) {
    await scheduler.runJob({
      name: JOBS.WEEKLY_DIGEST,
      cron: CRON.WEEKLY,
    });
    console.log('[mod-stats] Scheduled weekly digest job.');
  }
}
