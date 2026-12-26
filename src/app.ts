import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { fetchSteamProfile, SteamServiceError } from './steam.js';
import { parseCardOptions, renderErrorCardSvg, renderSteamCardSvg } from './svg.js';
import { renderHomePage } from './home.js';
import { THEME_NAMES } from './themes.js';
import type { AppEnv } from './types.js';

const SVG_CACHE_HEADER = 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600';
const ERROR_CACHE_HEADER = 'public, max-age=60, s-maxage=60';

function readEnv(c: { env?: AppEnv }): AppEnv {
  const procEnv =
    typeof process !== 'undefined' && process?.env ? process.env : ({} as Record<string, string | undefined>);
  return {
    STEAM_API_KEY: c.env?.STEAM_API_KEY ?? procEnv.STEAM_API_KEY,
    DEFAULT_THEME: c.env?.DEFAULT_THEME ?? procEnv.DEFAULT_THEME,
    DEFAULT_LANG: c.env?.DEFAULT_LANG ?? procEnv.DEFAULT_LANG,
    DEFAULT_STEAM_ID: c.env?.DEFAULT_STEAM_ID ?? procEnv.DEFAULT_STEAM_ID,
  };
}

export function createApp() {
  const app = new Hono<{ Bindings: AppEnv }>();

  app.use('/api/*', cors());
  app.use('/card/*', cors());

  // Interactive card generator & live preview homepage
  app.get('/', (c) => {
    const env = readEnv(c);
    const origin = new URL(c.req.url).origin;
    return c.html(
      renderHomePage({
        origin,
        defaultTheme: env.DEFAULT_THEME || 'dark',
        defaultLang: env.DEFAULT_LANG || 'zh',
        defaultSteamId: env.DEFAULT_STEAM_ID || 'demo',
        hasApiKey: Boolean(env.STEAM_API_KEY?.trim()),
      })
    );
  });

  // Health check
  app.get('/api/health', (c) => {
    const env = readEnv(c);
    return c.json({
      status: 'ok',
      service: 'steam-card',
      themes: THEME_NAMES,
      hasApiKey: Boolean(env.STEAM_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  // Normalized JSON profile API
  app.get('/api/profile', async (c) => {
    const env = readEnv(c);
    const url = new URL(c.req.url);
    const steamIdParam =
      url.searchParams.get('steamid') ?? url.searchParams.get('id') ?? env.DEFAULT_STEAM_ID;

    try {
      const profile = await fetchSteamProfile(steamIdParam, env.STEAM_API_KEY, {
        embedImages: false,
      });
      return c.json(profile, 200, {
        'Cache-Control': SVG_CACHE_HEADER,
      });
    } catch (err) {
      if (err instanceof SteamServiceError) {
        return c.json(
          { error: err.code, message: err.message },
          err.status as 400 | 404 | 500 | 502
        );
      }
      return c.json({ error: 'INTERNAL_ERROR', message: 'Unexpected server error' }, 500);
    }
  });

  async function handleCardRequest(
    c: { req: { url: string }; env?: AppEnv },
    pathSteamId?: string
  ): Promise<Response> {
    const env = readEnv(c);
    const url = new URL(c.req.url);
    const options = parseCardOptions(url.searchParams, {
      theme: env.DEFAULT_THEME,
      lang: env.DEFAULT_LANG,
    });
    const steamIdParam =
      pathSteamId ??
      url.searchParams.get('steamid') ??
      url.searchParams.get('id') ??
      env.DEFAULT_STEAM_ID;

    try {
      const profile = await fetchSteamProfile(steamIdParam, env.STEAM_API_KEY, {
        embedImages: true,
      });
      const svg = renderSteamCardSvg(profile, options);
      return new Response(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': SVG_CACHE_HEADER,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch (err) {
      const message =
        err instanceof SteamServiceError ? err.message : 'Failed to render Steam card';
      const svg = renderErrorCardSvg(message, options);
      return new Response(svg, {
        status: 200, // Keep 200 so GitHub README renders the SVG error card cleanly
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': ERROR_CACHE_HEADER,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
  }

  app.get('/api/card', (c) => handleCardRequest(c));
  app.get('/api/card.svg', (c) => handleCardRequest(c));
  app.get('/card/:id', (c) => handleCardRequest(c, c.req.param('id')));

  app.notFound((c) => c.json({ error: 'NOT_FOUND', message: 'Route not found' }, 404));

  return app;
}

export const app = createApp();
