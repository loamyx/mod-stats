import { TriggerContext } from '@devvit/public-api';
import { JOBS, CRON } from './constants.js';
import { backfillModLog } from './backfill.js';

export async function handleInstall(
  _event: unknown,
  context: TriggerContext
): Promise<void> {
  await scheduleJobs(context);
  console.log('[mod-stats] App installed — scheduled wiki update + weekly digest jobs.');
  // Backfill historical mod actions so the wiki is useful from day one
  try {
    const imported = await backfillModLog(context);
    console.log(`[mod-stats] Backfill imported ${imported} historical actions.`);
  } catch (e) {
    console.log('[mod-stats] Backfill failed (will retry on next wiki update):', e);
  }
}

export async function handleUpgrade(
  _event: unknown,
  context: TriggerContext
): Promise<void> {
  await scheduleJobs(context);
  console.log('[mod-stats] App upgraded — rescheduled all jobs.');
  // Re-run backfill on upgrade in case new action types were added
  try {
    const imported = await backfillModLog(context);
    console.log(`[mod-stats] Backfill imported ${imported} historical actions.`);
  } catch (e) {
    console.log('[mod-stats] Backfill failed (will retry on next wiki update):', e);
  }
}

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
