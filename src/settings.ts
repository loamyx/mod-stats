import { SettingsFormField } from '@devvit/public-api';

export const appSettings: SettingsFormField[] = [
  // ── Wiki Settings ──
  {
    type: 'string',
    name: 'wikiPageName',
    label: 'Wiki page name for stats',
    defaultValue: 'mod-stats',
    helpText: 'The stats page will be created at /r/yoursub/wiki/{this-name}',
  },
  {
    type: 'number',
    name: 'wikiTopN',
    label: 'Top N moderators to show in wiki',
    defaultValue: 10,
  },
  {
    type: 'number',
    name: 'recentActionsCount',
    label: 'Number of recent actions to display',
    defaultValue: 25,
  },

  // ── Timezone ──
  {
    type: 'select',
    name: 'timezone',
    label: 'Timezone for date-based stats',
    defaultValue: ['America/New_York'],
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

  // ── Discord Webhook ──
  {
    type: 'string',
    name: 'discordWebhookUrl',
    label: 'Discord Webhook URL (optional)',
    helpText:
      'Paste a Discord webhook URL to stream mod actions to a channel in real time. Leave blank to disable.',
  },
  {
    type: 'string',
    name: 'discordNotifyActions',
    label: 'Mod actions to notify on Discord',
    defaultValue: 'banuser,unbanuser,removelink,removecomment',
    helpText:
      'Comma-separated action types (e.g. banuser,removelink,spamlink). Use "all" to notify for every action.',
  },
];
