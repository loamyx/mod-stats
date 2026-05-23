import { TriggerContext } from '@devvit/public-api';
import { ACTION_LABELS } from './constants.js';

const DISCORD_WEBHOOK_HOSTS = [
  'discord.com',
  'canary.discord.com',
  'ptb.discord.com',
  'discordapp.com',
  'canary.discordapp.com',
  'ptb.discordapp.com',
];

export async function maybeSendDiscordWebhook(
  event: any,
  context: TriggerContext
): Promise<void> {
  const webhookUrl = (await context.settings.get('discordWebhookUrl')) as string;
  if (!webhookUrl) return;

  const isDiscord = DISCORD_WEBHOOK_HOSTS.some((host) =>
    webhookUrl.includes(`://${host}/api/webhooks/`)
  );
  if (!isDiscord) return;

  const notifyOn = ((await context.settings.get('discordNotifyActions')) as string) ?? 'banuser,unbanuser,removelink,removecomment';
  const actionType = (event.action ?? '').toLowerCase();
  const notifySet = new Set(notifyOn.split(',').map((s: string) => s.trim().toLowerCase()));

  if (!notifySet.has('all') && !notifySet.has(actionType)) return;

  const moderator = event.moderator?.name ?? event.moderatorName ?? 'unknown';
  const target = event.targetUser?.name ?? event.targetUserName ?? '';
  const actionLabel = ACTION_LABELS[actionType] ?? actionType;
  const subreddit = event.subreddit?.name ?? '';

  const timestamp = event.createdAt
    ? new Date(event.createdAt).toISOString()
    : new Date().toISOString();

  const description = [
    `**Subreddit:** r/${subreddit}`,
    `**Moderator:** u/${moderator}`,
    target ? `**Target:** u/${target}` : '',
    `**When:** ${timestamp}`,
  ]
    .filter(Boolean)
    .join('\n');

  const payload = {
    embeds: [
      {
        title: `🛡️ ${actionLabel}`,
        description,
        color: actionType.includes('ban') || actionType.includes('remove') || actionType.includes('spam')
          ? 0xe74c3c  // red for destructive actions
          : actionType.includes('approve') || actionType.includes('unban')
          ? 0x2ecc71  // green for constructive
          : 0x3498db, // blue for neutral
        footer: { text: 'mod-stats • Mod Action Logger' },
        timestamp,
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      console.error(`[mod-stats] Discord webhook failed: ${response.status}`);
    }
  } catch (e) {
    console.error('[mod-stats] Discord webhook error:', e);
  }
}
