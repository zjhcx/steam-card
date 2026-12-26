import type { PersonaStatus, SteamGame, SteamProfileData } from './types.js';

const STEAM_API_BASE = 'https://api.steampowered.com';
const REQUEST_TIMEOUT_MS = 6000;
const PROFILE_CACHE_TTL_MS = 5 * 60 * 1000;
const IMAGE_CACHE_TTL_MS = 60 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const profileCache = new Map<string, CacheEntry<SteamProfileData>>();
const imageCache = new Map<string, CacheEntry<string>>();

export class SteamServiceError extends Error {
  constructor(
    public readonly code:
      | 'MISSING_API_KEY'
      | 'MISSING_STEAM_ID'
      | 'INVALID_STEAM_ID'
      | 'NOT_FOUND'
      | 'API_ERROR',
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = 'SteamServiceError';
  }
}

export interface ParsedSteamIdentifier {
  type: 'steamid64' | 'vanity' | 'demo';
  value: string;
}

/**
 * Accepts:
 * - "demo"
 * - 17-digit Steam64 ID (e.g. 76561198000000000)
 * - Full profile URL (https://steamcommunity.com/profiles/76561198... or /id/custom)
 * - Vanity URL name (e.g. gabelogannewell)
 */
export function parseSteamIdentifier(raw?: string | null): ParsedSteamIdentifier | null {
  const input = (raw ?? '').trim();
  if (!input) return null;

  if (input.toLowerCase() === 'demo') {
    return { type: 'demo', value: 'demo' };
  }

  // Strip trailing .svg if passed through /card/:id.svg
  const cleaned = input.replace(/\.svg$/i, '').trim();
  if (cleaned.toLowerCase() === 'demo') {
    return { type: 'demo', value: 'demo' };
  }

  // Exact 17-digit SteamID64
  if (/^\d{17}$/.test(cleaned)) {
    return { type: 'steamid64', value: cleaned };
  }

  // Full Steam Community URL
  const profileMatch = cleaned.match(/steamcommunity\.com\/profiles\/(\d{17})(?:\/|$|\?)/i);
  if (profileMatch) {
    return { type: 'steamid64', value: profileMatch[1] };
  }

  const vanityMatch = cleaned.match(/steamcommunity\.com\/id\/([a-zA-Z0-9_-]+)(?:\/|$|\?)/i);
  if (vanityMatch) {
    return { type: 'vanity', value: vanityMatch[1] };
  }

  // Plain vanity name
  if (/^[a-zA-Z0-9_-]{2,64}$/.test(cleaned)) {
    return { type: 'vanity', value: cleaned };
  }

  return null;
}

export function mapPersonaStatus(personaState: number, gameExtraInfo?: string): PersonaStatus {
  if (gameExtraInfo && gameExtraInfo.trim().length > 0) {
    return 'ingame';
  }
  switch (personaState) {
    case 1:
    case 5:
    case 6:
      return 'online';
    case 2:
    case 3:
    case 4:
      return 'away';
    default:
      return 'offline';
  }
}

export function buildDemoProfile(): SteamProfileData {
  return {
    steamId: '76561197960287930',
    personaName: 'CyberGamer · 演示账号',
    profileUrl: 'https://steamcommunity.com/id/demo',
    avatarUrl: '',
    personaState: 1,
    status: 'ingame',
    gameExtraInfo: 'Black Myth: Wukong',
    countryCode: 'CN',
    timeCreated: 1451606400,
    level: 68,
    totalGames: 142,
    totalPlaytimeMinutes: 184260, // 3,071 hrs
    recentPlaytimeMinutes: 2640, // 44 hrs
    recentGames: [
      {
        appId: 2358720,
        name: 'Black Myth: Wukong',
        playtimeForeverMinutes: 5160,
        playtime2WeeksMinutes: 1320,
      },
      {
        appId: 1245620,
        name: 'ELDEN RING',
        playtimeForeverMinutes: 12840,
        playtime2WeeksMinutes: 780,
      },
      {
        appId: 1091500,
        name: 'Cyberpunk 2077',
        playtimeForeverMinutes: 8940,
        playtime2WeeksMinutes: 540,
      },
    ],
    isPrivate: false,
    isDemo: true,
    fetchedAt: new Date().toISOString(),
  };
}

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const entry = map.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number): void {
  if (map.size > 200) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function fetchJson<T>(url: string, fetcher: typeof fetch = fetch): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetcher(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'steam-card/1.0',
      },
    });
    if (!res.ok) {
      throw new SteamServiceError('API_ERROR', `Steam API HTTP ${res.status}`, 502);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof SteamServiceError) throw err;
    throw new SteamServiceError(
      'API_ERROR',
      err instanceof Error && err.name === 'AbortError'
        ? 'Steam API request timed out'
        : 'Failed to reach Steam API',
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Fetches an external image and converts it into a base64 data URI using Web Standard APIs.
 * Compatible with Cloudflare Workers, Vercel Edge/Node, and GitHub Camo SVG proxy.
 */
export async function fetchImageAsDataUri(
  url: string,
  fetcher: typeof fetch = fetch
): Promise<string | undefined> {
  if (!url) return undefined;
  const cached = getCached(imageCache, url);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetcher(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'steam-card/1.0' },
    });
    if (!res.ok) return undefined;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) return undefined;
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > 512 * 1024) return undefined;
    const dataUri = `data:${contentType.split(';')[0]};base64,${bytesToBase64(new Uint8Array(buffer))}`;
    setCached(imageCache, url, dataUri, IMAGE_CACHE_TTL_MS);
    return dataUri;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

