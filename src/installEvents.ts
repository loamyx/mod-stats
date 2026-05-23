import { TriggerContext } from '@devvit/public-api';
import { JOBS, CRON } from './constants.js';

export async function handleInstall(
  _event: unknown,
  context: TriggerContext
): Promise<void> {
  await scheduleJobs(context);
  console.log('[mod-stats] App installed — scheduled wiki update + weekly digest jobs.');
}

export async function handleUpgrade(
  _event: unknown,
  context: TriggerContext
): Promise<void> {
  await scheduleJobs(context);
  console.log('[mod-stats] App upgraded — rescheduled all jobs.');
}

async function scheduleJobs(context: TriggerContext): Promise<void> {
  const { scheduler } = context;

  // Check for existing jobs to avoid duplicates
  const existingJobs = await scheduler.listJobs();
  const existingNames = new Set(existingJobs.map((j: any) => j.name));

  if (!existingNames.has(JOBS.DAILY_WIKI_UPDATE)) {
    await scheduler.runJob({
      name: JOBS.DAILY_WIKI_UPDATE,
      cron: CRON.DAILY,
    });
  }

  if (!existingNames.has(JOBS.WEEKLY_DIGEST)) {
    await scheduler.runJob({
      name: JOBS.WEEKLY_DIGEST,
      cron: CRON.WEEKLY,
    });
  }
}
