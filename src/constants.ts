export const JOBS = {
  WIKI_UPDATE: 'daily-mod-stats-wiki',
  WEEKLY_DIGEST: 'weekly-mod-stats-digest',
  BACKFILL: 'mod-stats-backfill-oneshot',
} as const;

// Wiki refresh: every 6 hours (00:00, 06:00, 12:00, 18:00 UTC)
// Weekly digest: every Monday at 10:00 UTC
export const CRON = {
  WIKI_UPDATE: '0 */6 * * *',
  WEEKLY: '0 10 * * 1',
} as const;

export const REDIS_PREFIX = 'modstats_v2';

export const DEFAULT_TIMEZONE = 'America/New_York';
export const DEFAULT_WIKI_PAGE = 'mod-stats';
export const DEFAULT_EXCLUDED_MODS = 'AutoModerator, reddit, Anti-Evil Operations';

// Backfill: how far back to import, and how much work to do per job run.
export const BACKFILL_MAX_AGE_DAYS = 90;
export const BACKFILL_MAX_ENTRIES = 10_000;
export const BACKFILL_CHUNK_ENTRIES = 1_000;
export const BACKFILL_PAGE_SIZE = 100;

// Per-day breakdown keys (used by the weekly digest) expire after this long.
export const PER_DAY_TTL_SECONDS = 100 * 86_400;
export const DEDUP_TTL_SECONDS = 7 * 86_400;

export const TRACKED_ACTIONS = [
  'removelink',
  'removecomment',
  'approvelink',
  'approvecomment',
  'spamlink',
  'spamcomment',
  'banuser',
  'unbanuser',
  'muteuser',
  'unmuteuser',
  'lock',
  'unlock',
  'sticky',
  'unsticky',
  'distinguish',
  'setpermissions',
  'invitemoderator',
  'removemoderator',
  'acceptmoderatorinvite',
  'editflair',
  'wikibanned',
  'wikicontributor',
] as const;

export type TrackedAction = (typeof TRACKED_ACTIONS)[number];

export const TRACKED_SET: ReadonlySet<string> = new Set<string>(TRACKED_ACTIONS);

// Only these count toward "Most Actioned Users". Approvals, stickies,
// flair edits and the like are not enforcement against a user.
export const ENFORCEMENT_ACTIONS: ReadonlySet<string> = new Set<string>([
  'removelink',
  'removecomment',
  'spamlink',
  'spamcomment',
  'banuser',
  'muteuser',
  'wikibanned',
]);

export const ACTION_LABELS: Record<string, string> = {
  removelink: 'Post Removals',
  removecomment: 'Comment Removals',
  approvelink: 'Post Approvals',
  approvecomment: 'Comment Approvals',
  spamlink: 'Post Spam',
  spamcomment: 'Comment Spam',
  banuser: 'Bans',
  unbanuser: 'Unbans',
  muteuser: 'Mutes',
  unmuteuser: 'Unmutes',
  lock: 'Locks',
  unlock: 'Unlocks',
  sticky: 'Stickied',
  unsticky: 'Unstickied',
  distinguish: 'Distinguished',
  setpermissions: 'Permission Changes',
  invitemoderator: 'Mod Invites',
  removemoderator: 'Mod Removals',
  acceptmoderatorinvite: 'Mod Accepts',
  editflair: 'Flair Edits',
  wikibanned: 'Wiki Bans',
  wikicontributor: 'Wiki Contributors',
};
