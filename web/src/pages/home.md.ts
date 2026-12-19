import type { APIRoute } from 'astro';
import { tools } from '../data/discovery';

export const GET: APIRoute = ({ site }) => {
  const link = (title: string, path: string) => '[' + title + '](' + new URL(path, site).href + ')';
  const home = [
    '# Junkfeathers', '',
    'Original music and tools for musicians by ' + link('Jonathan Edward Lee', '/about/') + '.', '',
    '## Junkfeathers Tech', '',
    ...tools.map(tool => '- ' + link(tool.name, tool.path) + ' — ' + tool.summary),
    '', 'Orpheus Deck 2.0 is free to try. US Pro pricing is $3.33 monthly or $14.99 lifetime.',
    link('Free vs. Pro', '/orpheus-deck/#compare') + ' · ' + link('Recording guide', '/orpheus-deck/guide/') + ' · ' + link('Support', '/orpheus-deck/support/'),
    '', '## Music', '',
    link('Music', '/music/') + ' · ' + link('Songs A–Z', '/music/songs/') + ' · ' + link('Recordings and collaborations', '/music/archive/'),
    '', link('Contact', '/contact/') + ' · ' + link('Privacy', '/privacy/') + ' · ' + link('Site directory', '/llms.txt'), '',
  ];
  return new Response(home.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