interface ResolveVanityResponse {
  response?: {
    success?: number;
    steamid?: string;
    message?: string;
  };
}

interface PlayerSummary {
  steamid: string;
  personaname: string;
  profileurl: string;
  avatarfull: string;
  personastate: number;
  communityvisibilitystate: number;
  gameextrainfo?: string;
  loccountrycode?: string;
  timecreated?: number;
}

interface GetPlayerSummariesResponse {
  response?: {
    players?: PlayerSummary[];
  };
}

interface GetSteamLevelResponse {
  response?: {
    player_level?: number;
  };
}

interface RawOwnedGame {
  appid: number;
  name?: string;
  playtime_forever?: number;
  playtime_2weeks?: number;
  img_icon_url?: string;
}

interface GetOwnedGamesResponse {
  response?: {
    game_count?: number;
    games?: RawOwnedGame[];
  };
}

interface GetRecentlyPlayedResponse {
  response?: {
    total_count?: number;
    games?: RawOwnedGame[];
  };
}

export async function resolveVanityUrl(
  vanity: string,
  apiKey: string,
  fetcher: typeof fetch = fetch
): Promise<string> {
  const url = `${STEAM_API_BASE}/ISteamUser/ResolveVanityURL/v0001/?key=${encodeURIComponent(
    apiKey
  )}&vanityurl=${encodeURIComponent(vanity)}`;
  const data = await fetchJson<ResolveVanityResponse>(url, fetcher);
  if (data.response?.success === 1 && data.response.steamid) {
    return data.response.steamid;
  }
  throw new SteamServiceError('NOT_FOUND', `Steam user "${vanity}" not found`, 404);
}

