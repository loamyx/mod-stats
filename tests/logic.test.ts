import { describe, expect, it } from 'vitest';
import { renderMonthGrid } from '../src/heatmap.js';
import { buildActionId } from '../src/modActionHandling.js';
import { escapeMarkdown } from '../src/discordWebhook.js';
import { isDiscordWebhook, isValidRoleId, isValidWikiPageName, parseList } from '../src/settings.js';
import { Tally, keyLeaderboard, keyTargetCounts, keyActionCounts } from '../src/redisHelper.js';

describe('renderMonthGrid', () => {
  it('labels January 2027 weeks W53, W1, W2...', () => {
    const grid = renderMonthGrid(2027, 1, new Map());
    const labels = grid.split('\n').filter((l) => /^\| W\d+/.test(l)).map((l) => l.split('|')[1].trim());
    expect(labels).toEqual(['W53', 'W1', 'W2', 'W3', 'W4']);
  });
});

describe('buildActionId', () => {
  const base = {
    action: 'removecomment',
    actionedAt: new Date('2026-12-31T12:00:00.123Z'),
    moderator: { name: 'mod' },
    targetUser: { name: 'user' },
  } as any;

  it('is stable across retries of the same event', () => {
    expect(buildActionId({ ...base })).toBe(buildActionId({ ...base }));
  });
  it('separates bulk actions on the same user in the same second', () => {
    const a = buildActionId({ ...base, targetComment: { id: 't1_a' } });
    const b = buildActionId({ ...base, targetComment: { id: 't1_b' } });
    expect(a).not.toBe(b);
  });
});

describe('settings helpers', () => {
  it('validates role IDs, wiki names and webhook URLs', () => {
    expect(isValidRoleId('123456789012345678')).toBe(true);
    expect(isValidRoleId('everyone> @here')).toBe(false);
    expect(isValidWikiPageName('mod-stats')).toBe(true);
    expect(isValidWikiPageName('mod stats?')).toBe(false);
    expect(isDiscordWebhook('https://discord.com/api/webhooks/1/abc')).toBe(true);
    expect(isDiscordWebhook('https://discord.com.evil.example/api/webhooks/1/abc')).toBe(false);
  });
  it('parses comma lists, dropping u/ prefixes', () => {
    expect(parseList(' AutoModerator, u/Foo ,,')).toEqual(['automoderator', 'foo']);
  });
  it('escapes markdown in usernames', () => {
    expect(escapeMarkdown('some_user_name')).toBe('some\\_user\\_name');
  });
});

describe('Tally', () => {
  const local = { year: 2026, month: 12, day: '31', dateKey: '2026-12-31' };
  const run = (over: Partial<Parameters<Tally['addAction']>[0]>) => {
    const t = new Tally();
    t.addAction({
      actionType: 'approvelink', moderator: 'AutoModerator', target: 'user',
      local, excludedMods: new Set(['automoderator']), countsTarget: false, ...over,
    });
    return (t as any).counts as Map<string, Map<string, number>>;
  };

  it('keeps excluded accounts off the leaderboard but in the totals', () => {
    const counts = run({});
    expect(counts.has(keyLeaderboard(2026, 12))).toBe(false);
    expect(counts.get(keyActionCounts(2026, 12))?.get('approvelink')).toBe(1);
  });
  it('only counts targets for enforcement actions', () => {
    expect(run({}).has(keyTargetCounts(2026, 12))).toBe(false);
    expect(run({ actionType: 'banuser', countsTarget: true }).get(keyTargetCounts(2026, 12))?.get('user')).toBe(1);
  });
});
