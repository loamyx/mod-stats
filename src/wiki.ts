import type { TriggerContext, WikiPagePermissionLevel } from '@devvit/public-api';
import { keyWikiPerm, resolveSubredditName } from './redisHelper.js';

// @devvit/public-api only exports this enum as a type, so spell out the values.
const SUBREDDIT_PERMISSIONS = 0 as WikiPagePermissionLevel.SUBREDDIT_PERMISSIONS;
const MODS_ONLY = 2 as WikiPagePermissionLevel.MODS_ONLY;

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Create or update a wiki page and apply the configured visibility.
 * Throws if the page could not be written; callers decide how to report it.
 * Returns the page URL.
 */
export async function publishWikiPage(
  context: TriggerContext,
  page: string,
  content: string,
  reason: string,
  modsOnly: boolean
): Promise<string> {
  const { reddit, redis } = context;
  const subredditName = await resolveSubredditName(context);

  try {
    await reddit.updateWikiPage({ subredditName, page, content, reason });
  } catch (updateError) {
    // Most likely the page does not exist yet. If creating also fails, the
    // update error is the informative one (rate limit, size, permissions).
    try {
      await reddit.createWikiPage({ subredditName, page, content, reason });
    } catch (createError) {
      throw new Error(
        `Could not write wiki page "${page}": update failed (${message(updateError)}); ` +
          `create failed (${message(createError)})`
      );
    }
  }

  // Visibility. Remember what we last applied so the page settings (and the
  // mod log) are only touched when something actually needs to change.
  const permKey = keyWikiPerm(page);
  const applied = await redis.get(permKey);
  try {
    if (modsOnly && applied !== 'mods') {
      await reddit.updateWikiPageSettings({
        subredditName,
        page,
        listed: false,
        permLevel: MODS_ONLY,
      });
      await redis.set(permKey, 'mods');
    } else if (!modsOnly && applied === 'mods') {
      await reddit.updateWikiPageSettings({
        subredditName,
        page,
        listed: true,
        permLevel: SUBREDDIT_PERMISSIONS,
      });
      await redis.set(permKey, 'subreddit');
    }
  } catch (e) {
    throw new Error(`Wrote wiki page "${page}" but could not set its visibility: ${message(e)}`);
  }

  return `https://www.reddit.com/r/${subredditName}/wiki/${page}`;
}
