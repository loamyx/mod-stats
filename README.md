# Mod Stats — Moderation Analytics for Reddit Communities

A Devvit [(Reddit's Developer Platform)](https://developers.reddit.com/) app
that watches your subreddit's mod log and publishes monthly dashboards,
activity heatmaps, weekly digests, and optional Discord/Slack webhooks — all
as native Reddit content with no external accounts or infrastructure.

**App Link:** https://developers.reddit.com/apps/mod-stats

## Screenshots

| Monthly Dashboard | Activity Heatmap |
|---|---|
| ![Dashboard](https://raw.githubusercontent.com/loamyx/mod-stats/main/src/Dashboard.png) | ![Heatmap](https://raw.githubusercontent.com/loamyx/mod-stats/main/src/Heatmap.png) |

| Discord Webhook | Weekly Modmail Digest |
|---|---|
| ![Discord webhook](https://raw.githubusercontent.com/loamyx/mod-stats/main/src/Discord.png) | ![Modmail digest](https://raw.githubusercontent.com/loamyx/mod-stats/main/src/Digest.png) |

## What you get

- **A monthly insights dashboard** as a wiki page — ranked tables for top
  moderators, action breakdown, daily activity, and most-actioned users, each
  paired with an inline bar graph. Includes a Community Health Score comparing
  constructive actions to destructive ones.
- **A 3-month activity heatmap** as three stacked monthly calendar grids with
  5-level emoji intensity. Spot quiet weekends, unusual spikes, and uneven
  coverage at a glance.
- **A weekly modmail digest** delivered every Monday — top mods, busiest day,
  action breakdown. Triggerable on demand from the subreddit menu.
- **Optional Discord and Slack webhooks** — mod actions stream to your team
  chat in real time as rich embeds (Discord) or plain text (Slack), with
  per-community URL, action filters, ignore list, and role pings.
- **90 days of backfilled history on install** — reports are useful from day
  one, not after a month of accumulated logs.
- **22 tracked mod action types**, deduplicated by Reddit's action ID and
  bucketed in your subreddit's timezone.

All reports publish to subreddit wiki pages or modmail, which means **you
choose who sees them** — mod-only, approved users, or fully public.

## Setup

### 1. Install

Install mod-stats on your subreddit via the
[Devvit App Directory](https://developers.reddit.com/apps/mod-stats).

### 2. Configure

In your subreddit's app settings, set:

- **Wiki Page Name** — base path for published reports (default: `mod-stats`)
- **Timezone** — IANA timezone for date bucketing (default: `America/New_York`)

Hit **Save Changes**. The app immediately schedules a one-shot backfill that
imports the last 90 days of mod actions in the background.

> **Important — wiki compatibility:** mod-stats publishes reports to the 
> classic Reddit wiki. Subreddits created after August 12, 2025 use Reddit's 
> [new wiki experience](https://support.reddithelp.com/hc/en-us/articles/15484260038420-Reddit-wikis-for-your-communities) 
> by default, which doesn't sync with the classic wiki. If your sub is on the 
> new wiki, mod-stats reports will be published but won't appear in your 
> community's main Wiki tab.
>
> Workaround: view reports directly at 
> `https://old.reddit.com/r/your-subreddit/wiki/mod-stats` (or whatever wiki 
> page name you've configured). Older subreddits using the classic wiki see 
> reports normally.

### 3. *(Optional)* Set up Discord or Slack webhooks

In the same settings panel:

- **Webhook URL** — paste your Discord or Slack webhook
- **Webhook Enabled** — toggle on/off
- **Notify Actions** — pick which actions to stream (default: bans + removals)
- **Ignore List** — comma-separated usernames to skip
- **Discord Role ID to Ping** — optional `@mention`

**Discord webhook:** server settings → channel → **Edit Channel** →
**Integrations** → **Webhooks** → **Create Webhook** → copy the URL.

**Slack webhook:** follow [Slack's incoming-webhook guide](https://api.slack.com/messaging/webhooks).


### 4. View your stats

The main wiki page lives at:
`https://www.reddit.com/r/your-subreddit-name/wiki/mod-stats`

The dashboard and heatmap live at:
`/wiki/mod-stats-dashboard` and `/wiki/mod-stats-heatmap`

You can also trigger anything on demand from the **subreddit menu**:

- 📊 **Update Stats Wiki Now** — refresh the monthly stats page
- 📈 **Open Dashboard** — regenerate and open the dashboard
- 🔥 **Open Activity Heatmap** — regenerate and open the heatmap
- 📬 **Send Weekly Digest Now** — send the digest to modmail immediately

## Tracked actions

| Category | Actions |
|---|---|
| **Posts & Comments** | Removals, approvals, spam removals |
| **Users** | Bans, unbans, mutes, unmutes |
| **Content** | Locks, unlocks, sticky, unsticky, distinguish |
| **Team** | Mod invites, removals, acceptances, permission changes |
| **Wiki** | Wiki bans, wiki contributor changes |
| **Flair** | Flair edits |

## Automated schedule

| Feature | Schedule | Output |
|---|---|---|
| Monthly stats wiki page | Daily (auto) or manual | Top mods, action breakdown, most-actioned users, daily activity |
| Weekly digest | Mondays 10:00 UTC (auto) or manual | Modmail PM with top 5 mods, busiest day, action breakdown |
| Discord/Slack webhook | Real-time (per action) | Color-coded embed (Discord) or plain text (Slack) |
| Dashboard | Manual (menu item) | Markdown wiki page with KPI summary and ranked tables |
| Heatmap | Manual (menu item) | Markdown wiki page with three monthly grids |

## Settings reference

| Setting | Type | Default | Description |
|---|---|---|---|
| Wiki Page Name | string | `mod-stats` | Base wiki path for all reports |
| Top N Moderators | number | `10` | How many mods to rank |
| Timezone | select | `America/New_York` | IANA timezone for date bucketing |
| Recent Actions Count | number | `25` | Recent action display limit |
| Webhook URL | string | *(blank)* | Discord or Slack webhook endpoint |
| Webhook Enabled | boolean | `true` | Master on/off |
| Notify Actions | string | `banuser,unbanuser,...` | Comma-separated, or `all` |
| Ignore List | string | *(blank)* | Usernames to skip in webhook notifications |
| Discord Role ID to Ping | string | *(blank)* | Optional role mention |


## What you don't need

- ❌ No external accounts (no Auth0, no analytics dashboards, no third-party services)
- ❌ No API keys
- ❌ No language models or AI generation — outputs are deterministic, pre-aggregated, and private
- ❌ No infrastructure to host — everything runs inside Reddit's Devvit platform

Data stays in Reddit's Devvit Redis, scoped to your subreddit. The only
outbound traffic is to webhook URLs you explicitly configure. See
[PRIVACY.md](./PRIVACY.md) for details.

## Contributing

Pull requests and issues welcome at
[github.com/loamyx/mod-stats](https://github.com/loamyx/mod-stats).

## License

[MIT License](./LICENSE).
