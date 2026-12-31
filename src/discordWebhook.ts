import type { TriggerContext } from '@devvit/public-api';
import type { ModAction } from '@devvit/protos';
import { ACTION_LABELS } from './constants.js';
import { isDiscordWebhook, isSlackWebhook, isValidRoleId, parseList } from './settings.js';

const MAX_RETRY_WAIT_MS = 3_000;

/** Reddit usernames can contain underscores, which Discord reads as italics. */
export function escapeMarkdown(text: string): string {
  return text.replace(/([\\_*~`|>\[\]()])/g, '\\$1');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** POST JSON, retrying once if the service rate-limits with a short wait. */
async function postJson(url: string, payload: unknown, label: string): Promise<void> {
  const send = () =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

  let response = await send();
  if (response.status === 429) {
    let waitMs = Number(response.headers.get('retry-after')) * 1000;
    if (!Number.isFinite(waitMs) || waitMs <= 0) {
      try {
        waitMs = Number(((await response.json()) as { retry_after?: number }).retry_after) * 1000;
      } catch {
        waitMs = NaN;
      }
    }
    if (Number.isFinite(waitMs) && waitMs > 0 && waitMs <= MAX_RETRY_WAIT_MS) {
      await sleep(waitMs);
      response = await send();
    } else {
      console.error(`[mod-stats] ${label} webhook rate limited; message dropped.`);
      return;
    }
  }
  if (!response.ok) {
    console.error(`[mod-stats] ${label} webhook failed: ${response.status}`);
  }
}

/** Webhook delivery is best effort: failures are logged, never thrown. */
export async function maybeSendWebhook(event: ModAction, context: TriggerContext): Promise<void> {
  try {
    const s = await context.settings.getAll();
    const webhookUrl = typeof s.webhook === 'string' ? s.webhook.trim() : '';
    if (!webhookUrl || s.webhookEnabled === false) return;

    const isSlack = isSlackWebhook(webhookUrl);
    if (!isSlack && !isDiscordWebhook(webhookUrl)) {
      console.error('[mod-stats] Webhook URL is not a Discord or Slack webhook; skipping.');
      return;
    }

    // ── Action filtering ──
    const actionType = (event.action ?? '').toLowerCase();
    const notifySet = new Set(
      parseList(
        typeof s.webhookNotifyActions === 'string'
          ? s.webhookNotifyActions
          : 'banuser,unbanuser,removelink,removecomment'
      )
    );
    if (!notifySet.has('all') && !notifySet.has(actionType)) return;

    // ── Ignore list (moderator or target) ──
    const ignoreList = parseList(s.webhookIgnoreUsers);
    const moderator = event.moderator?.name || 'unknown';
    const target = event.targetUser?.name || '';
    if (ignoreList.includes(moderator.toLowerCase())) return;
    if (target && ignoreList.includes(target.toLowerCase())) return;

    const actionLabel = ACTION_LABELS[actionType] ?? actionType;
    const subreddit = event.subreddit?.name ?? context.subredditName ?? '';
    const timestamp = (event.actionedAt ? new Date(event.actionedAt) : new Date()).toISOString();
    const userUrl = (name: string) => `https://www.reddit.com/u/${encodeURIComponent(name)}`;

    if (isSlack) {
      const text = [
        `*Mod Action:* ${actionLabel}`,
        `*Subreddit:* r/${subreddit}`,
        `*Moderator:* <${userUrl(moderator)}|${moderator}>`,
        target ? `*Target:* <${userUrl(target)}|${target}>` : '',
        `*When:* ${timestamp}`,
      ]
        .filter(Boolean)
        .join('\n');
      await postJson(webhookUrl, { text }, 'Slack');
      return;
    }

    const description = [
      `**Subreddit:** r/${escapeMarkdown(subreddit)}`,
      `**Moderator:** [**${escapeMarkdown(moderator)}**](${userUrl(moderator)})`,
      target ? `**Target:** [**${escapeMarkdown(target)}**](${userUrl(target)})` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const destructive = ['ban', 'remove', 'spam', 'mute'].some((w) => actionType.includes(w));
    const reversal = actionType.startsWith('un') || actionType.includes('approve');
    const color = reversal ? 0x2ecc71 : destructive ? 0xe74c3c : 0x3498db;

    // Only ping a role when the ID is a real snowflake, and tell Discord that
    // this one role is the only mention allowed in the message.
    const roleId = typeof s.webhookRolePing === 'string' ? s.webhookRolePing.trim() : '';
    const ping = isValidRoleId(roleId);

    await postJson(
      webhookUrl,
      {
        ...(ping ? { content: `<@&${roleId}>` } : {}),
        allowed_mentions: { parse: [], roles: ping ? [roleId] : [] },
        embeds: [
          {
            title: `🛡️ ${actionLabel}`,
            description,
            color,
            footer: { text: 'mod-stats • Mod Action Logger' },
            timestamp,
          },
        ],
      },
      'Discord'
    );
  } catch (e) {
    console.error('[mod-stats] Webhook error:', e);
  }
}
