import { Devvit } from '@devvit/public-api';
import { JOBS, CRON } from './constants.js';
import { appSettings } from './settings.js';
import { handleModAction } from './modActionHandling.js';
import { generateModStatsWiki } from './modStatsWiki.js';
import { handleInstall, handleUpgrade } from './installEvents.js';
import { maybeSendDiscordWebhook } from './discordWebhook.js';
import { generateHeatmapMarkdown } from './heatmap.js';
import { generateDashboardHTML } from './dashboard.js';
import { sendWeeklyDigest } from './weeklyDigest.js';
import { handleInstall, handleUpgrade, runBackfillJob, BACKFILL_JOB } from './installEvents.js';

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
  name: BACKFILL_JOB,
  onRun: runBackfillJob,
});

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
    const markdown = await generateDashboardHTML(context);
    const wikiPage = ((await context.settings.get('wikiPageName')) as string) ?? 'mod-stats';
    const dashboardPage = `${wikiPage}-dashboard`;
    const subreddit = await context.reddit.getCurrentSubreddit();
    try {
      await context.reddit.getWikiPage(subreddit.name, dashboardPage);
      await context.reddit.updateWikiPage({
        subredditName: subreddit.name,
        page: dashboardPage,
        content: markdown,
        reason: 'Dashboard update',
      });
    } catch {
      await context.reddit.createWikiPage({
        subredditName: subreddit.name,
        page: dashboardPage,
        content: markdown,
        reason: 'Initial dashboard',
      });
    }
    context.ui.navigateTo(`https://www.reddit.com/r/${subreddit.name}/wiki/${dashboardPage}`);
  },
});
export default Devvit;
