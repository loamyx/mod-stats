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

  // ── Webhook Settings (pattern matched from Modmail-To-Discord-Slack) ──
  {
    type: 'string',
    name: 'webhook',
    label: 'Webhook URL (Discord or Slack)',
    helpText:
      'Paste a Discord or Slack webhook URL to stream mod actions to a channel in real time. Leave blank to disable.',
  },
  {
    type: 'boolean',
    name: 'webhookEnabled',
    label:
      'Whether to send mod actions to the webhook payload (Enabled by default, if disabled mod actions will not be sent to the webhook payload.)',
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
    label: 'Ignore list (comma-separated usernames, don\'t include u/)',
    helpText:
      'Add Reddit usernames (case-insensitive) separated by commas to skip them from webhook payloads (example: username1, username2, username3). This is totally optional.',
  },
  {
    type: 'string',
    name: 'webhookRolePing',
    label: 'Discord Role ID to Ping',
    helpText:
      'Enter a Discord Role ID to ping when a mod action occurs. Leave blank to disable. This is totally optional.',
  },
];
