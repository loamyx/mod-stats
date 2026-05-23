import { TriggerContext, ZMember } from '@devvit/public-api';
import { ACTION_LABELS } from './constants.js';
import {
  keyLeaderboard,
  keyActionCounts,
  keyDailyCounts,
  keyTargetCounts,
  getTopMembers,
} from './redisHelper.js';

export async function generateDashboardHTML(
  context: TriggerContext
): Promise<string> {
  const { redis, settings } = context;
  const tz = ((await settings.get('timezone')) as string) ?? 'America/New_York';
  const topN = ((await settings.get('wikiTopN')) as number) ?? 10;

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' });
  const parts = formatter.formatToParts ? formatter.formatToParts(now) : [];
  const get = (type: string) => parts.find((p: any) => p.type === type)?.value ?? '';
  const year = parseInt(get('year'));
  const month = parseInt(get('month'));
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;

  const [topMods, topActions, dailyData, topTargets] = await Promise.all([
    getTopMembers(redis, keyLeaderboard(year, month), topN),
    getTopMembers(redis, keyActionCounts(year, month), 22),
    getTopMembers(redis, keyDailyCounts(year, month), 31),
    getTopMembers(redis, keyTargetCounts(year, month), topN),
  ]);

  const totalActions = topActions.reduce((sum: number, a: ZMember) => sum + a.score, 0);
  const activeDays = dailyData.filter((d: ZMember) => d.score > 0).length;
  const avgPerDay = activeDays > 0 ? Math.round(totalActions / activeDays) : 0;
  const sortedDaily = [...dailyData].sort((a, b) => a.member.localeCompare(b.member));

  // Health score: approvals ÷ (approvals + removals), unbans ÷ total bans, etc
  const getCount = (key: string) => topActions.find((a: ZMember) => a.member === key)?.score ?? 0;
  const approvals = getCount('approvelink') + getCount('approvecomment');
  const removals = getCount('removelink') + getCount('removecomment') + getCount('spamlink') + getCount('spamcomment');
  const constructive = approvals + getCount('unbanuser') + getCount('unmuteuser');
  const destructive = removals + getCount('banuser') + getCount('muteuser');
  const healthPct = totalActions > 0 ? Math.round((constructive / Math.max(constructive + destructive, 1)) * 100) : 50;

  // Chart data
  const modLabels = JSON.stringify(topMods.map((m: ZMember) => m.member));
  const modScores = JSON.stringify(topMods.map((m: ZMember) => m.score));

  const actionLabelsArr = JSON.stringify(topActions.slice(0, 10).map((a: ZMember) => ACTION_LABELS[a.member] ?? a.member));
  const actionScoresArr = JSON.stringify(topActions.slice(0, 10).map((a: ZMember) => a.score));

  const dailyLabels = JSON.stringify(sortedDaily.map((d: ZMember) => `${monthStr}-${d.member}`));
  const dailyScores = JSON.stringify(sortedDaily.map((d: ZMember) => d.score));

  const barColors = JSON.stringify([
    'rgba(52, 152, 219, 0.8)', 'rgba(46, 204, 113, 0.8)', 'rgba(231, 76, 60, 0.8)',
    'rgba(155, 89, 182, 0.8)', 'rgba(241, 196, 15, 0.8)', 'rgba(26, 188, 156, 0.8)',
    'rgba(230, 126, 34, 0.8)', 'rgba(149, 165, 166, 0.8)', 'rgba(52, 73, 94, 0.8)',
    'rgba(243, 156, 18, 0.8)',
  ]);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Mod Stats Dashboard</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: #0d1117;
    color: #c9d1d9;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    padding: 24px;
  }
  .container { max-width: 1100px; margin: 0 auto; }
  h1 { font-size: 1.6rem; margin-bottom: 4px; }
  .subtitle { color: #8b949e; font-size: 0.85rem; margin-bottom: 24px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 28px; }
  .kpi {
    background: #161b22;
    border: 1px solid #30363d;
    border-radius: 10px;
    padding: 16px 20px;
    text-align: center;
  }
  .kpi-value { font-size: 2rem; font-weight: 700; }
  .kpi-label { font-size: 0.75rem; color: #8b949e; margin-top: 4px; }
  .kpi.good .kpi-value { color: #3fb950; }
  .kpi.warn .kpi-value { color: #d29922; }
  .kpi.bad .kpi-value { color: #f85149; }
  .charts { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
  @media (max-width: 700px) { .charts { grid-template-columns: 1fr; } }
  .chart-box {
    background: #161b22;
    border: 1px solid #30363d;
    border-radius: 10px;
    padding: 16px;
  }
  .chart-box h2 { font-size: 0.95rem; margin-bottom: 12px; color: #8b949e; }
  .chart-box canvas { max-height: 280px; }
  .chart-box.full { grid-column: 1 / -1; }
  .footer { margin-top: 32px; font-size: 0.7rem; color: #484f58; text-align: center; }
</style>
</head>
<body>
  <div class="container">
    <h1>🛡️ Mod Stats Dashboard</h1>
    <p class="subtitle">${monthStr} · ${tz} · Generated ${new Date().toISOString()}</p>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-value" style="color:#58a6ff">${totalActions}</div>
        <div class="kpi-label">Total Actions</div>
      </div>
      <div class="kpi">
        <div class="kpi-value" style="color:#3fb950">${activeDays}</div>
        <div class="kpi-label">Active Days</div>
      </div>
      <div class="kpi">
        <div class="kpi-value" style="color:#d29922">${avgPerDay}</div>
        <div class="kpi-label">Avg Actions/Day</div>
      </div>
      <div class="kpi ${healthPct >= 60 ? 'good' : healthPct >= 35 ? 'warn' : 'bad'}">
        <div class="kpi-value">${healthPct}%</div>
        <div class="kpi-label">Community Health</div>
      </div>
    </div>

    <div class="charts">
      <div class="chart-box">
        <h2>Top Moderators</h2>
        <canvas id="modChart"></canvas>
      </div>
      <div class="chart-box">
        <h2>Action Breakdown</h2>
        <canvas id="actionChart"></canvas>
      </div>
      <div class="chart-box full">
        <h2>Daily Activity</h2>
        <canvas id="dailyChart"></canvas>
      </div>
    </div>

    <p class="footer">Generated by mod-stats — automated moderation statistics</p>
  </div>

<script>
new Chart(document.getElementById('modChart'), {
  type: 'bar',
  data: {
    labels: ${modLabels},
    datasets: [{
      label: 'Actions',
      data: ${modScores},
      backgroundColor: ${barColors},
      borderRadius: 4,
    }]
  },
  options: {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, ticks: { color: '#8b949e' }, grid: { color: '#21262d' } },
      x: { ticks: { color: '#8b949e', maxRotation: 45 }, grid: { display: false } }
    }
  }
});

new Chart(document.getElementById('actionChart'), {
  type: 'doughnut',
  data: {
    labels: ${actionLabelsArr},
    datasets: [{
      data: ${actionScoresArr},
      backgroundColor: ${barColors},
      borderColor: '#0d1117',
      borderWidth: 2,
    }]
  },
  options: {
    responsive: true,
    plugins: { legend: { position: 'right', labels: { color: '#8b949e', padding: 12 } } }
  }
});

new Chart(document.getElementById('dailyChart'), {
  type: 'line',
  data: {
    labels: ${dailyLabels},
    datasets: [{
      label: 'Actions',
      data: ${dailyScores},
      borderColor: '#58a6ff',
      backgroundColor: 'rgba(88,166,255,0.1)',
      fill: true,
      tension: 0.3,
      pointRadius: 2,
      pointHoverRadius: 5,
    }]
  },
  options: {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, ticks: { color: '#8b949e' }, grid: { color: '#21262d' } },
      x: { ticks: { color: '#8b949e', maxRotation: 45, maxTicksLimit: 15 }, grid: { display: false } }
    }
  }
});
</script>
</body>
</html>`;
}
