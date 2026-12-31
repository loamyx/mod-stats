import type { SettingsFormField, TriggerContext } from '@devvit/public-api';
import {
  DEFAULT_EXCLUDED_MODS,
  DEFAULT_TIMEZONE,
  DEFAULT_WIKI_PAGE,
} from './constants.js';
import { resolveTimezone } from './time.js';

export const DISCORD_WEBHOOK_HOSTS = [
  'discord.com',
  'canary.discord.com',
  'ptb.discord.com',
  'discordapp.com',
  'canary.discordapp.com',
  'ptb.discordapp.com',
];

export function isSlackWebhook(url: string): boolean {
  return url.startsWith('https://hooks.slack.com/');
}

export function isDiscordWebhook(url: string): boolean {
  return DISCORD_WEBHOOK_HOSTS.some((host) => url.startsWith(`https://${host}/api/webhooks/`));
}

/** Discord role IDs are numeric snowflakes. */
export function isValidRoleId(value: string): boolean {
  return /^\d{15,25}$/.test(value);
}

export function isValidWikiPageName(value: string): boolean {
  return /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/.test(value) && value.length <= 80;
}

export function parseList(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((s) => s.trim().replace(/^\/?u\//i, '').toLowerCase())
    .filter(Boolean);
}

export const appSettings: SettingsFormField[] = [
  // ── Wiki Settings ──
  {
    type: 'string',
    name: 'wikiPageName',
    label: 'Wiki page name for stats',
    defaultValue: DEFAULT_WIKI_PAGE,
    helpText: 'The stats page will be created at /r/yoursub/wiki/{this-name}',
    onValidate: ({ value }) => {
      if (value && !isValidWikiPageName(value.trim())) {
        return 'Use letters, numbers, dashes and underscores only (slashes allowed between parts).';
      }
    },
  },
  {
    type: 'select',
    name: 'wikiVisibility',
    label: 'Who can see the report wiki pages',
    defaultValue: ['mods'],
    options: [
      { label: 'Moderators only (recommended)', value: 'mods' },
      { label: "Follow the subreddit's wiki permissions", value: 'subreddit' },
    ],
    multiSelect: false,
    helpText:
      'Reports list moderator and user names. "Moderators only" locks each report page and hides it from the wiki index.',
  },
  {
    type: 'number',
    name: 'wikiTopN',
    label: 'Top N moderators to show in wiki',
    defaultValue: 10,
    onValidate: ({ value }) => {
      if (value !== undefined && (!Number.isInteger(value) || value < 1 || value > 50)) {
        return 'Enter a whole number between 1 and 50.';
      }
    },
  },
  {
    type: 'string',
    name: 'excludedModerators',
    label: 'Accounts to leave off the moderator leaderboard',
    defaultValue: DEFAULT_EXCLUDED_MODS,
    helpText:
      'Comma-separated usernames (bots, admins, other apps). Their actions still count in totals. This app is always excluded.',
  },

  // ── Timezone ──
  {
    type: 'select',
    name: 'timezone',
    label: 'Timezone for date-based stats',
    defaultValue: [DEFAULT_TIMEZONE],
    options: [
      { label: 'Eastern (US)', value: 'America/New_York' },
      { label: 'Central (US)', value: 'America/Chicago' },
      { label: 'Mountain (US)', value: 'America/Denver' },
      { label: 'Pacific (US)', value: 'America/Los_Angeles' },
      { label: 'UTC', value: 'UTC' },
      { label: 'London (GMT/BST)', value: 'Europe/London' },
      { label: 'Berlin (CET)', value: 'Europe/Berlin' },
      { label: 'Sydney (AEST)', value: 'Australia/Sydney' },
      { label: 'Tokyo (JST)', value: 'Asia/Tokyo' },
    ],
    multiSelect: false,
  },

  // ── Webhook Settings ──
  {
    type: 'string',
    name: 'webhook',
    label: 'Webhook URL (Discord or Slack)',
    helpText:
      'Paste a Discord or Slack webhook URL to stream mod actions to a channel in real time. Leave blank to disable.',
    onValidate: ({ value }) => {
      const url = (value ?? '').trim();
      if (url && !isSlackWebhook(url) && !isDiscordWebhook(url)) {
        return 'This does not look like a Discord or Slack webhook URL.';
      }
    },
  },
  {
    type: 'boolean',
    name: 'webhookEnabled',
    label: 'Send mod actions to the webhook',
    defaultValue: true,
  },
  {
    type: 'string',
    name: 'webhookNotifyActions',
    label: 'Mod actions to notify on webhook',
    defaultValue: 'banuser,unbanuser,removelink,removecomment',
    helpText:
      'Comma-separated action types (e.g. banuser,removelink,spamlink). Use "all" to notify for every action.',
  },
  {
    type: 'string',
    name: 'webhookIgnoreUsers',
    label: "Ignore list (comma-separated usernames, don't include u/)",
    helpText:
      'Actions by or against these users are skipped in webhook messages (example: username1, username2). Optional.',
  },
  {
    type: 'string',
    name: 'webhookRolePing',
    label: 'Discord Role ID to Ping',
    helpText: 'A numeric Discord role ID to ping on each message. Leave blank to disable. Optional.',
    onValidate: ({ value }) => {
      const id = (value ?? '').trim();
      if (id && !isValidRoleId(id)) {
        return 'A Discord role ID is a number, e.g. 123456789012345678.';
      }
    },
  },
];

export type Config = {
  tz: string;
  wikiPage: string;
  wikiModsOnly: boolean;
  topN: number;
  /** Lowercased usernames kept off the moderator leaderboard. */
  excludedMods: Set<string>;
};

export async function loadConfig(context: TriggerContext): Promise<Config> {
  const s = await context.settings.getAll();
  const wikiRaw = typeof s.wikiPageName === 'string' ? s.wikiPageName.trim() : '';
  const visibility = Array.isArray(s.wikiVisibility) ? s.wikiVisibility[0] : s.wikiVisibility;
  const topN = typeof s.wikiTopN === 'number' && s.wikiTopN >= 1 ? Math.min(Math.floor(s.wikiTopN), 50) : 10;
  const excluded = new Set(
    parseList(s.excludedModerators === undefined ? DEFAULT_EXCLUDED_MODS : s.excludedModerators)
  );
  if (context.appName) excluded.add(context.appName.toLowerCase());
  return {
    tz: resolveTimezone(s.timezone),
    wikiPage: isValidWikiPageName(wikiRaw) ? wikiRaw : DEFAULT_WIKI_PAGE,
    wikiModsOnly: visibility !== 'subreddit',
    topN,
    excludedMods: excluded,
  };
}
