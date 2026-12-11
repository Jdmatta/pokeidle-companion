export const MAX_ACCOUNTS = 4;

export type PokemonType =
  | 'NORMAL'
  | 'FIRE'
  | 'WATER'
  | 'GRASS'
  | 'ELECTRIC'
  | 'ICE'
  | 'FIGHTING'
  | 'POISON'
  | 'GROUND'
  | 'FLYING'
  | 'PSYCHIC'
  | 'BUG'
  | 'ROCK'
  | 'GHOST'
  | 'DRAGON'
  | 'DARK'
  | 'STEEL'
  | 'FAIRY';

export type PotencyTier = 1 | 2 | 3 | 4 | 5;

export type StatKey = 'hp' | 'atk' | 'def' | 'spAtk' | 'spDef' | 'speed';

export interface StatBlock {
  hp?: number;
  atk?: number;
  def?: number;
  spAtk?: number;
  spDef?: number;
  speed?: number;
}

export interface ParsedPokemonSheet {
  species: string;
  nickname?: string;
  level: number;
  types: PokemonType[];
  potency: PotencyTier;
  quality: number;
  ivTotal: number;
  ivs?: StatBlock;
  baseStats?: StatBlock;
  refino?: StatBlock;
  refinoTotal?: number;
  note?: number | null;
  noteLabel?: string;
  isShiny: boolean;
  isLegendary: boolean;
  isOutland?: boolean;
  isMega?: boolean;
  isStarter?: boolean;
  zMove?: {
    type: PokemonType;
    category: 'F' | 'E';
    isStarterHalf?: boolean;
  } | null;
  hasAoE?: boolean;
  hasAo2?: boolean;
  powerPvE?: number;
  powerPvP?: number;
  combatHp?: number;
  source?: 'dom' | 'manual';
  detectedAt: number;
}

export type PokemonVerdict =
  | 'GUARDAR_TREINAR'
  | 'VENDER_MERCADO'
  | 'SACRIFICIO'
  | 'OFERENDA'
  | 'NPC';

export interface PokemonSpeedInfo {
  skillDiscountPct: number;
  move600CooldownSec: number;
  investidaSec: number;
  attackIntervalSec: number;
}

export interface PokemonAnalysis {
  verdict: PokemonVerdict;
  verdictLabel: string;
  verdictColor: 'emerald' | 'sky' | 'amber' | 'violet' | 'slate';
  reasons: string[];
  warnings: string[];
  multiplier: number;
  qualityLabel: string;
  ivTotal: number;
  ivPct: number;
  marketEligible: boolean;
  marketCurrencyRule: 'GEMAS_ONLY' | 'COINS_OR_GEMAS' | 'NOT_ELIGIBLE';
  canUseInBattle: boolean;
  sacrificePoints: number | null;
  speedInfo: PokemonSpeedInfo | null;
}

export interface AccountTelemetry {
  trainerLevel: number | null;
  huntName: string | null;
  huntLevel: number | null;
  xpPerHour: number | null;
  goldPerHour: number | null;
  killsPerHour: number | null;
  seasonalDayName: string | null;
  seasonalType: PokemonType | null;
  inPokemonCenter: boolean;
  disconnected: boolean;
  shiniesSeenSession: number | null;
  shiniesCaughtSession: number | null;
  updatedAt: number;
}

export interface AccountConfig {
  id: string;
  name: string;
  manualLevel: number;
  hasVip: boolean;
  activePokemonTypes: PokemonType[];
}

export interface AccountRuntimeState {
  config: AccountConfig;
  telemetry: AccountTelemetry;
  lastPokemon: ParsedPokemonSheet | null;
  pokemonHistory: ParsedPokemonSheet[];
  status: 'hunting' | 'center' | 'disconnected' | 'idle';
  isLoaded: boolean;
}

export interface CoachTip {
  id: string;
  title: string;
  detail: string;
  severity: 'info' | 'action' | 'warn' | 'critical';
}

export interface ResetTimerInfo {
  id: string;
  label: string;
  scheduleLabel: string;
  remainingMs: number;
  isUrgent: boolean;
  statusNote?: string;
}

export interface AppSettings {
  pokeidleUrl: string;
  minimizeToTray: boolean;
  alertNotifications: boolean;
  novatoMedianLevel: number;
}

export interface PersistedConfig {
  accounts: AccountConfig[];
  settings: AppSettings;
}

export type DrawerTab = 'coach' | 'pokemon' | 'types' | 'timers';

export interface ShellLayout {
  activeTab: 'dashboard' | string;
  drawerOpen: boolean;
  drawerTab: DrawerTab;
}

export interface AppState {
  accounts: AccountRuntimeState[];
  settings: AppSettings;
  layout: ShellLayout;
}
