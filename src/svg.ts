import { resolveTheme } from './themes.js';
import type {
  CardOptions,
  HideableSection,
  Lang,
  PersonaStatus,
  SteamProfileData,
  ThemePalette,
} from './types.js';

const LABELS = {
  zh: {
    online: '在线',
    ingame: '正在游玩',
    away: '离开',
    offline: '离线',
    games: '游戏总数',
    hours: '总游玩时长',
    recent2w: '近两周',
    recentSection: '最近游玩 / 常玩游戏',
    privateNote: '该用户资料或游戏详情已设为私密',
    noGames: '暂无公开游戏记录',
    level: 'LV',
    hr: '小时',
    demo: 'DEMO',
    poweredBy: 'Steam Card',
    errorTitle: 'Steam 卡片加载失败',
    errorHint: '可使用 ?steamid=demo 预览效果',
  },
  en: {
    online: 'Online',
    ingame: 'In-Game',
    away: 'Away',
    offline: 'Offline',
    games: 'Games',
    hours: 'Total Hours',
    recent2w: 'Last 2 Weeks',
    recentSection: 'Recent / Top Games',
    privateNote: 'Profile or game details are private',
    noGames: 'No public games found',
    level: 'LV',
    hr: 'hrs',
    demo: 'DEMO',
    poweredBy: 'Steam Card',
    errorTitle: 'Steam Card Unavailable',
    errorHint: 'Try ?steamid=demo to preview',
  },
} as const;

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function charDisplayWidth(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x20000 && code <= 0x2fffd) ||
    (code >= 0x1f300 && code <= 0x1faf8)
  ) {
    return 1.8;
  }
  return 1;
}

export function truncateText(text: string, maxUnits: number): string {
  let width = 0;
  let result = '';
  for (const ch of text) {
    const w = charDisplayWidth(ch);
    if (width + w > maxUnits) {
      return result.trimEnd() + '…';
    }
    width += w;
    result += ch;
  }
  return result;
}

export function formatHours(minutes: number): string {
  const hours = minutes / 60;
  if (hours >= 100) return Math.round(hours).toLocaleString('en-US');
  if (hours >= 10) return hours.toFixed(1).replace(/\.0$/, '');
  if (hours > 0) return hours.toFixed(1);
  return '0';
}

function getStatusColor(status: PersonaStatus, theme: ThemePalette): string {
  switch (status) {
    case 'ingame':
      return theme.ingame;
    case 'online':
      return theme.online;
    case 'away':
      return theme.away;
    default:
      return theme.offline;
  }
}

export function parseCardOptions(
  query: URLSearchParams,
  defaults?: { theme?: string; lang?: string }
): CardOptions {
  const themePalette = resolveTheme(
    query.get('theme') ?? defaults?.theme ?? 'dark',
    'dark'
  );
  const rawLang = (query.get('lang') ?? defaults?.lang ?? 'zh').trim().toLowerCase();
  const lang: Lang = rawLang === 'en' ? 'en' : 'zh';

  const validHide = new Set<HideableSection>([
    'avatar',
    'level',
    'stats',
    'recent',
    'status',
    'footer',
  ]);
  const hide = new Set<HideableSection>();
  const hideParam = query.get('hide') ?? '';
  for (const part of hideParam.split(',')) {
    const item = part.trim().toLowerCase() as HideableSection;
    if (validHide.has(item)) hide.add(item);
  }

  const borderParam = (query.get('border') ?? 'true').toLowerCase();
  const border = borderParam !== 'false' && borderParam !== '0';

  const transparentParam = (query.get('transparent') ?? 'false').toLowerCase();
  const transparent = transparentParam === 'true' || transparentParam === '1';

  const compactParam = (query.get('compact') ?? 'false').toLowerCase();
  const compact = compactParam === 'true' || compactParam === '1';

  const rawRadius = Number(query.get('radius') ?? '14');
  const radius = Number.isFinite(rawRadius)
    ? Math.max(0, Math.min(28, Math.round(rawRadius)))
    : 14;

  const title = query.get('title')?.trim() || undefined;

  return {
    theme: themePalette.name,
    lang,
    hide,
    border,
    radius,
    compact,
    transparent,
    title,
  };
}

