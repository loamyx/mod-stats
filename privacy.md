# Privacy Policy for mod-stats

*Last updated: December 31, 2026*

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
- The ID of the post or comment acted on, where applicable. It is combined
  with the fields above into a short-lived deduplication key and is not
  used in any report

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
applicable, timestamp, and the subreddit name).

This is the only circumstance under which any data leaves Reddit's
infrastructure, and it only happens when a moderator has explicitly
configured a webhook URL. Disabling the webhook or removing the URL stops
all outbound traffic.

## Data retention

Moderation statistics are retained in Redis for the lifetime of the app's
installation in a subreddit. If the app is uninstalled, the associated data
is removed according to Reddit's Devvit platform retention policies.
Per-day breakdowns used by the weekly digest expire after 100 days.
Deduplication keys are retained for 7 days.

## Who can see the data

Generated reports (stats pages, dashboards, heatmaps) are published to
subreddit wiki pages, and weekly digests are sent to modmail. By default
each report wiki page is restricted to moderators and hidden from the wiki
index. Moderators can change the app's visibility setting so that report
pages follow the subreddit's own wiki permissions instead, which may make
them visible to approved users or the public. The app's menu actions are
available to moderators only.

## Third parties

mod-stats does not share data with any third party, does not include
analytics or tracking code, and does not sell data. The optional Discord
and Slack webhooks send data only to the URL configured by the subreddit's
moderators.

## Contact

For questions about this policy or to report a privacy concern, contact the
developer through the [GitHub repository](https://github.com/loamyx/mod-stats)
issues page.
