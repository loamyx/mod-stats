import { Devvit, TriggerContext } from '@devvit/public-api';
import { JOBS, CRON } from './constants.js';
import { appSettings } from './settings.js';
import { handleModAction } from './modActionHandling.js';
import { generateModStatsWiki } from './modStatsWiki.js';
import {
  handleInstall,
  handleUpgrade,
  runBackfillJob,
  BACKFILL_JOB,
} from './installEvents.js';
import { maybeSendDiscordWebhook } from './discordWebhook.js';
import { generateHeatmapMarkdown } from './heatmap.js';
import { generateDashboardMarkdown } from './dashboard.js';
import { sendWeeklyDigest } from './weeklyDigest.js';

Devvit.configure({ redditAPI: true, redis: true, http: true });

Devvit.addSettings(appSettings);

// ── Triggers ──

Devvit.addTrigger({
  event: 'ModAction',
  onEvent: async (event, context) => {
    await handleModAction(event, context);
    await maybeSendDiscordWebhook(event, context);
  },
});

Devvit.addTrigger({
  event: 'AppInstall',
  onEvent: handleInstall,
});

Devvit.addTrigger({
  event: 'AppUpgrade',
  onEvent: handleUpgrade,
});

// ── Scheduled Jobs ──

Devvit.addSchedulerJob({
  name: JOBS.DAILY_WIKI_UPDATE,
  onRun: async (_event, context) => {
    await generateModStatsWiki(context);
  },
});

Devvit.addSchedulerJob({
  name: JOBS.WEEKLY_DIGEST,
  onRun: async (_event, context) => {
    await sendWeeklyDigest(context);
  },
});

Devvit.addSchedulerJob({
  name: BACKFILL_JOB,
  onRun: runBackfillJob,
});

// ── Helpers ──

async function publishWikiPage(
  context: TriggerContext,
  pageSlug: string,
  content: string,
  reason: string
): Promise<{ subredditName: string; url: string }> {
  const subreddit = await context.reddit.getCurrentSubreddit();
  try {
    await context.reddit.getWikiPage(subreddit.name, pageSlug);
    await context.reddit.updateWikiPage({
      subredditName: subreddit.name,
      page: pageSlug,
      content,
      reason,
    });
  } catch {
    await context.reddit.createWikiPage({
      subredditName: subreddit.name,
      page: pageSlug,
      content,
      reason: `Initial ${pageSlug}`,
    });
  }
  return {
    subredditName: subreddit.name,
    url: `https://www.reddit.com/r/${subreddit.name}/wiki/${pageSlug}`,
  };
}

// ── Menu Items ──

Devvit.addMenuItem({
  label: '📊 Update Stats Wiki Now',
  location: 'subreddit',
  onPress: async (_event, context) => {
    await generateModStatsWiki(context);
    context.ui.showToast('✅ Stats wiki updated!');
  },
});

Devvit.addMenuItem({
  label: '📈 Open Dashboard',
  location: 'subreddit',
  onPress: async (_event, context) => {
    const markdown = await generateDashboardMarkdown(context);
    const wikiPage = ((await context.settings.get('wikiPageName')) as string) ?? 'mod-stats';
    const dashboardPage = `${wikiPage}-dashboard`;
    const { url } = await publishWikiPage(
      context,
      dashboardPage,
      markdown,
      'Dashboard update'
    );
    context.ui.navigateTo(url);
  },
});

Devvit.addMenuItem({
  label: '🔥 Open Activity Heatmap',
  location: 'subreddit',
  onPress: async (_event, context) => {
    const markdown = await generateHeatmapMarkdown(context);
    const wikiPage = ((await context.settings.get('wikiPageName')) as string) ?? 'mod-stats';
    const heatmapPage = `${wikiPage}-heatmap`;
    const { url } = await publishWikiPage(
      context,
      heatmapPage,
      markdown,
      'Heatmap update'
    );
    context.ui.navigateTo(url);
  },
});

Devvit.addMenuItem({
  label: '📬 Send Weekly Digest Now',
  location: 'subreddit',
  onPress: async (_event, context) => {
    await sendWeeklyDigest(context);
    context.ui.showToast('✅ Weekly digest sent to modmail.');
  },
});

export default Devvit;
