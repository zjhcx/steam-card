import { describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import {
  buildDemoProfile,
  fetchSteamProfile,
  mapPersonaStatus,
  parseSteamIdentifier,
} from '../src/steam.js';
import {
  escapeXml,
  formatHours,
  parseCardOptions,
  renderErrorCardSvg,
  renderSteamCardSvg,
  truncateText,
} from '../src/svg.js';
import { THEME_NAMES } from '../src/themes.js';

describe('parseSteamIdentifier', () => {
  it('parses SteamID64, vanity names, full URLs, .svg suffix, and demo', () => {
    expect(parseSteamIdentifier('demo')).toEqual({ type: 'demo', value: 'demo' });
    expect(parseSteamIdentifier('demo.svg')).toEqual({ type: 'demo', value: 'demo' });
    expect(parseSteamIdentifier('76561197960287930')).toEqual({
      type: 'steamid64',
      value: '76561197960287930',
    });
    expect(
      parseSteamIdentifier('https://steamcommunity.com/profiles/76561197960287930/')
    ).toEqual({
      type: 'steamid64',
      value: '76561197960287930',
    });
    expect(
      parseSteamIdentifier('https://steamcommunity.com/id/gabelogannewell')
    ).toEqual({
      type: 'vanity',
      value: 'gabelogannewell',
    });
    expect(parseSteamIdentifier('gabelogannewell.svg')).toEqual({
      type: 'vanity',
      value: 'gabelogannewell',
    });
    expect(parseSteamIdentifier('')).toBeNull();
    expect(parseSteamIdentifier('invalid space name!')).toBeNull();
  });
});

describe('mapPersonaStatus', () => {
  it('prioritizes in-game state when gameExtraInfo is set', () => {
    expect(mapPersonaStatus(0, 'ELDEN RING')).toBe('ingame');
    expect(mapPersonaStatus(1)).toBe('online');
    expect(mapPersonaStatus(3)).toBe('away');
    expect(mapPersonaStatus(0)).toBe('offline');
  });
});

describe('svg helpers', () => {
  it('escapes XML special characters', () => {
    expect(escapeXml(`<A & B "C" 'D'>`)).toBe('&lt;A &amp; B &quot;C&quot; &#39;D&#39;&gt;');
  });

  it('truncates CJK text by display width', () => {
    expect(truncateText('你好世界测试超长字符串', 8)).toBe('你好世界…');
    expect(truncateText('Short', 10)).toBe('Short');
  });

  it('formats playtime hours cleanly', () => {
    expect(formatHours(0)).toBe('0');
    expect(formatHours(90)).toBe('1.5');
    expect(formatHours(600)).toBe('10');
    expect(formatHours(184260)).toBe('3,071');
  });
});

describe('renderSteamCardSvg', () => {
  it('renders valid SVG in standard and compact modes across all themes', () => {
    const profile = buildDemoProfile();
    for (const theme of THEME_NAMES) {
      const options = parseCardOptions(new URLSearchParams({ theme, lang: 'zh' }));
      const svg = renderSteamCardSvg(profile, options);
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
      expect(svg).toContain('Black Myth: Wukong');
    }

    const compactSvg = renderSteamCardSvg(
      profile,
      parseCardOptions(new URLSearchParams({ compact: 'true', transparent: 'true', border: 'false' }))
    );
    expect(compactSvg).toContain('fill="transparent"');
    expect(compactSvg).not.toContain('ELDEN RING');
  });

  it('renders a styled SVG error card', () => {
    const svg = renderErrorCardSvg(
      'Missing STEAM_API_KEY',
      parseCardOptions(new URLSearchParams({ lang: 'en' }))
    );
    expect(svg).toContain('Steam Card Unavailable');
    expect(svg).toContain('Missing STEAM_API_KEY');
  });
});

describe('fetchSteamProfile with mocked fetch', () => {
  it('aggregates profile, level, owned games, and recent games', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('GetPlayerSummaries')) {
        return new Response(
          JSON.stringify({
            response: {
              players: [
                {
                  steamid: '76561197960287930',
                  personaname: 'Gabe <Test>',
                  profileurl: 'https://steamcommunity.com/id/gabelogannewell',
                  avatarfull: 'https://avatars.example.com/gabe.jpg',
                  personastate: 1,
                  communityvisibilitystate: 3,
                  gameextrainfo: 'Half-Life 3',
                  loccountrycode: 'US',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('GetSteamLevel')) {
        return new Response(JSON.stringify({ response: { player_level: 55 } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('GetOwnedGames')) {
        return new Response(
          JSON.stringify({
            response: {
              game_count: 2,
              games: [
                { appid: 440, name: 'Team Fortress 2', playtime_forever: 1200 },
                { appid: 570, name: 'Dota 2', playtime_forever: 2400 },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('GetRecentlyPlayedGames')) {
        return new Response(
          JSON.stringify({
            response: {
              total_count: 1,
              games: [
                {
                  appid: 570,
                  name: 'Dota 2',
                  playtime_forever: 2400,
                  playtime_2weeks: 300,
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('not found', { status: 404 });
    });

    const profile = await fetchSteamProfile('76561197960287930', 'fake-key', {
      embedImages: false,
      skipCache: true,
      fetcher: mockFetch as unknown as typeof fetch,
    });

    expect(profile.personaName).toBe('Gabe <Test>');
    expect(profile.status).toBe('ingame');
    expect(profile.level).toBe(55);
    expect(profile.totalGames).toBe(2);
    expect(profile.totalPlaytimeMinutes).toBe(3600);
    expect(profile.recentPlaytimeMinutes).toBe(300);
    expect(profile.recentGames[0]?.name).toBe('Dota 2');
  });
});

describe('Hono HTTP routes', () => {
  it('serves homepage, health, demo card, /card/:id.svg, and demo profile JSON', async () => {
    const homeRes = await app.request('http://localhost/');
    expect(homeRes.status).toBe(200);
    expect(homeRes.headers.get('content-type')).toContain('text/html');
    expect(await homeRes.text()).toContain('Steam Card');

    const healthRes = await app.request('http://localhost/api/health');
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { status: string; themes: string[] };
    expect(healthJson.status).toBe('ok');
    expect(healthJson.themes).toContain('steam');

    const cardRes = await app.request('http://localhost/api/card?steamid=demo&theme=tokyo-night&lang=en');
    expect(cardRes.status).toBe(200);
    expect(cardRes.headers.get('content-type')).toContain('image/svg+xml');
    const cardSvg = await cardRes.text();
    expect(cardSvg).toContain('<svg');
    expect(cardSvg).toContain('In-Game');

    const aliasRes = await app.request('http://localhost/card/demo.svg');
    expect(aliasRes.status).toBe(200);
    expect(aliasRes.headers.get('content-type')).toContain('image/svg+xml');

    const profileRes = await app.request('http://localhost/api/profile?steamid=demo');
    expect(profileRes.status).toBe(200);
    const profileJson = (await profileRes.json()) as { isDemo: boolean; totalGames: number };
    expect(profileJson.isDemo).toBe(true);
    expect(profileJson.totalGames).toBe(142);

    const missingKeyRes = await app.request('http://localhost/api/card?steamid=76561197960287930');
    expect(missingKeyRes.status).toBe(200);
    expect(await missingKeyRes.text()).toContain('STEAM_API_KEY');
  });
});
