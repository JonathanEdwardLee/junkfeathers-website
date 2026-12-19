import type { APIRoute } from 'astro';
import { tools } from '../data/discovery';

export const GET: APIRoute = ({ site }) => {
  const link = (label: string, path: string) => '[' + label + '](' + new URL(path, site).href + ')';
  const lines = [
    '# Junkfeathers', '',
    '> Music and software for musicians by Jonathan Edward Lee.', '',
    '## Music tools', '',
    ...tools.map(tool => '- ' + link(tool.name, tool.path) + ': ' + tool.summary),
    '', '## Guides and support', '',
    '- ' + link('Orpheus Deck guide', '/orpheus-deck/guide/'),
    '- ' + link('Orpheus Deck support', '/orpheus-deck/support/'),
    '- ' + link('Contact', '/contact/'),
    '', '## Artist and recordings', '',
    '- ' + link('About Junkfeathers', '/about/'),
    '- ' + link('Music', '/music/'),
    '- ' + link('Junkfeathers Reaper Theme', '/reapertheme/') + ' - Free donation-supported dark REAPER 7 DAW theme with calibrated recording meters and a zero-dependency Lua auto-color script.',
    '- ' + link('Songs A-Z', '/music/songs/') + ' - Song pages, recording credits, listening links and available lyrics.',
    '- ' + link('Music archive', '/music/archive/') + ' - Search by project, title and decade.',
    'The archive is in progress. Keep recordings and artist identities distinct. Upload dates do not establish recording dates.', '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
