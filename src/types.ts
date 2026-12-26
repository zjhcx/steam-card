export interface AppEnv {
  STEAM_API_KEY?: string;
  DEFAULT_THEME?: string;
  DEFAULT_LANG?: string;
  DEFAULT_STEAM_ID?: string;
}

export type ThemeName =
  | 'dark'
  | 'light'
  | 'steam'
  | 'tokyo-night'
  | 'dracula'
  | 'nord'
  | 'catppuccin';

export type Lang = 'zh' | 'en';

export interface ThemePalette {
  name: ThemeName;
  label: string;
  bgStart: string;
  bgEnd: string;
  cardBg: string;
  border: string;
  title: string;
  subtitle: string;
  muted: string;
  accent: string;
  accentSecondary: string;
  barTrack: string;
  online: string;
  ingame: string;
  away: string;
  offline: string;
  badgeBg: string;
  badgeText: string;
  divider: string;
}

export type PersonaStatus = 'online' | 'ingame' | 'away' | 'offline';

export interface SteamGame {
  appId: number;
  name: string;
  playtimeForeverMinutes: number;
  playtime2WeeksMinutes?: number;
  imgIconUrl?: string;
  coverDataUri?: string;
}

export interface SteamProfileData {
  steamId: string;
  personaName: string;
  profileUrl: string;
  avatarUrl: string;
  avatarDataUri?: string;
  personaState: number;
  status: PersonaStatus;
  gameExtraInfo?: string;
  countryCode?: string;
  timeCreated?: number;
  level: number;
  totalGames: number;
  totalPlaytimeMinutes: number;
  recentPlaytimeMinutes: number;
  recentGames: SteamGame[];
  isPrivate: boolean;
  isDemo?: boolean;
  fetchedAt: string;
}

export type HideableSection = 'avatar' | 'level' | 'stats' | 'recent' | 'status' | 'footer';

export interface CardOptions {
  theme: ThemeName;
  lang: Lang;
  hide: Set<HideableSection>;
  border: boolean;
  radius: number;
  compact: boolean;
  transparent: boolean;
  title?: string;
}