function renderSteamLogo(x: number, y: number, size: number, color: string): string {
  const scale = size / 24;
  return `
  <g transform="translate(${x}, ${y}) scale(${scale.toFixed(3)})" fill="${color}">
    <path d="M12 2a10 10 0 0 0-9.96 9.04l5.35 2.21a2.82 2.82 0 0 1 1.6-.49l2.43-3.52V9.2a3.78 3.78 0 1 1 3.78 3.78h-.09l-3.47 2.48a2.84 2.84 0 0 1-5.62.45l-3.83-1.58A10 10 0 1 0 12 2Zm-3.17 15.16a2.15 2.15 0 0 0 2.82-1.15 2.15 2.15 0 0 0-.96-2.74l-1.36-.56a1.61 1.61 0 0 1 2.25 1.88 1.61 1.61 0 0 1-2.75.57Zm6.37-5.44a2.52 2.52 0 1 0 0-5.04 2.52 2.52 0 0 0 0 5.04Zm0-.84a1.68 1.68 0 1 1 0-3.36 1.68 1.68 0 0 1 0 3.36Z"/>
  </g>`;
}

export function renderSteamCardSvg(profile: SteamProfileData, options: CardOptions): string {
  const theme = resolveTheme(options.theme);
  const t = LABELS[options.lang];
  const width = 495;
  const padding = 22;

  const showAvatar = !options.hide.has('avatar');
  const showLevel = !options.hide.has('level');
  const showStats = !options.hide.has('stats');
  const showRecent = !options.hide.has('recent') && !options.compact;
  const showStatus = !options.hide.has('status');
  const showFooter = !options.hide.has('footer');

  const statusColor = getStatusColor(profile.status, theme);
  const statusText =
    profile.status === 'ingame' && profile.gameExtraInfo
      ? `${t.ingame} · ${truncateText(profile.gameExtraInfo, 24)}`
      : t[profile.status];

  const recentGames = showRecent ? profile.recentGames.slice(0, 3) : [];
  const headerHeight = showAvatar ? 66 : 48;
  let cursorY = padding + headerHeight;

  const statsY = cursorY + 14;
  if (showStats) {
    cursorY = statsY + 62;
  }

  let recentY = cursorY;
  if (showRecent) {
    recentY = cursorY + 14;
    const rowsHeight = recentGames.length > 0 ? recentGames.length * 36 + 24 : 46;
    cursorY = recentY + rowsHeight;
  }

  const footerHeight = showFooter ? 24 : 0;
  const height = cursorY + padding + footerHeight - (showFooter ? 4 : 8);

  const fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', Roboto, Helvetica, Arial, sans-serif";

  const avatarSize = 58;
  const avatarX = padding;
  const avatarY = padding;
  const textStartX = showAvatar ? avatarX + avatarSize + 16 : padding;
  const displayName = truncateText(options.title || profile.personaName, showLevel ? 22 : 28);

  const avatarBlock = showAvatar
    ? `
    <g>
      <defs>
        <clipPath id="avatar-clip">
          <rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="12" ry="12"/>
        </clipPath>
      </defs>
      <rect x="${avatarX - 1.5}" y="${avatarY - 1.5}" width="${avatarSize + 3}" height="${avatarSize + 3}" rx="13.5" fill="none" stroke="${statusColor}" stroke-width="2" stroke-opacity="0.85"/>
      <rect x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" rx="12" fill="${theme.cardBg}"/>
      ${
        profile.avatarDataUri
          ? `<image href="${profile.avatarDataUri}" x="${avatarX}" y="${avatarY}" width="${avatarSize}" height="${avatarSize}" clip-path="url(#avatar-clip)" preserveAspectRatio="xMidYMid slice"/>`
          : `<text x="${avatarX + avatarSize / 2}" y="${avatarY + avatarSize / 2 + 8}" text-anchor="middle" font-size="22" font-weight="700" fill="${theme.accent}" font-family="${fontFamily}">${escapeXml(
              (profile.personaName || 'S').slice(0, 1).toUpperCase()
            )}</text>`
      }
      ${
        showStatus
          ? `<circle cx="${avatarX + avatarSize - 3}" cy="${avatarY + avatarSize - 3}" r="6" fill="${statusColor}" stroke="${theme.bgStart}" stroke-width="2.5"/>`
          : ''
      }
    </g>`
    : '';

  const levelBadge = showLevel
    ? `
    <g transform="translate(${width - padding - 68}, ${padding + 4})">
      <rect width="68" height="26" rx="13" fill="${theme.badgeBg}" stroke="${theme.accent}" stroke-opacity="0.55" stroke-width="1"/>
      <text x="34" y="17.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.accent}" font-family="${fontFamily}">${t.level} ${profile.level}</text>
    </g>`
    : '';

  const demoBadge = profile.isDemo
    ? `
    <g transform="translate(${width - padding - (showLevel ? 124 : 50)}, ${padding + 7})">
      <rect width="48" height="20" rx="6" fill="${theme.accentSecondary}" fill-opacity="0.2" stroke="${theme.accentSecondary}" stroke-opacity="0.5" stroke-width="1"/>
      <text x="24" y="13.5" text-anchor="middle" font-size="9.5" font-weight="700" letter-spacing="0.6" fill="${theme.accentSecondary}" font-family="${fontFamily}">${t.demo}</text>
    </g>`
    : '';

  const statItems = [
    { label: t.games, value: profile.totalGames.toLocaleString('en-US') },
    { label: t.hours, value: `${formatHours(profile.totalPlaytimeMinutes)} ${t.hr}` },
    { label: t.recent2w, value: `${formatHours(profile.recentPlaytimeMinutes)} ${t.hr}` },
  ];
  const statGap = 10;
  const statWidth = (width - padding * 2 - statGap * 2) / 3;

  const statsBlock = showStats
    ? `
    <g transform="translate(${padding}, ${statsY})">
      ${statItems
        .map((item, idx) => {
          const x = idx * (statWidth + statGap);
          return `
          <rect x="${x.toFixed(1)}" y="0" width="${statWidth.toFixed(1)}" height="54" rx="10" fill="${theme.cardBg}" stroke="${theme.divider}" stroke-width="1"/>
          <text x="${(x + 12).toFixed(1)}" y="21" font-size="11" fill="${theme.muted}" font-family="${fontFamily}">${escapeXml(item.label)}</text>
          <text x="${(x + 12).toFixed(1)}" y="41" font-size="16" font-weight="700" fill="${theme.title}" font-family="${fontFamily}">${escapeXml(item.value)}</text>`;
        })
        .join('')}
    </g>`
    : '';

  const maxRecentMinutes = Math.max(
    1,
    ...recentGames.map((g) => g.playtime2WeeksMinutes || g.playtimeForeverMinutes || 1)
  );

  const recentBlock = showRecent
    ? `
    <g transform="translate(${padding}, ${recentY})">
      <line x1="0" y1="0" x2="${width - padding * 2}" y2="0" stroke="${theme.divider}" stroke-width="1"/>
      <text x="0" y="18" font-size="11.5" font-weight="600" fill="${theme.muted}" font-family="${fontFamily}">${escapeXml(t.recentSection)}</text>
      ${
        recentGames.length === 0
          ? `<text x="0" y="40" font-size="12" fill="${theme.muted}" font-family="${fontFamily}">${escapeXml(
              profile.isPrivate ? t.privateNote : t.noGames
            )}</text>`
          : recentGames
              .map((game, idx) => {
                const rowY = 28 + idx * 36;
                const mins = game.playtime2WeeksMinutes || game.playtimeForeverMinutes;
                const barWidth = width - padding * 2;
                const innerX = game.coverDataUri ? 34 : 0;
                const trackWidth = barWidth - innerX;
                const fillRatio = Math.max(0.06, Math.min(1, mins / maxRecentMinutes));
                const playtimeLabel = `${formatHours(game.playtimeForeverMinutes)} ${t.hr}`;
                return `
                <g transform="translate(0, ${rowY})">
                  ${
                    game.coverDataUri
                      ? `<clipPath id="gclip-${idx}"><rect x="0" y="2" width="24" height="24" rx="5"/></clipPath>
                         <image href="${game.coverDataUri}" x="0" y="2" width="24" height="24" clip-path="url(#gclip-${idx})" preserveAspectRatio="xMidYMid slice"/>`
                      : ''
                  }
                  <text x="${innerX}" y="14" font-size="12.5" font-weight="600" fill="${theme.subtitle}" font-family="${fontFamily}">${escapeXml(truncateText(game.name, 28))}</text>
                  <text x="${barWidth}" y="14" text-anchor="end" font-size="11.5" fill="${theme.muted}" font-family="${fontFamily}">${escapeXml(playtimeLabel)}</text>
                  <rect x="${innerX}" y="21" width="${trackWidth}" height="5" rx="2.5" fill="${theme.barTrack}"/>
                  <rect x="${innerX}" y="21" width="${(trackWidth * fillRatio).toFixed(1)}" height="5" rx="2.5" fill="url(#accent-grad)"/>
                </g>`;
              })
              .join('')
      }
    </g>`
    : '';

  const footerBlock = showFooter
    ? `
    <g transform="translate(${padding}, ${height - 12})">
      ${renderSteamLogo(0, -11, 14, theme.muted)}
      <text x="20" y="0" font-size="10.5" fill="${theme.muted}" font-family="${fontFamily}">${escapeXml(t.poweredBy)} · ${escapeXml(profile.steamId)}</text>
      ${
        profile.countryCode
          ? `<text x="${width - padding * 2}" y="0" text-anchor="end" font-size="10.5" fill="${theme.muted}" font-family="${fontFamily}">${escapeXml(profile.countryCode)}</text>`
          : ''
      }
    </g>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="${escapeXml(profile.personaName)} Steam Card">
  <title>${escapeXml(profile.personaName)} - Steam Card</title>
  <defs>
    <linearGradient id="bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bgStart}"/>
      <stop offset="100%" stop-color="${theme.bgEnd}"/>
    </linearGradient>
    <linearGradient id="accent-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${theme.accent}"/>
      <stop offset="100%" stop-color="${theme.accentSecondary}"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${options.radius}" fill="${
    options.transparent ? 'transparent' : 'url(#bg-grad)'
  }" ${options.border ? `stroke="${theme.border}" stroke-width="1"` : ''}/>
  <rect x="${padding}" y="0.5" width="96" height="3" rx="1.5" fill="url(#accent-grad)"/>
  ${avatarBlock}
  <g>
    <text x="${textStartX}" y="${padding + 24}" font-size="19" font-weight="700" fill="${theme.title}" font-family="${fontFamily}">${escapeXml(displayName)}</text>
    ${
      showStatus
        ? `<circle cx="${textStartX + 4}" cy="${padding + 44}" r="4" fill="${statusColor}"/>
           <text x="${textStartX + 14}" y="${padding + 48}" font-size="12.5" font-weight="500" fill="${statusColor}" font-family="${fontFamily}">${escapeXml(statusText)}</text>`
        : `<text x="${textStartX}" y="${padding + 48}" font-size="12" fill="${theme.muted}" font-family="${fontFamily}">${escapeXml(profile.steamId)}</text>`
    }
  </g>
  ${demoBadge}
  ${levelBadge}
  ${statsBlock}
  ${recentBlock}
  ${footerBlock}
</svg>`;
}

export function renderErrorCardSvg(message: string, options: CardOptions): string {
  const theme = resolveTheme(options.theme);
  const t = LABELS[options.lang];
  const width = 495;
  const height = 132;
  const fontFamily =
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', Roboto, Arial, sans-serif";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="Steam Card Error">
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${options.radius}" fill="${
    options.transparent ? 'transparent' : theme.bgStart
  }" ${options.border ? `stroke="${theme.border}" stroke-width="1"` : ''}/>
  <rect x="22" y="0.5" width="96" height="3" rx="1.5" fill="#ef4444"/>
  ${renderSteamLogo(22, 24, 24, theme.muted)}
  <text x="56" y="42" font-size="16" font-weight="700" fill="${theme.title}" font-family="${fontFamily}">${escapeXml(t.errorTitle)}</text>
  <text x="22" y="74" font-size="12.5" fill="${theme.subtitle}" font-family="${fontFamily}">${escapeXml(truncateText(message, 58))}</text>
  <text x="22" y="102" font-size="11.5" fill="${theme.accent}" font-family="${fontFamily}">${escapeXml(t.errorHint)}</text>
</svg>`;
}