export async function fetchSteamProfile(
  rawIdentifier: string | undefined | null,
  apiKey: string | undefined,
  options?: { embedImages?: boolean; fetcher?: typeof fetch; skipCache?: boolean }
): Promise<SteamProfileData> {
  const fetcher = options?.fetcher ?? fetch;
  const parsed = parseSteamIdentifier(rawIdentifier);

  if (!parsed) {
    if (!rawIdentifier || !rawIdentifier.trim()) {
      throw new SteamServiceError(
        'MISSING_STEAM_ID',
        'Please provide a SteamID64, vanity name, or profile URL via ?steamid=',
        400
      );
    }
    throw new SteamServiceError(
      'INVALID_STEAM_ID',
      'Invalid Steam identifier. Use a 17-digit SteamID64, vanity URL name, or profile URL.',
      400
    );
  }

  if (parsed.type === 'demo') {
    return buildDemoProfile();
  }

  if (!apiKey || !apiKey.trim()) {
    throw new SteamServiceError(
      'MISSING_API_KEY',
      'STEAM_API_KEY is not configured. Set it in your Cloudflare/Vercel environment or try ?steamid=demo',
      500
    );
  }

  const key = apiKey.trim();
  const cacheKey = `${parsed.type}:${parsed.value}:${options?.embedImages ? 'img' : 'noimg'}`;
  if (!options?.skipCache) {
    const cached = getCached(profileCache, cacheKey);
    if (cached) return cached;
  }

  const steamId =
    parsed.type === 'steamid64'
      ? parsed.value
      : await resolveVanityUrl(parsed.value, key, fetcher);

  const summaryUrl = `${STEAM_API_BASE}/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(
    key
  )}&steamids=${steamId}`;
  const levelUrl = `${STEAM_API_BASE}/IPlayerService/GetSteamLevel/v1/?key=${encodeURIComponent(
    key
  )}&steamid=${steamId}`;
  const ownedUrl = `${STEAM_API_BASE}/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(
    key
  )}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`;
  const recentUrl = `${STEAM_API_BASE}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${encodeURIComponent(
    key
  )}&steamid=${steamId}&count=3`;

  const [summaryRes, levelRes, ownedRes, recentRes] = await Promise.allSettled([
    fetchJson<GetPlayerSummariesResponse>(summaryUrl, fetcher),
    fetchJson<GetSteamLevelResponse>(levelUrl, fetcher),
    fetchJson<GetOwnedGamesResponse>(ownedUrl, fetcher),
    fetchJson<GetRecentlyPlayedResponse>(recentUrl, fetcher),
  ]);

  if (summaryRes.status === 'rejected') {
    throw summaryRes.reason;
  }

  const player = summaryRes.value.response?.players?.[0];
  if (!player) {
    throw new SteamServiceError('NOT_FOUND', `Steam profile ${steamId} not found`, 404);
  }

  const ownedGames =
    ownedRes.status === 'fulfilled' ? (ownedRes.value.response?.games ?? []) : [];
  const totalGames =
    ownedRes.status === 'fulfilled'
      ? (ownedRes.value.response?.game_count ?? ownedGames.length)
      : 0;
  const totalPlaytimeMinutes = ownedGames.reduce(
    (sum, g) => sum + (g.playtime_forever ?? 0),
    0
  );

  const rawRecent =
    recentRes.status === 'fulfilled' ? (recentRes.value.response?.games ?? []) : [];
  const recentPlaytimeMinutes = rawRecent.reduce(
    (sum, g) => sum + (g.playtime_2weeks ?? 0),
    0
  );

  let recentGames: SteamGame[] = rawRecent.slice(0, 3).map((g) => ({
    appId: g.appid,
    name: g.name || `App ${g.appid}`,
    playtimeForeverMinutes: g.playtime_forever ?? 0,
    playtime2WeeksMinutes: g.playtime_2weeks ?? 0,
    imgIconUrl: g.img_icon_url
      ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg`
      : undefined,
  }));

  // Fallback to top owned games by playtime if no games were played in the last 2 weeks
  if (recentGames.length === 0 && ownedGames.length > 0) {
    recentGames = [...ownedGames]
      .sort((a, b) => (b.playtime_forever ?? 0) - (a.playtime_forever ?? 0))
      .slice(0, 3)
      .map((g) => ({
        appId: g.appid,
        name: g.name || `App ${g.appid}`,
        playtimeForeverMinutes: g.playtime_forever ?? 0,
        imgIconUrl: g.img_icon_url
          ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg`
          : undefined,
      }));
  }

  const level =
    levelRes.status === 'fulfilled' ? (levelRes.value.response?.player_level ?? 0) : 0;

  let avatarDataUri: string | undefined;
  if (options?.embedImages !== false) {
    const [avatarResult, ...iconResults] = await Promise.allSettled([
      fetchImageAsDataUri(player.avatarfull, fetcher),
      ...recentGames.map((g) =>
        g.imgIconUrl ? fetchImageAsDataUri(g.imgIconUrl, fetcher) : Promise.resolve(undefined)
      ),
    ]);
    if (avatarResult.status === 'fulfilled') {
      avatarDataUri = avatarResult.value;
    }
    recentGames = recentGames.map((g, i) => {
      const iconRes = iconResults[i];
      return {
        ...g,
        coverDataUri: iconRes?.status === 'fulfilled' ? iconRes.value : undefined,
      };
    });
  }

  const profile: SteamProfileData = {
    steamId: player.steamid,
    personaName: player.personaname,
    profileUrl: player.profileurl,
    avatarUrl: player.avatarfull,
    avatarDataUri,
    personaState: player.personastate,
    status: mapPersonaStatus(player.personastate, player.gameextrainfo),
    gameExtraInfo: player.gameextrainfo,
    countryCode: player.loccountrycode,
    timeCreated: player.timecreated,
    level,
    totalGames,
    totalPlaytimeMinutes,
    recentPlaytimeMinutes,
    recentGames,
    isPrivate: player.communityvisibilitystate !== 3,
    fetchedAt: new Date().toISOString(),
  };

  if (!options?.skipCache) {
    setCached(profileCache, cacheKey, profile, PROFILE_CACHE_TTL_MS);
  }

  return profile;
}
