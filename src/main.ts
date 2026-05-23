import { Devvit } from '@devvit/public-api';
import { JOBS } from './constants.js';
import { appSettings } from './settings.js';
import { handleModAction } from './modActionHandling.js';
import { generateModStatsWiki } from './modStatsWiki.js';
import { handleInstall, handleUpgrade } from './installEvents.js';
import { maybeSendDiscordWebhook } from './discordWebhook.js';

Devvit.configure({ redditAPI: true, redis: true, http: true });

Devvit.addSettings(appSettings);

// ── ModAction trigger: track stats + optionally notify Discord ──
Devvit.addTrigger({
  event: 'ModAction',
  onEvent: async (event, context) => {
    await handleModAction(event, context);
    await maybeSendDiscordWebhook(event, context);
  },
});

// ── Install / Upgrade ──
Devvit.addTrigger({
  event: 'AppInstall',
  onEvent: handleInstall,
});

Devvit.addTrigger({
  event: 'AppUpgrade',
  onEvent: handleUpgrade,
});

// ── Scheduled wiki updates ──
Devvit.addSchedulerJob({
  name: JOBS.DAILY_WIKI_UPDATE,
  onRun: async (_event, context) => {
    await generateModStatsWiki(context);
  },
});

// ── Manual "Update Now" menu item (#6) ──
Devvit.addMenuItem({
  label: 'Update Mod Stats Wiki Now',
  location: 'subreddit',
  onPress: async (_event, context) => {
    await generateModStatsWiki(context);
    context.ui.showToast('Wiki page updated!');
  },
});

export default Devvit;
