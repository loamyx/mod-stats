import { Devvit } from '@devvit/public-api';
import { JOBS, CRON } from './constants.js';
import { appSettings } from './settings.js';
import { handleModAction } from './modActionHandling.js';
import { generateModStatsWiki } from './modStatsWiki.js';
import { handleInstall, handleUpgrade } from './installEvents.js';
import { maybeSendDiscordWebhook } from './discordWebhook.js';
import { generateHeatmapHTML } from './heatmap.js';
import { generateDashboardHTML } from './dashboard.js';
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
    const html = await generateDashboardHTML(context);
    context.ui.showForm({
      title: 'Mod Stats Dashboard',
      fields: [],
    });
    // Devvit doesn't support arbitrary HTML embeds from menu items directly,
    // so we save as a wiki page and navigate to it
    const wikiPage = ((await context.settings.get('wikiPageName')) as string) ?? 'mod-stats';
    const dashboardPage = `${wikiPage}-dashboard`;
    const subreddit = await context.reddit.getCurrentSubreddit();
    try {
      await context.reddit.getWikiPage(subreddit.name, dashboardPage);
      await context.reddit.updateWikiPage({
        subredditName: subreddit.name,
        page: dashboardPage,
        content: `# Dashboard

[Open Interactive Dashboard](data:text/html;charset=utf-8,${encodeURIComponent(html)})`,
        reason: 'Dashboard update',
      });
    } catch {
      await context.reddit.createWikiPage({
        subredditName: subreddit.name,
        page: dashboardPage,
        content: `# Dashboard

[Open Interactive Dashboard](data:text/html;charset=utf-8,${encodeURIComponent(html)})`,
        reason: 'Initial dashboard',
      });
    }
    context.ui.navigateTo(`https://www.reddit.com/r/${subreddit.name}/wiki/${dashboardPage}`);
  },
});

Devvit.addMenuItem({
  label: '🔥 View Activity Heatmap',
  location: 'subreddit',
  onPress: async (_event, context) => {
    const html = await generateHeatmapHTML(context);
    const wikiPage = ((await context.settings.get('wikiPageName')) as string) ?? 'mod-stats';
    const heatmapPage = `${wikiPage}-heatmap`;
    const subreddit = await context.reddit.getCurrentSubreddit();
    try {
      await context.reddit.getWikiPage(subreddit.name, heatmapPage);
      await context.reddit.updateWikiPage({
        subredditName: subreddit.name,
        page: heatmapPage,
        content: `# Activity Heatmap

[Open Heatmap](data:text/html;charset=utf-8,${encodeURIComponent(html)})`,
        reason: 'Heatmap update',
      });
    } catch {
      await context.reddit.createWikiPage({
        subredditName: subreddit.name,
        page: heatmapPage,
        content: `# Activity Heatmap

[Open Heatmap](data:text/html;charset=utf-8,${encodeURIComponent(html)})`,
        reason: 'Initial heatmap',
      });
    }
    context.ui.navigateTo(`https://www.reddit.com/r/${subreddit.name}/wiki/${heatmapPage}`);
  },
});

Devvit.addMenuItem({
  label: '📬 Send Weekly Digest Now',
  location: 'subreddit',
  onPress: async (_event, context) => {
    await sendWeeklyDigest(context);
    context.ui.showToast('✅ Weekly digest sent!');
  },
});

Devvit.addMenuItem({
  label: '🌐 Open Stats Wiki',
  location: 'subreddit',
  onPress: async (_event, context) => {
    const wikiPage = ((await context.settings.get('wikiPageName')) as string) ?? 'mod-stats';
    const subreddit = await context.reddit.getCurrentSubreddit();
    context.ui.navigateTo(`https://www.reddit.com/r/${subreddit.name}/wiki/${wikiPage}`);
  },
});

export default Devvit;
