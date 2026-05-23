import { TriggerContext, ZMember } from '@devvit/public-api';
import { keyDailyCounts, getTopMembers } from './redisHelper.js';

const LEVELS = [
  { threshold: 0, color: '#161b22' },   // empty
  { threshold: 1, color: '#0e4429' },   // light
  { threshold: 5, color: '#006d32' },   // medium
  { threshold: 10, color: '#26a641' },  // bright
  { threshold: 20, color: '#39d353' },  // brightest
];

function colorFor(count: number): string {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (count >= LEVELS[i].threshold) return LEVELS[i].color;
  }
  return LEVELS[0].color;
}

function dayLabel(count: number): string {
  if (count === 0) return 'No actions';
  return `${count} action${count !== 1 ? 's' : ''}`;
}

export async function generateHeatmapHTML(
  context: TriggerContext
): Promise<string> {
  const { redis, settings } = context;
  const tz = ((await settings.get('timezone')) as string) ?? 'America/New_York';

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  // Gather last 90 days of data
  const dayScores: Map<string, number> = new Map();
  for (let offset = 0; offset < 90; offset++) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    const { year, month } = getYearMonth(d, tz);
    const day = String(d.getDate()).padStart(2, '0');
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${day}`;

    const members = await getTopMembers(redis, keyDailyCounts(year, month), 31);
    const match = members.find((m: ZMember) => m.member === day);
    dayScores.set(dateKey, match ? match.score : 0);
  }

  // Build sorted date list (oldest → newest)
  const dates = [...dayScores.keys()].sort();
  if (dates.length === 0) return '<p>No data yet.</p>';

  // Find first Sunday
  const firstDate = new Date(dates[0] + 'T00:00:00');
  const startDay = firstDate.getDay(); // 0=Sun
  const paddedDates: (string | null)[] = [];
  for (let i = 0; i < startDay; i++) paddedDates.push(null);
  for (const d of dates) paddedDates.push(d);

  // Determine column count
  const cols = Math.ceil(paddedDates.length / 7);

  // Build grid (transposed: columns are weeks, rows are days of week)
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let gridHTML = '';
  for (let row = 0; row < 7; row++) {
    gridHTML += '<tr>';
    gridHTML += `<td class="day-label">${days[row]}</td>`;
    for (let col = 0; col < cols; col++) {
      const idx = col * 7 + row;
      const dateStr = paddedDates[idx];
      if (!dateStr) {
        gridHTML += '<td class="cell empty"></td>';
      } else {
        const score = dayScores.get(dateStr) ?? 0;
        const c = colorFor(score);
        gridHTML += `<td class="cell" style="background:${c}" title="${dateStr}: ${dayLabel(score)}"></td>`;
      }
    }
    gridHTML += '</tr>';
  }

  // Month labels
  let monthLabelsHTML = '';
  const months: string[] = [];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < 7; row++) {
      const idx = col * 7 + row;
      const d = paddedDates[idx];
      if (d) {
        const m = parseInt(d.split('-')[1]);
        if (!months[col]) {
          months[col] = monthNames[m - 1];
        }
      }
    }
  }
  monthLabelsHTML = months.map((m, i) => {
    if (!m) return '<td></td>';
    // Only show first occurrence of each month
    if (i > 0 && months[i - 1] === m) return '<td></td>';
    return `<td>${m}</td>`;
  }).join('');

  const totalActions = [...dayScores.values()].reduce((a, b) => a + b, 0);
  const activeDays = [...dayScores.values()].filter((s) => s > 0).length;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Mod Activity Heatmap</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: #0d1117;
    color: #c9d1d9;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    padding: 24px;
  }
  .container { max-width: 900px; margin: 0 auto; }
  h1 { font-size: 1.5rem; margin-bottom: 4px; }
  .subtitle { color: #8b949e; font-size: 0.85rem; margin-bottom: 20px; }
  .stats { display: flex; gap: 24px; margin-bottom: 20px; }
  .stat { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 12px 18px; }
  .stat-value { font-size: 1.4rem; font-weight: 600; }
  .stat-label { font-size: 0.75rem; color: #8b949e; }
  .heatmap { border-collapse: separate; border-spacing: 3px; }
  .cell { width: 13px; height: 13px; border-radius: 2px; }
  .cell.empty { background: transparent; }
  .day-label { font-size: 0.7rem; color: #8b949e; padding-right: 8px; text-align: right; }
  .month-labels { border-collapse: separate; border-spacing: 3px; }
  .month-labels td { font-size: 0.7rem; color: #8b949e; padding-top: 4px; }
  .legend { display: flex; align-items: center; gap: 6px; margin-top: 16px; font-size: 0.75rem; color: #8b949e; }
  .legend .cell { display: inline-block; }
  .footer { margin-top: 32px; font-size: 0.7rem; color: #484f58; }
</style>
</head>
<body>
  <div class="container">
    <h1>🔥 Mod Activity Heatmap</h1>
    <p class="subtitle">Last 90 days — ${tz} timezone</p>
    <div class="stats">
      <div class="stat">
        <div class="stat-value">${totalActions}</div>
        <div class="stat-label">total actions</div>
      </div>
      <div class="stat">
        <div class="stat-value">${activeDays}</div>
        <div class="stat-label">active days</div>
      </div>
      <div class="stat">
        <div class="stat-value">${Math.round(totalActions / Math.max(activeDays, 1))}</div>
        <div class="stat-label">avg actions/day</div>
      </div>
    </div>
    <table class="month-labels"><tr>${monthLabelsHTML}</tr></table>
    <table class="heatmap">${gridHTML}</table>
    <div class="legend">
      <span>Less</span>
      ${LEVELS.map(l => `<span class="cell" style="background:${l.color}"></span>`).join('')}
      <span>More</span>
    </div>
    <p class="footer">Generated by mod-stats</p>
  </div>
</body>
</html>`;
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
