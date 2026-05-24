# Privacy Policy for mod-stats

*Last updated: May 24, 2026*

mod-stats is a Devvit app that runs entirely on Reddit's Developer Platform.
This policy describes what data the app accesses, where it's stored, and what
(if anything) leaves Reddit's infrastructure.

## What data mod-stats accesses

When installed in a subreddit, mod-stats observes the moderation log for that
subreddit. For each moderator action it records:

- The type of action (e.g. `removelink`, `banuser`, `approvecomment`)
- The moderator's Reddit username
- The timestamp of the action
- Where applicable, the username of the target (the user whose content was
  acted on)
- Reddit's internal action ID, used solely for deduplication

mod-stats does **not** access: post or comment content, private messages,
modmail content, user account details beyond usernames, IP addresses, or any
personally identifying information beyond what Reddit already exposes through
its public moderation log.

## Where data is stored

All data is stored in **Reddit's Devvit Redis**, which is scoped to your
subreddit's installation of the app. Data is not transmitted to the
developer, to any third party, or to any server outside Reddit's
infrastructure — with one exception described below.

## Optional Discord and Slack webhooks

If a moderator configures a Discord or Slack webhook URL in the app's
settings, mod-stats will send a short message to that URL each time a
moderation action occurs in the subreddit. The message contains the same
fields listed above (action type, moderator name, target name where
applicable, timestamp, and a link to the action).

This is the only circumstance under which any data leaves Reddit's
infrastructure, and it only happens when a moderator has explicitly
configured a webhook URL. Disabling the webhook or removing the URL stops
all outbound traffic.

## Data retention

Moderation statistics are retained in Redis for the lifetime of the app's
installation in a subreddit. If the app is uninstalled, the associated data
is removed according to Reddit's Devvit platform retention policies.
Deduplication keys (Reddit action IDs) are retained for 7 days.

## Who can see the data

By default, generated reports (dashboards, heatmaps, weekly digests) are
published to subreddit wiki pages and modmail. The visibility of those wiki
pages is controlled by the subreddit's own wiki permission settings —
moderators can choose to make reports mod-only, approved-users-only, or
fully public.

## Third parties

mod-stats does not share data with any third party, does not include
analytics or tracking code, and does not sell data. The optional Discord
and Slack webhooks send data only to the URL configured by the subreddit's
moderators.

## Contact

For questions about this policy or to report a privacy concern, contact the
developer through the [GitHub repository](https://github.com/loamyx/mod-stats)
issues page.
