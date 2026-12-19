# Website measurement

Analytics runs on production after consent. No backfill. Use GA4 Traffic acquisition by Session campaign, then compare sessions containing the events below. Exclude jf_internal / qa. Avoid adding UTMs to internal links.

Generate inbound YouTube URLs from web/ with `node scripts/youtube-link.mjs /music/ music_the_vibe description`. Use separate campaigns for Music and Tech and separate placements for profile, description and pinned_comment. Keep existing choir01 URLs intact. youtube_landing counts tagged YouTube landings or an untagged YouTube referrer once per page load. Untagged referrals may lack a campaign.

| Event | Meaning |
| --- | --- |
| choir_play | Playback successfully scheduled including a preset or audition. Excludes loops and automatic order restarts |
| choir_export | File generated or download requested. export_format distinguishes midi, wav, stems, json, mp4 and webm. A video preview counts when ready |
| choir_share_copy / choir_share_prompt | Clipboard write succeeded / manual copy dialog offered. Neither confirms delivery |
| gdm_practice_start / gdm_practice_complete | Scheduler started / user stopped after at least one exercise segment. Automatic stops and count-in exits excluded from completions |
| music_archive_enter / music_archive_search | Featured archive link / committed nonempty search. No query text |
| music_song_open | Archive song opened including direct links, once per selection |
| music_listen_open / music_watch_open / music_lyrics_open | Archive panel or featured video player opened. Embedded playback is unverified |
| music_outbound_click | Recognized music service link. Group by destination_type and song_id where available |
| support_lab_click / orpheus_get_click | Ko-fi / Google Play outbound clicks. Do not infer payment or installation |
| subscribe_request_submitted | Reach accepted a request. Confirmation is separate |

Use public SONG-0001 style IDs to join the catalog. No visitor-created titles, files, notes or shared hashes in custom parameters. Use a single custom event per action. GA4 enhanced measurement may also report generic clicks, so do not sum both.

Before publishing run `node --test scripts/measurement.test.mjs`. Smoke test the production build with analytics off and on. Check blocked audio, silent exports, clipboard fallback, multiple loops, count-in cancellation, page hide, manual practice stop, song changes, and outbound links. Compare QA events separately in GA4.
