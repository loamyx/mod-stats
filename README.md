# Mod Stats — Moderation Analytics for Reddit Communities

A Devvit [(Reddit's Developer Platform)](https://developers.reddit.com/) app that tracks your subreddit's mod actions and surfaces them as interactive dashboards, GitHub-style heatmaps, Discord & Slack webhooks, weekly digests, and auto-updating wiki pages. Pure data, beautifully surfaced.

App Link: *(pending App Directory listing)*

## Screenshots

| Interactive Dashboard | Activity Heatmap |
|---|---|
| <img width="1104" height="652" alt="image" src="https://github.com/user-attachments/assets/b99de515-77fc-4d8a-a956-84c9587b9a08" /> | 
| <img width="722" height="1416" alt="image" src="https://github.com/user-attachments/assets/07bd00af-d44a-4e64-941a-7aaf568b0664" /> |

| Discord Webhook | Weekly Modmail Digest |
|---|---|
|<img width="804" height="830" alt="image" src="https://github.com/user-attachments/assets/da03a537-80e1-4df6-98b2-55cdb0c97a98" /> |
|<img width="471" height="582" alt="Screenshot 2026-05-24 at 11 47 21 AM" src="https://github.com/user-attachments/assets/3f08792b-1489-4b2a-90c4-272a2c2ae4ef" /> | 


## Setup Instructions

### 1. Install the App

Install mod-stats on your subreddit via the [Devvit App Directory](https://developers.reddit.com/apps/mod-stats) or by running `devvit upload` from the repository.

### 2. Configure Wiki & Timezone

Visit your app settings at `https://developers.reddit.com/r/your-subreddit-name/apps/mod-stats/` and set:

- **Wiki Page Name** — where stats are published (default: `mod-stats`)
- **Timezone** — for date-based calculations (default: Eastern US)

Hit **Save Changes**.

### 3. *(Optional)* Set Up Discord or Slack Webhooks

In the same settings panel:

- **Webhook URL (Discord or Slack)** — paste your webhook URL
- **Webhook Enabled** — toggle on/off per community
- **Notify Actions** — pick which mod actions to stream (default: bans + removals)

#### Getting a Discord Webhook URL

1. Open your Discord server → right-click the target channel → **Edit Channel**
2. Go to **Integrations** → **Webhooks** → **Create Webhook**
3. Give it a name, choose the channel, click **Save**
4. Copy the Webhook URL (looks like `https://discord.com/api/webhooks/...` (provided by Discord))

#### Getting a Slack Webhook URL

You'll need a Slack Incoming Webhook. Follow [Slack's guide](https://api.slack.com/messaging/webhooks) to create one. URLs look like `https://hooks.slack.com/services/...` (provided by Slack).

### 4. View Your Stats

Once mod actions start flowing, visit your stats at `https://www.reddit.com/r/your-subreddit-name/wiki/mod-stats`. You can also use the **subreddit menu items**:

- 📊 **Update Stats Wiki Now** — instant manual refresh
- 📈 **Open Dashboard** — interactive Chart.js charts
- 🔥 **View Activity Heatmap** — 90-day contribution grid
- 📬 **Send Weekly Digest Now** — manual modmail digest

## Details

mod-stats watches your subreddit's moderation log and tracks **22 mod action types**:

| Category | Actions Tracked |
|---|---|
| **Posts & Comments** | Removals, approvals, spam removals |
| **Users** | Bans, unbans, mutes, unmutes |
| **Content** | Locks, unlocks, sticky, unsticky, distinguish |
| **Team** | Mod invites, removals, acceptances, permission changes |
| **Wiki** | Wiki bans, wiki contributor changes |
| **Flair** | Flair edits |

### Automated Deliverables

| Feature | Schedule | What You Get |
|---|---|---|
| **Wiki Page** | Every 6 hours (auto) or manual | Monthly tables: top mods, action breakdown, most actioned users, daily activity |
| **Weekly Digest** | Every Monday 10:00 UTC (auto) or manual | Modmail with top 5 mods, action breakdown, busiest day |
| **Discord/Slack Webhook** | Real-time (every mod action) | Color-coded embed or plain text in your team chat |
| **Dashboard** | On-demand (menu item) | Interactive bar/doughnut/line charts + Community Health Score™ |
| **Heatmap** | On-demand (menu item) | 90-day GitHub-style contribution grid |

### Settings Reference

| Setting | Type | Default | Description |
|---|---|---|---|
| **Wiki Page Name** | string | `mod-stats` | Wiki page path |
| **Top N Moderators** | number | `10` | Mods to rank |
| **Timezone** | select | `America/New_York` | IANA timezone |
| **Recent Actions Count** | number | `25` | Recent action display |
| **Webhook URL (Discord or Slack)** | string | *(blank)* | Webhook endpoint |
| **Webhook Enabled** | boolean | `true` | On/off toggle |
| **Notify Actions** | string | `banuser,unbanuser,...` | Comma-separated or `all` |
| **Ignore List** | string | *(blank)* | Usernames to skip |
| **Discord Role ID to Ping** | string | *(blank)* | Optional role @mention |

## Why Zero AI?

mod-stats uses **no language models, no prompts, no generation**. Everything you see: dashboards, heatmaps, digests, webhook embeds is pure data + math + templates. This means:

- 🔒 **Private** — your mod log data never leaves Redis, never touches an LLM
- ⚡ **Fast** — pre-aggregated sorted sets make every read O(log N)
- 🪨 **Predictable** — the same input always produces the same output
- 🔑 **No API keys needed** — just install and go

## Changelog

**Latest Version:**

- 🔥 GitHub-style activity heatmap (90-day emoji grid with intensity levels)
- 📈 Dashboard with Community Health Score™
- 📬 Weekly modmail digest (auto every Monday + manual trigger)
- 🔔 Discord & Slack webhooks with per-community control
- 🕐 Timezone-aware date bucketing across all surfaces
- #️⃣ 4 subreddit menu items for on-demand access
- 🐛 Fixed ModAction handler event shape bug (data now reaches Redis)
- 🐛 Fixed wiki markdown newline rendering

**Previous Versions:**

- Deduplication by Reddit action ID (prevents double-counting)
- Redis sorted-set data model for instant reads
- Auto-scheduled wiki page updates
- 22 tracked mod action types

## Contributions

Feel free to contribute and improve this project. Pull requests and issues are always welcome at [github.com/loamyx/mod-stats](https://github.com/loamyx/mod-stats).

## License

This source code is licensed under the [BSD-3-Clause License](https://github.com/loamyx/mod-stats/blob/main/LICENSE).
