import { Devvit } from '@devvit/public-api';
import { JOBS } from './constants.js';
import { appSettings, loadConfig } from './settings.js';
import { handleModAction } from './modActionHandling.js';
import { generateModStatsWiki } from './modStatsWiki.js';
import { handleInstall, handleUpgrade, runBackfillJob } from './installEvents.js';
import { maybeSendWebhook } from './discordWebhook.js';
import { generateHeatmapMarkdown } from './heatmap.js';
import { generateDashboardMarkdown } from './dashboard.js';
import { sendWeeklyDigest } from './weeklyDigest.js';
import { publishWikiPage } from './wiki.js';

Devvit.configure({ redditAPI: true, redis: true, http: true });

Devvit.addSettings(appSettings);

// ── Triggers ──

Devvit.addTrigger({
  event: 'ModAction',
  onEvent: async (event, context) => {
    const result = await handleModAction(event, context);
    // A retried delivery has already been announced.
    if (result !== 'duplicate' && result !== 'ignored') {
      await maybeSendWebhook(event, context);
    }
  },
});

Devvit.addTrigger({ event: 'AppInstall', onEvent: handleInstall });
Devvit.addTrigger({ event: 'AppUpgrade', onEvent: handleUpgrade });

// ── Scheduled Jobs ──

Devvit.addSchedulerJob({
  name: JOBS.WIKI_UPDATE,
  onRun: async (_event, context) => {
    try {
      await generateModStatsWiki(context);
    } catch (e) {
      console.error('[mod-stats] Scheduled wiki update failed:', e);
    }
  },
});

Devvit.addSchedulerJob({
  name: JOBS.WEEKLY_DIGEST,
  onRun: async (_event, context) => {
    try {
      await sendWeeklyDigest(context);
    } catch (e) {
      console.error('[mod-stats] Scheduled weekly digest failed:', e);
    }
  },
});

Devvit.addSchedulerJob({
  name: JOBS.BACKFILL,
  onRun: async (event, context) => {
    try {
      await runBackfillJob(event as { data?: { subredditName?: string } }, context);
    } catch (e) {
      // Nothing from the failed chunk was saved; the next upgrade resumes it.
      console.error('[mod-stats] Backfill chunk failed:', e);
    }
  },
});

// ── Menu Items (moderators only) ──

Devvit.addMenuItem({
  label: '📊 Update Stats Wiki Now',
  location: 'subreddit',
  forUserType: 'moderator',
  onPress: async (_event, context) => {
    try {
      await generateModStatsWiki(context);
      context.ui.showToast('✅ Stats wiki updated!');
    } catch (e) {
      console.error('[mod-stats] Manual wiki update failed:', e);
      context.ui.showToast('❌ Could not update the stats wiki. Check the app logs.');
    }
  },
});

Devvit.addMenuItem({
  label: '📈 Open Dashboard',
  location: 'subreddit',
  forUserType: 'moderator',
  onPress: async (_event, context) => {
    try {
      const config = await loadConfig(context);
      const markdown = await generateDashboardMarkdown(context);
      const url = await publishWikiPage(
        context,
        `${config.wikiPage}-dashboard`,
        markdown,
        'Dashboard update',
        config.wikiModsOnly
      );
      context.ui.navigateTo(url);
    } catch (e) {
      console.error('[mod-stats] Dashboard failed:', e);
      context.ui.showToast('❌ Could not publish the dashboard. Check the app logs.');
    }
  },
});

Devvit.addMenuItem({
  label: '🔥 Open Activity Heatmap',
  location: 'subreddit',
  forUserType: 'moderator',
  onPress: async (_event, context) => {
    try {
      const config = await loadConfig(context);
      const markdown = await generateHeatmapMarkdown(context);
      const url = await publishWikiPage(
        context,
        `${config.wikiPage}-heatmap`,
        markdown,
        'Heatmap update',
        config.wikiModsOnly
      );
      context.ui.navigateTo(url);
    } catch (e) {
      console.error('[mod-stats] Heatmap failed:', e);
      context.ui.showToast('❌ Could not publish the heatmap. Check the app logs.');
    }
  },
});

Devvit.addMenuItem({
  label: '📬 Send Weekly Digest Now',
  location: 'subreddit',
  forUserType: 'moderator',
  onPress: async (_event, context) => {
    try {
      await sendWeeklyDigest(context);
      context.ui.showToast('✅ Weekly digest sent to modmail.');
    } catch (e) {
      console.error('[mod-stats] Manual weekly digest failed:', e);
      context.ui.showToast('❌ Could not send the digest. Check the app logs.');
    }
  },
});

export default Devvit;
