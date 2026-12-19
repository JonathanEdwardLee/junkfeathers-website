// Example: node scripts/youtube-link.mjs /music/archive/ music_the_vibe description
const [path, campaign, placement] = process.argv.slice(2);
const slug = /^[a-z0-9_-]{1,80}$/;
if (!/^\/(?:[a-z0-9-]+\/)*$/.test(path ?? '') || !slug.test(campaign ?? '') || !slug.test(placement ?? '')) {
  throw new Error('Expected /page/ campaign_name placement using lowercase public labels');
}
const link = new URL(path, 'https://junkfeathers.com');
link.search = new URLSearchParams({
  utm_source: 'youtube', utm_medium: 'social', utm_campaign: campaign, utm_content: placement,
}).toString();
console.log(link.href);
