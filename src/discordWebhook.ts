import { TriggerContext } from '@devvit/public-api';
import { ACTION_LABELS } from './constants.js';

const KNOWN_WEBHOOK_HOSTS = [
  'discord.com',
  'canary.discord.com',
  'ptb.discord.com',
  'discordapp.com',
  'canary.discordapp.com',
  'ptb.discordapp.com',
];

function isSlackWebhook(url: string): boolean {
  return url.startsWith('https://hooks.slack.com/');
}

function isDiscordWebhook(url: string): boolean {
  return KNOWN_WEBHOOK_HOSTS.some((host) =>
    url.startsWith(`https://${host}/api/webhooks/`)
  );
}

export async function maybeSendDiscordWebhook(
  event: any,
  context: TriggerContext
): Promise<void> {
  try {
    const webhookUrl = (await context.settings.get('webhook')) as string;
    const webhookEnabled = ((await context.settings.get('webhookEnabled')) as boolean) ?? true;

    if (!webhookUrl) return;
    if (!webhookEnabled) return;

    const isSlack = isSlackWebhook(webhookUrl);
    const isDiscord = isDiscordWebhook(webhookUrl);
    if (!isSlack && !isDiscord) return;

    // ── Action filtering ──
    const notifyOn =
      ((await context.settings.get('webhookNotifyActions')) as string) ??
      'banuser,unbanuser,removelink,removecomment';
    const actionType = (event.action ?? '').toLowerCase();
    const notifySet = new Set(
      notifyOn.split(',').map((s: string) => s.trim().toLowerCase())
    );
    if (!notifySet.has('all') && !notifySet.has(actionType)) return;

    // ── Ignore list ──
    const ignoreListRaw = ((await context.settings.get('webhookIgnoreUsers')) as string) ?? '';
    const ignoreList = ignoreListRaw
      .split(',')
      .map((u: string) => u.trim().toLowerCase())
      .filter(Boolean);

    // ── Data extraction ──
    const moderator = event.moderator?.name ?? event.moderatorName ?? 'unknown';
    const target = event.targetUser?.name ?? event.targetUserName ?? '';
    const actionLabel = ACTION_LABELS[actionType] ?? actionType;
    const subreddit = event.subreddit?.name ?? '';

    // Check ignore list for both moderator and target
    if (ignoreList.includes(moderator.toLowerCase())) {
      console.log(`[mod-stats] Moderator "${moderator}" is in the ignore list. Skipping webhook.`);
      return;
    }
    if (target && ignoreList.includes(target.toLowerCase())) {
      console.log(`[mod-stats] Target "${target}" is in the ignore list. Skipping webhook.`);
      return;
    }

    const timestamp = event.createdAt
      ? new Date(event.createdAt).toISOString()
      : new Date().toISOString();

    // ── Role ping ──
    const rolePing = ((await context.settings.get('webhookRolePing')) as string) ?? '';

    // ── Build payload ──
    if (isSlack) {
      // Slack payload
      const text = [
        `*Mod Action:* ${actionLabel}`,
        `*Subreddit:* r/${subreddit}`,
        `*Moderator:* <https://www.reddit.com/u/${moderator}|${moderator}>`,
        target ? `*Target:* <https://www.reddit.com/u/${target}|${target}>` : '',
        `*When:* ${timestamp}`,
      ]
        .filter(Boolean)
        .join('\n');

      const payload = { text };

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        console.error(`[mod-stats] Slack webhook failed: ${response.status}`);
      }
    } else {
      // Discord payload
      const description = [
        `**Subreddit:** r/${subreddit}`,
        `**Moderator:** [**${moderator}**](https://www.reddit.com/u/${moderator})`,
        target ? `**Target:** [**${target}**](https://www.reddit.com/u/${target})` : '',
        `**When:** ${timestamp}`,
      ]
        .filter(Boolean)
        .join('\n');

      const payload: any = {};
      if (rolePing) {
        payload.content = `<@&${rolePing}>`;
      }
      payload.embeds = [
        {
          title: `🛡️ ${actionLabel}`,
          description,
          color: actionType.includes('ban') || actionType.includes('remove') || actionType.includes('spam')
            ? 0xe74c3c  // red for destructive
            : actionType.includes('approve') || actionType.includes('unban')
            ? 0x2ecc71  // green for constructive
            : 0x3498db, // blue for neutral
          footer: { text: 'mod-stats • Mod Action Logger' },
          timestamp,
        },
      ];

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        console.error(`[mod-stats] Discord webhook failed: ${response.status}`);
      }
    }
  } catch (e) {
    console.error('[mod-stats] Webhook error:', e);
  }
}
