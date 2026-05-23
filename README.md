# 🛡️ mod-stats

> **The mod log analytics engine that works while you sleep.**
> Zero AI. Zero fluff. Just your mod actions, beautifully surfaced.

[![Devvit](https://img.shields.io/badge/Devvit-0.11+-ff4500?logo=reddit&logoColor=white)](https://developers.reddit.com)
[![License](https://img.shields.io/badge/license-BSD--3-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5+-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

---

## ✨ Why mod-stats?

Most mod-tools dump raw data into a table and call it a day. **mod-stats** is different:

| They do this... | mod-stats does this... |
|---|---|
| 📄 Flat markdown table | 📈 **Interactive Chart.js dashboard** — bar, doughnut, and line charts |
| One-size-fits-all UTC | 🕐 **Timezone-aware** — Pacific? Berlin? Tokyo? It just works |
| Wiki-only output | 🔔 **Real-time Discord webhooks** — bans and removals ping your team instantly |
| "What happened?" | 🔥 **GitHub-style heatmap** — 90-day activity at a glance |
| Manual check-ins | 📬 **Weekly modmail digests** — auto-delivered every Monday |
| Raw numbers | 💚 **Community Health Score™** — constructive vs destructive ratio |

mod-stats doesn't just *show* data — it **surfaces insights** your team can act on.

---

## 🎯 Features

### 📊 Interactive Dashboard
Open from any subreddit menu. Chart.js-powered with three live charts:
- **Bar chart** — top moderators ranked by actions
- **Doughnut chart** — action type breakdown (bans vs approvals vs removals)
- **Line chart** — daily activity trends

Dark-themed, mobile-responsive, zero server dependencies.

### 🔥 Activity Heatmap
GitHub-style contribution grid showing 90 days of moderation activity. Color intensity scales with action count. Perfect for spotting patterns: are weekends quiet? Did a brigade spike removals on Tuesday?

### 📬 Weekly Modmail Digest
Every Monday at 10:00 UTC, your mod team gets a formatted digest in modmail:
- Top 5 moderators for the month
- Action breakdown by type
- Busiest day of the month
- Total action count and active days

Also triggerable manually from the subreddit menu.

### 🔔 Discord Webhook Integration
Stream mod actions to a Discord channel in real time. Color-coded embeds:
- 🔴 Red — destructive (bans, removals, spam)
- 🟢 Green — constructive (approvals, unbans)
- 🔵 Blue — neutral (locks, sticky, flair)
<img width="408" height="204" alt="image" src="https://github.com/user-attachments/assets/4f83e338-4560-46ff-9ce3-8347fa1ee8a1" />

Filter which actions notify: default is bans + removals, or set `all` for everything.

### 💚 Community Health Score™
A single percentage that answers "how's the subreddit doing?" — calculated as constructive actions (approvals + unbans + unmutes) divided by total actions. Displayed on the dashboard with a live color gauge.

### 🕐 Timezone Support
All date bucketing respects your chosen IANA timezone. Pick from US zones, UTC, London, Berlin, Sydney, or Tokyo. No more "yesterday's stats" showing up on today's report.

---

## 📦 What It Tracks

| Category | Tracked Actions |
|---|---|
| **Posts & Comments** | Removals, approvals, spam removals |
| **Users** | Bans, unbans, mutes, unmutes |
| **Content** | Locks, unlocks, sticky, unsticky, distinguish |
| **Team** | Mod invites, removals, acceptances, permission changes |
| **Wiki** | Wiki bans, wiki contributor changes |
| **Flair** | Flair edits |

22 mod action types tracked. New actions appear automatically — no config needed.

---

## 🏗️ Architecture

```
src/
├── main.ts                 # Entry point — triggers, jobs, 5 menu items
├── modActionHandling.ts    # Captures ModAction events → Redis sorted sets
├── modStatsWiki.ts         # Generates the wiki stats page (markdown)
├── dashboard.ts            # Interactive Chart.js dashboard (HTML artifact)
├── heatmap.ts              # 90-day activity grid (HTML artifact)
├── weeklyDigest.ts         # Weekly modmail digest (template)
├── discordWebhook.ts       # Discord webhook integration (fetch)
├── redisHelper.ts          # Sorted-set key builders + query helpers
├── installEvents.ts        # Install/upgrade → schedule jobs (dedup-safe)
├── settings.ts             # App settings (timezone, webhook, wiki config)
├── constants.ts            # Job names, cron schedules, action labels
└── utility.ts              # Shared utilities
```

**Data model:** Pre-aggregated Redis sorted sets. Every mod action immediately increments leaderboards keyed by `{year}-{month}`. Wiki generation, dashboard rendering, and digest composition are all instant reads — no per-request aggregation needed.

---

## 🚀 Quick Start

```bash
# Clone and install
git clone https://github.com/loamyx/mod-stats.git
cd mod-stats
npm install

# Deploy to Devvit
npx devvit upload

# Playtest locally
npx devvit playtest
```

Then install the app on your subreddit. It auto-schedules all jobs on install.

---

## ⚙️ Settings

| Setting | Type | Default | Description |
|---|---|---|---|
| **Wiki Page Name** | string | `mod-stats` | Where stats are published (`/r/yoursub/wiki/{name}`) |
| **Top N Moderators** | number | `10` | How many moderators to rank |
| **Recent Actions Count** | number | `25` | Recent actions to display |
| **Timezone** | select | `America/New_York` | IANA timezone for date calculations |
| **Discord Webhook URL** | string | *(blank)* | Discord webhook endpoint (blank = disabled) |
| **Discord Notify Actions** | string | `banuser,unbanuser,...` | Comma-separated action types or `all` |

---

## 📋 Subreddit Menu Items

| Menu Item | What It Does |
|---|---|
| 📊 **Update Stats Wiki Now** | Instantly refresh the wiki stats page |
| 📈 **Open Dashboard** | Launch the interactive Chart.js dashboard |
| 🔥 **View Activity Heatmap** | Open the 90-day contribution grid |
| 📬 **Send Weekly Digest Now** | Manually trigger the modmail digest |
| 🌐 **Open Stats Wiki** | Quick-navigate to the stats wiki page |

---

## 🔒 Privacy & Performance

- **Zero AI** — no language models, no prompts, no generation. Pure data + math.
- **No external APIs** (except optional Discord webhook). All data stays in Redis.
- **Deduplication** — each mod action is deduped by its Reddit action ID. No double-counting.
- **Pre-aggregation** — sorted sets make all reads O(log N). Dashboard renders in milliseconds regardless of data volume.

---

## 📄 License

BSD-3-Clause © loamyx
