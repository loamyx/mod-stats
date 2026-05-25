import { TriggerContext, ZMember } from '@devvit/public-api';
import { keyDailyCounts, getTopMembers } from './redisHelper.js';

const EMOJI_LEVELS = [
  { threshold: 0, emoji: '⬛' },   // 0 actions (in-month, no activity)
  { threshold: 1, emoji: '🟩' },   // 1–4
  { threshold: 5, emoji: '🟨' },   // 5–9
  { threshold: 10, emoji: '🟧' },  // 10–19
  { threshold: 20, emoji: '🟥' },  // 20+
];
const EMPTY_CELL = '·'; // padding for days outside the month

function emojiFor(count: number): string {
  for (let i = EMOJI_LEVELS.length - 1; i >= 0; i--) {
    if (count >= EMOJI_LEVELS[i].threshold) return EMOJI_LEVELS[i].emoji;
  }
  return EMOJI_LEVELS[0].emoji;
}

function getYearMonth(date: Date, tz: string): { year: number; month: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
  });
  const parts = formatter.formatToParts ? formatter.formatToParts(date) : [];
  const get = (type: string) => parts.find((p: any) => p.type === type)?.value ?? '';
  return { year: parseInt(get('year')), month: parseInt(get('month')) };
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * Render one calendar month as a markdown table with weeks as rows
 * (Mon–Sun across the top, week labels W## down the left).
 */
function renderMonthGrid(
  year: number,
  month: number,
  dayScores: Map<string, number>
): string {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // getUTCDay(): Sun=0 ... Sat=6. Convert to ISO Mon=0 ... Sun=6.
  const isoFirstDay = (firstOfMonth.getUTCDay() + 6) % 7;

  type Cell = { day: number | null; score: number };
  const rows: Cell[][] = [];
  let cur: Cell[] = Array(isoFirstDay).fill({ day: null, score: 0 });

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cur.push({ day, score: dayScores.get(key) ?? 0 });
    if (cur.length === 7) {
      rows.push(cur);
      cur = [];
    }
  }
  if (cur.length > 0) {
    while (cur.length < 7) cur.push({ day: null, score: 0 });
    rows.push(cur);
  }

  const startWeek = isoWeekNumber(firstOfMonth);

  const lines: string[] = [];
  lines.push(`### ${MONTH_NAMES[month - 1]} ${year}`);
  lines.push('');
  lines.push('| Week | Mon | Tue | Wed | Thu | Fri | Sat | Sun |');
  lines.push('|---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|');
  rows.forEach((row, idx) => {
    const weekLabel = `W${startWeek + idx}`;
    const cells = row
      .map(c => (c.day === null ? EMPTY_CELL : emojiFor(c.score)))
      .join(' | ');
    lines.push(`| ${weekLabel} | ${cells} |`);
  });
  lines.push('');
  return lines.join('\n');
}

function isoWeekNumber(date: Date): number {
  const tmp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = (tmp.getUTCDay() + 6) % 7;
  tmp.setUTCDate(tmp.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 4));
  const weekDiff = Math.round(
    ((tmp.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7
  );
  return 1 + weekDiff;
}

/**
 * Generate an activity heatmap as three stacked monthly grids
 * (current month and the two previous months).
 */
export async function generateHeatmapMarkdown(
  context: TriggerContext
): Promise<string> {
  const { redis, settings } = context;
  const tz = ((await settings.get('timezone')) as string) ?? 'UTC';
const now = new Date();

  // Figure out which 3 months we need (current + previous 2 in the user's tz).
  // Resolve "current" year/month in the configured timezone FIRST, then do
  // plain integer arithmetic. Doing setMonth() in UTC and only converting at
  // the end shifts months backward when UTC has rolled over but the user's
  // timezone hasn't (e.g. 8pm Eastern is past UTC midnight).
  const current = getYearMonth(now, tz);
  const months: { year: number; month: number }[] = [];
  for (let offset = 2; offset >= 0; offset--) {
    // month is 1..12 here; convert to 0..11 for arithmetic, then back.
    const m0 = current.month - 1 - offset;
    const year = current.year + Math.floor(m0 / 12);
    const month = ((m0 % 12) + 12) % 12 + 1;
    months.push({ year, month });
  }

  // Fetch each month's daily counts once
  const dayScores: Map<string, number> = new Map();
  for (const { year, month } of months) {
    const members = await getTopMembers(redis, keyDailyCounts(year, month), 31);
    for (const m of members) {
      const dateKey = `${year}-${String(month).padStart(2, '0')}-${m.member.padStart(2, '0')}`;
      dayScores.set(dateKey, m.score);
    }
  }

  // Aggregate stats across the 3-month window
  const allScores = [...dayScores.values()];
  const totalActions = allScores.reduce((a, b) => a + b, 0);
  const activeDays = allScores.filter(s => s > 0).length;
  const avg = activeDays > 0 ? Math.round(totalActions / activeDays) : 0;

  const legend = EMOJI_LEVELS
    .filter(l => l.threshold > 0)
    .map(l => {
      if (l.threshold === 1) return `${l.emoji} 1–4`;
      if (l.threshold === 5) return `${l.emoji} 5–9`;
      if (l.threshold === 10) return `${l.emoji} 10–19`;
      if (l.threshold === 20) return `${l.emoji} 20+`;
      return `${l.emoji} ${l.threshold}+`;
    })
    .join('   ');

  const parts: string[] = [
    '# 🔥 Mod Activity Heatmap',
    '',
    `*Last 3 months — ${tz} timezone*`,
    '',
    `**${totalActions}** total actions · **${activeDays}** active days · **${avg}** avg actions per active day`,
    '',
    `**Legend:** ⬛ none   ${legend}   ( · = day outside this month )`,
    '',
  ];

  // Render newest month first so it's the first thing you see
  for (const { year, month } of [...months].reverse()) {
    parts.push(renderMonthGrid(year, month, dayScores));
  }

  parts.push('---');
  parts.push('*Generated by mod-stats*');

  return parts.join('\n');
}
