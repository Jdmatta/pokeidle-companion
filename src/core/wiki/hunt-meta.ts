import { HuntCatalogEntry, PokemonType } from '../types';
import { ALL_TYPES, amplifyHuntEffectiveness, getBaseEffectiveness } from './types';

export interface SpeciesHuntMeta {
  types: PokemonType[];
  stage: 1 | 2 | 3;
  region: string;
}

export interface EnrichedHunt extends HuntCatalogEntry {
  types: PokemonType[];
  stage: 1 | 2 | 3;
  region: string;
  isOutland: boolean;
  stoneDropChancePct: number;
}

const VALID_TYPE_SET = new Set<string>(ALL_TYPES.map((t) => t.id));

/**
 * Curated official PokeIdle species lookup for hunts (types + evolution stage + region).
 * Used to enrich live WebSocket `welcome.hunts` entries when the server catalog only
 * sends `{ slug, nome, nivel }`, and also powers offline route previews before WS sync.
 */
const SPECIES_META: Record<string, SpeciesHuntMeta> = {
  // Kanto (1-151)
  bulbasaur: { types: ['GRASS', 'POISON'], stage: 1, region: 'Kanto' },
  ivysaur: { types: ['GRASS', 'POISON'], stage: 2, region: 'Kanto' },
  venusaur: { types: ['GRASS', 'POISON'], stage: 3, region: 'Kanto' },
  charmander: { types: ['FIRE'], stage: 1, region: 'Kanto' },
  charmeleon: { types: ['FIRE'], stage: 2, region: 'Kanto' },
  charizard: { types: ['FIRE', 'FLYING'], stage: 3, region: 'Kanto' },
  squirtle: { types: ['WATER'], stage: 1, region: 'Kanto' },
  wartortle: { types: ['WATER'], stage: 2, region: 'Kanto' },
  blastoise: { types: ['WATER'], stage: 3, region: 'Kanto' },
  caterpie: { types: ['BUG'], stage: 1, region: 'Kanto' },
  metapod: { types: ['BUG'], stage: 2, region: 'Kanto' },
  butterfree: { types: ['BUG', 'FLYING'], stage: 3, region: 'Kanto' },
  weedle: { types: ['BUG', 'POISON'], stage: 1, region: 'Kanto' },
  kakuna: { types: ['BUG', 'POISON'], stage: 2, region: 'Kanto' },
  beedrill: { types: ['BUG', 'POISON'], stage: 3, region: 'Kanto' },
  pidgey: { types: ['NORMAL', 'FLYING'], stage: 1, region: 'Kanto' },
  pidgeotto: { types: ['NORMAL', 'FLYING'], stage: 2, region: 'Kanto' },
  pidgeot: { types: ['NORMAL', 'FLYING'], stage: 3, region: 'Kanto' },
  rattata: { types: ['NORMAL'], stage: 1, region: 'Kanto' },
  raticate: { types: ['NORMAL'], stage: 3, region: 'Kanto' },
  spearow: { types: ['NORMAL', 'FLYING'], stage: 1, region: 'Kanto' },
  fearow: { types: ['NORMAL', 'FLYING'], stage: 3, region: 'Kanto' },
  ekans: { types: ['POISON'], stage: 1, region: 'Kanto' },
  arbok: { types: ['POISON'], stage: 3, region: 'Kanto' },
  pikachu: { types: ['ELECTRIC'], stage: 2, region: 'Kanto' },
  raichu: { types: ['ELECTRIC'], stage: 3, region: 'Kanto' },
  sandshrew: { types: ['GROUND'], stage: 1, region: 'Kanto' },
  sandslash: { types: ['GROUND'], stage: 3, region: 'Kanto' },
  nidoran: { types: ['POISON'], stage: 1, region: 'Kanto' },
  nidorina: { types: ['POISON'], stage: 2, region: 'Kanto' },
  nidoqueen: { types: ['POISON', 'GROUND'], stage: 3, region: 'Kanto' },
  nidorino: { types: ['POISON'], stage: 2, region: 'Kanto' },
  nidoking: { types: ['POISON', 'GROUND'], stage: 3, region: 'Kanto' },
  clefairy: { types: ['FAIRY'], stage: 2, region: 'Kanto' },
  clefable: { types: ['FAIRY'], stage: 3, region: 'Kanto' },
  vulpix: { types: ['FIRE'], stage: 1, region: 'Kanto' },
  ninetales: { types: ['FIRE'], stage: 3, region: 'Kanto' },
  jigglypuff: { types: ['NORMAL', 'FAIRY'], stage: 2, region: 'Kanto' },
  wigglytuff: { types: ['NORMAL', 'FAIRY'], stage: 3, region: 'Kanto' },
  zubat: { types: ['POISON', 'FLYING'], stage: 1, region: 'Kanto' },
  golbat: { types: ['POISON', 'FLYING'], stage: 2, region: 'Kanto' },
  oddish: { types: ['GRASS', 'POISON'], stage: 1, region: 'Kanto' },
  gloom: { types: ['GRASS', 'POISON'], stage: 2, region: 'Kanto' },
  vileplume: { types: ['GRASS', 'POISON'], stage: 3, region: 'Kanto' },
  paras: { types: ['BUG', 'GRASS'], stage: 1, region: 'Kanto' },
  parasect: { types: ['BUG', 'GRASS'], stage: 3, region: 'Kanto' },
  venonat: { types: ['BUG', 'POISON'], stage: 1, region: 'Kanto' },
  venomoth: { types: ['BUG', 'POISON'], stage: 3, region: 'Kanto' },
  diglett: { types: ['GROUND'], stage: 1, region: 'Kanto' },
  dugtrio: { types: ['GROUND'], stage: 3, region: 'Kanto' },
  meowth: { types: ['NORMAL'], stage: 1, region: 'Kanto' },
  persian: { types: ['NORMAL'], stage: 3, region: 'Kanto' },
  psyduck: { types: ['WATER'], stage: 1, region: 'Kanto' },
  golduck: { types: ['WATER'], stage: 3, region: 'Kanto' },
  mankey: { types: ['FIGHTING'], stage: 1, region: 'Kanto' },
  primeape: { types: ['FIGHTING'], stage: 2, region: 'Kanto' },
  growlithe: { types: ['FIRE'], stage: 1, region: 'Kanto' },
  arcanine: { types: ['FIRE'], stage: 3, region: 'Kanto' },
  poliwag: { types: ['WATER'], stage: 1, region: 'Kanto' },
  poliwhirl: { types: ['WATER'], stage: 2, region: 'Kanto' },
  poliwrath: { types: ['WATER', 'FIGHTING'], stage: 3, region: 'Kanto' },
  abra: { types: ['PSYCHIC'], stage: 1, region: 'Kanto' },
  kadabra: { types: ['PSYCHIC'], stage: 2, region: 'Kanto' },
  alakazam: { types: ['PSYCHIC'], stage: 3, region: 'Kanto' },
  machop: { types: ['FIGHTING'], stage: 1, region: 'Kanto' },
  machoke: { types: ['FIGHTING'], stage: 2, region: 'Kanto' },
  machamp: { types: ['FIGHTING'], stage: 3, region: 'Kanto' },
  bellsprout: { types: ['GRASS', 'POISON'], stage: 1, region: 'Kanto' },
  weepinbell: { types: ['GRASS', 'POISON'], stage: 2, region: 'Kanto' },
  victreebel: { types: ['GRASS', 'POISON'], stage: 3, region: 'Kanto' },
  tentacool: { types: ['WATER', 'POISON'], stage: 1, region: 'Kanto' },
  tentacruel: { types: ['WATER', 'POISON'], stage: 3, region: 'Kanto' },
  geodude: { types: ['ROCK', 'GROUND'], stage: 1, region: 'Kanto' },
  graveler: { types: ['ROCK', 'GROUND'], stage: 2, region: 'Kanto' },
  golem: { types: ['ROCK', 'GROUND'], stage: 3, region: 'Kanto' },
  ponyta: { types: ['FIRE'], stage: 1, region: 'Kanto' },
  rapidash: { types: ['FIRE'], stage: 3, region: 'Kanto' },
  slowpoke: { types: ['WATER', 'PSYCHIC'], stage: 1, region: 'Kanto' },
  slowbro: { types: ['WATER', 'PSYCHIC'], stage: 3, region: 'Kanto' },
  magnemite: { types: ['ELECTRIC', 'STEEL'], stage: 1, region: 'Kanto' },
  magneton: { types: ['ELECTRIC', 'STEEL'], stage: 2, region: 'Kanto' },
  farfetchd: { types: ['NORMAL', 'FLYING'], stage: 3, region: 'Kanto' },
  doduo: { types: ['NORMAL', 'FLYING'], stage: 1, region: 'Kanto' },
  dodrio: { types: ['NORMAL', 'FLYING'], stage: 3, region: 'Kanto' },
  seel: { types: ['WATER'], stage: 1, region: 'Kanto' },
  dewgong: { types: ['WATER', 'ICE'], stage: 3, region: 'Kanto' },
  grimer: { types: ['POISON'], stage: 1, region: 'Kanto' },
  muk: { types: ['POISON'], stage: 3, region: 'Kanto' },
  shellder: { types: ['WATER'], stage: 1, region: 'Kanto' },
  cloyster: { types: ['WATER', 'ICE'], stage: 3, region: 'Kanto' },
  gastly: { types: ['GHOST', 'POISON'], stage: 1, region: 'Kanto' },
  haunter: { types: ['GHOST', 'POISON'], stage: 2, region: 'Kanto' },
  gengar: { types: ['GHOST', 'POISON'], stage: 3, region: 'Kanto' },
  onix: { types: ['ROCK', 'GROUND'], stage: 1, region: 'Kanto' },
  drowzee: { types: ['PSYCHIC'], stage: 1, region: 'Kanto' },
  hypno: { types: ['PSYCHIC'], stage: 3, region: 'Kanto' },
  krabby: { types: ['WATER'], stage: 1, region: 'Kanto' },
  kingler: { types: ['WATER'], stage: 3, region: 'Kanto' },
  voltorb: { types: ['ELECTRIC'], stage: 1, region: 'Kanto' },
  electrode: { types: ['ELECTRIC'], stage: 3, region: 'Kanto' },
  exeggcute: { types: ['GRASS', 'PSYCHIC'], stage: 1, region: 'Kanto' },
  exeggutor: { types: ['GRASS', 'PSYCHIC'], stage: 3, region: 'Kanto' },
  cubone: { types: ['GROUND'], stage: 1, region: 'Kanto' },
  marowak: { types: ['GROUND'], stage: 3, region: 'Kanto' },
  hitmonlee: { types: ['FIGHTING'], stage: 3, region: 'Kanto' },
  hitmonchan: { types: ['FIGHTING'], stage: 3, region: 'Kanto' },
  lickitung: { types: ['NORMAL'], stage: 1, region: 'Kanto' },
  koffing: { types: ['POISON'], stage: 1, region: 'Kanto' },
  weezing: { types: ['POISON'], stage: 3, region: 'Kanto' },
  rhyhorn: { types: ['GROUND', 'ROCK'], stage: 1, region: 'Kanto' },
  rhydon: { types: ['GROUND', 'ROCK'], stage: 2, region: 'Kanto' },
  chansey: { types: ['NORMAL'], stage: 2, region: 'Kanto' },
  tangela: { types: ['GRASS'], stage: 1, region: 'Kanto' },
  kangaskhan: { types: ['NORMAL'], stage: 3, region: 'Kanto' },
  horsea: { types: ['WATER'], stage: 1, region: 'Kanto' },
  seadra: { types: ['WATER'], stage: 2, region: 'Kanto' },
  goldeen: { types: ['WATER'], stage: 1, region: 'Kanto' },
  seaking: { types: ['WATER'], stage: 3, region: 'Kanto' },
  staryu: { types: ['WATER'], stage: 1, region: 'Kanto' },
  starmie: { types: ['WATER', 'PSYCHIC'], stage: 3, region: 'Kanto' },
  mrmime: { types: ['PSYCHIC', 'FAIRY'], stage: 3, region: 'Kanto' },
  scyther: { types: ['BUG', 'FLYING'], stage: 1, region: 'Kanto' },
  jynx: { types: ['ICE', 'PSYCHIC'], stage: 3, region: 'Kanto' },
  electabuzz: { types: ['ELECTRIC'], stage: 2, region: 'Kanto' },
  magmar: { types: ['FIRE'], stage: 2, region: 'Kanto' },
  pinsir: { types: ['BUG'], stage: 3, region: 'Kanto' },
  tauros: { types: ['NORMAL'], stage: 3, region: 'Kanto' },
  magikarp: { types: ['WATER'], stage: 1, region: 'Kanto' },
  gyarados: { types: ['WATER', 'FLYING'], stage: 3, region: 'Kanto' },
  lapras: { types: ['WATER', 'ICE'], stage: 3, region: 'Kanto' },
  ditto: { types: ['NORMAL'], stage: 3, region: 'Kanto' },
  eevee: { types: ['NORMAL'], stage: 1, region: 'Kanto' },
  vaporeon: { types: ['WATER'], stage: 3, region: 'Kanto' },
  jolteon: { types: ['ELECTRIC'], stage: 3, region: 'Kanto' },
  flareon: { types: ['FIRE'], stage: 3, region: 'Kanto' },
  porygon: { types: ['NORMAL'], stage: 1, region: 'Kanto' },
  omanyte: { types: ['ROCK', 'WATER'], stage: 1, region: 'Kanto' },
  omastar: { types: ['ROCK', 'WATER'], stage: 3, region: 'Kanto' },
  kabuto: { types: ['ROCK', 'WATER'], stage: 1, region: 'Kanto' },
  kabutops: { types: ['ROCK', 'WATER'], stage: 3, region: 'Kanto' },
  aerodactyl: { types: ['ROCK', 'FLYING'], stage: 3, region: 'Kanto' },
  snorlax: { types: ['NORMAL'], stage: 3, region: 'Kanto' },
  dratini: { types: ['DRAGON'], stage: 1, region: 'Kanto' },
  dragonair: { types: ['DRAGON'], stage: 2, region: 'Kanto' },
  dragonite: { types: ['DRAGON', 'FLYING'], stage: 3, region: 'Kanto' },
  // Johto (152-251)
  chikorita: { types: ['GRASS'], stage: 1, region: 'Johto' },
  bayleef: { types: ['GRASS'], stage: 2, region: 'Johto' },
  meganium: { types: ['GRASS'], stage: 3, region: 'Johto' },
  cyndaquil: { types: ['FIRE'], stage: 1, region: 'Johto' },
  quilava: { types: ['FIRE'], stage: 2, region: 'Johto' },
  typhlosion: { types: ['FIRE'], stage: 3, region: 'Johto' },
  totodile: { types: ['WATER'], stage: 1, region: 'Johto' },
  croconaw: { types: ['WATER'], stage: 2, region: 'Johto' },
  feraligatr: { types: ['WATER'], stage: 3, region: 'Johto' },
  sentret: { types: ['NORMAL'], stage: 1, region: 'Johto' },
  furret: { types: ['NORMAL'], stage: 3, region: 'Johto' },
  hoothoot: { types: ['NORMAL', 'FLYING'], stage: 1, region: 'Johto' },
  noctowl: { types: ['NORMAL', 'FLYING'], stage: 3, region: 'Johto' },
  ledyba: { types: ['BUG', 'FLYING'], stage: 1, region: 'Johto' },
  spinarak: { types: ['BUG', 'POISON'], stage: 1, region: 'Johto' },
  crobat: { types: ['POISON', 'FLYING'], stage: 3, region: 'Johto' },
  chinchou: { types: ['WATER', 'ELECTRIC'], stage: 1, region: 'Johto' },
  lanturn: { types: ['WATER', 'ELECTRIC'], stage: 3, region: 'Johto' },
  mareep: { types: ['ELECTRIC'], stage: 1, region: 'Johto' },
  flaaffy: { types: ['ELECTRIC'], stage: 2, region: 'Johto' },
  ampharos: { types: ['ELECTRIC'], stage: 3, region: 'Johto' },
  marill: { types: ['WATER', 'FAIRY'], stage: 2, region: 'Johto' },
  azumarill: { types: ['WATER', 'FAIRY'], stage: 3, region: 'Johto' },
  sudowoodo: { types: ['ROCK'], stage: 3, region: 'Johto' },
  hoppip: { types: ['GRASS', 'FLYING'], stage: 1, region: 'Johto' },
  wooper: { types: ['WATER', 'GROUND'], stage: 1, region: 'Johto' },
  quagsire: { types: ['WATER', 'GROUND'], stage: 3, region: 'Johto' },
  espeon: { types: ['PSYCHIC'], stage: 3, region: 'Johto' },
  umbreon: { types: ['DARK'], stage: 3, region: 'Johto' },
  murkrow: { types: ['DARK', 'FLYING'], stage: 1, region: 'Johto' },
  misdreavus: { types: ['GHOST'], stage: 1, region: 'Johto' },
  pineco: { types: ['BUG'], stage: 1, region: 'Johto' },
  forretress: { types: ['BUG', 'STEEL'], stage: 3, region: 'Johto' },
  gligar: { types: ['GROUND', 'FLYING'], stage: 1, region: 'Johto' },
  steelix: { types: ['STEEL', 'GROUND'], stage: 3, region: 'Johto' },
  snubbull: { types: ['FAIRY'], stage: 1, region: 'Johto' },
  scizor: { types: ['BUG', 'STEEL'], stage: 3, region: 'Johto' },
  heracross: { types: ['BUG', 'FIGHTING'], stage: 3, region: 'Johto' },
  sneasel: { types: ['DARK', 'ICE'], stage: 1, region: 'Johto' },
  teddiursa: { types: ['NORMAL'], stage: 1, region: 'Johto' },
  ursaring: { types: ['NORMAL'], stage: 2, region: 'Johto' },
  slugma: { types: ['FIRE'], stage: 1, region: 'Johto' },
  magcargo: { types: ['FIRE', 'ROCK'], stage: 3, region: 'Johto' },
  swinub: { types: ['ICE', 'GROUND'], stage: 1, region: 'Johto' },
  piloswine: { types: ['ICE', 'GROUND'], stage: 2, region: 'Johto' },
  skarmory: { types: ['STEEL', 'FLYING'], stage: 3, region: 'Johto' },
  houndour: { types: ['DARK', 'FIRE'], stage: 1, region: 'Johto' },
  houndoom: { types: ['DARK', 'FIRE'], stage: 3, region: 'Johto' },
  kingdra: { types: ['WATER', 'DRAGON'], stage: 3, region: 'Johto' },
  phanpy: { types: ['GROUND'], stage: 1, region: 'Johto' },
  donphan: { types: ['GROUND'], stage: 3, region: 'Johto' },
  blissey: { types: ['NORMAL'], stage: 3, region: 'Johto' },
  larvitar: { types: ['ROCK', 'GROUND'], stage: 1, region: 'Johto' },
  pupitar: { types: ['ROCK', 'GROUND'], stage: 2, region: 'Johto' },
  tyranitar: { types: ['ROCK', 'DARK'], stage: 3, region: 'Johto' },
  // Hoenn / Sinnoh / Unova+ staples
  treecko: { types: ['GRASS'], stage: 1, region: 'Hoenn' },
  grovyle: { types: ['GRASS'], stage: 2, region: 'Hoenn' },
  sceptile: { types: ['GRASS'], stage: 3, region: 'Hoenn' },
  torchic: { types: ['FIRE'], stage: 1, region: 'Hoenn' },
  combusken: { types: ['FIRE', 'FIGHTING'], stage: 2, region: 'Hoenn' },
  blaziken: { types: ['FIRE', 'FIGHTING'], stage: 3, region: 'Hoenn' },
  mudkip: { types: ['WATER'], stage: 1, region: 'Hoenn' },
  marshtomp: { types: ['WATER', 'GROUND'], stage: 2, region: 'Hoenn' },
  swampert: { types: ['WATER', 'GROUND'], stage: 3, region: 'Hoenn' },
  ralts: { types: ['PSYCHIC', 'FAIRY'], stage: 1, region: 'Hoenn' },
  gardevoir: { types: ['PSYCHIC', 'FAIRY'], stage: 3, region: 'Hoenn' },
  aron: { types: ['STEEL', 'ROCK'], stage: 1, region: 'Hoenn' },
  aggron: { types: ['STEEL', 'ROCK'], stage: 3, region: 'Hoenn' },
  trapinch: { types: ['GROUND'], stage: 1, region: 'Hoenn' },
  flygon: { types: ['GROUND', 'DRAGON'], stage: 3, region: 'Hoenn' },
  swablu: { types: ['NORMAL', 'FLYING'], stage: 1, region: 'Hoenn' },
  altaria: { types: ['DRAGON', 'FLYING'], stage: 3, region: 'Hoenn' },
  feebas: { types: ['WATER'], stage: 1, region: 'Hoenn' },
  milotic: { types: ['WATER'], stage: 3, region: 'Hoenn' },
  snorunt: { types: ['ICE'], stage: 1, region: 'Hoenn' },
  bagon: { types: ['DRAGON'], stage: 1, region: 'Hoenn' },
  salamence: { types: ['DRAGON', 'FLYING'], stage: 3, region: 'Hoenn' },
  beldum: { types: ['STEEL', 'PSYCHIC'], stage: 1, region: 'Hoenn' },
  metagross: { types: ['STEEL', 'PSYCHIC'], stage: 3, region: 'Hoenn' },
  gible: { types: ['DRAGON', 'GROUND'], stage: 1, region: 'Sinnoh' },
  garchomp: { types: ['DRAGON', 'GROUND'], stage: 3, region: 'Sinnoh' },
  riolu: { types: ['FIGHTING'], stage: 1, region: 'Sinnoh' },
  lucario: { types: ['FIGHTING', 'STEEL'], stage: 3, region: 'Sinnoh' },
  shinx: { types: ['ELECTRIC'], stage: 1, region: 'Sinnoh' },
  luxray: { types: ['ELECTRIC'], stage: 3, region: 'Sinnoh' },
  deino: { types: ['DARK', 'DRAGON'], stage: 1, region: 'Unova' },
  hydreigon: { types: ['DARK', 'DRAGON'], stage: 3, region: 'Unova' },
  axew: { types: ['DRAGON'], stage: 1, region: 'Unova' },
  haxorus: { types: ['DRAGON'], stage: 3, region: 'Unova' },
  litwick: { types: ['GHOST', 'FIRE'], stage: 1, region: 'Unova' },
  chandelure: { types: ['GHOST', 'FIRE'], stage: 3, region: 'Unova' },
  froakie: { types: ['WATER'], stage: 1, region: 'Kalos' },
  greninja: { types: ['WATER', 'DARK'], stage: 3, region: 'Kalos' },
  goomy: { types: ['DRAGON'], stage: 1, region: 'Kalos' },
  goodra: { types: ['DRAGON'], stage: 3, region: 'Kalos' }
};

/**
 * Fallback starter/progression catalog shown only before WebSocket sends the server's
 * full `welcome.hunts` list. Once connected, live server hunts ALWAYS replace this.
 */
export const FALLBACK_HUNT_CATALOG: ReadonlyArray<HuntCatalogEntry> = [
  { slug: 'caterpie', nome: 'Caterpie', nivel: 1, types: ['BUG'], stage: 1, region: 'Kanto' },
  { slug: 'weedle', nome: 'Weedle', nivel: 3, types: ['BUG', 'POISON'], stage: 1, region: 'Kanto' },
  { slug: 'pidgey', nome: 'Pidgey', nivel: 5, types: ['NORMAL', 'FLYING'], stage: 1, region: 'Kanto' },
  { slug: 'rattata', nome: 'Rattata', nivel: 7, types: ['NORMAL'], stage: 1, region: 'Kanto' },
  { slug: 'metapod', nome: 'Metapod', nivel: 10, types: ['BUG'], stage: 2, region: 'Kanto' },
  { slug: 'oddish', nome: 'Oddish', nivel: 12, types: ['GRASS', 'POISON'], stage: 1, region: 'Kanto' },
  { slug: 'geodude', nome: 'Geodude', nivel: 15, types: ['ROCK', 'GROUND'], stage: 1, region: 'Kanto' },
  { slug: 'diglett', nome: 'Diglett', nivel: 18, types: ['GROUND'], stage: 1, region: 'Kanto' },
  { slug: 'bellsprout', nome: 'Bellsprout', nivel: 20, types: ['GRASS', 'POISON'], stage: 1, region: 'Kanto' },
  { slug: 'poliwag', nome: 'Poliwag', nivel: 22, types: ['WATER'], stage: 1, region: 'Kanto' },
  { slug: 'vulpix', nome: 'Vulpix', nivel: 26, types: ['FIRE'], stage: 1, region: 'Kanto' },
  { slug: 'paras', nome: 'Paras', nivel: 28, types: ['BUG', 'GRASS'], stage: 1, region: 'Kanto' },
  { slug: 'machop', nome: 'Machop', nivel: 30, types: ['FIGHTING'], stage: 1, region: 'Kanto' },
  { slug: 'weepinbell', nome: 'Weepinbell', nivel: 35, types: ['GRASS', 'POISON'], stage: 2, region: 'Kanto' },
  { slug: 'onix', nome: 'Onix', nivel: 40, types: ['ROCK', 'GROUND'], stage: 1, region: 'Kanto' },
  { slug: 'gastly', nome: 'Gastly', nivel: 45, types: ['GHOST', 'POISON'], stage: 1, region: 'Kanto' },
  { slug: 'rhyhorn', nome: 'Rhyhorn', nivel: 50, types: ['GROUND', 'ROCK'], stage: 1, region: 'Kanto' },
  { slug: 'staryu', nome: 'Staryu', nivel: 55, types: ['WATER'], stage: 1, region: 'Kanto' },
  { slug: 'magnemite', nome: 'Magnemite', nivel: 60, types: ['ELECTRIC', 'STEEL'], stage: 1, region: 'Kanto' },
  { slug: 'haunter', nome: 'Haunter', nivel: 70, types: ['GHOST', 'POISON'], stage: 2, region: 'Kanto' },
  { slug: 'graveler', nome: 'Graveler', nivel: 75, types: ['ROCK', 'GROUND'], stage: 2, region: 'Kanto' },
  { slug: 'victreebel', nome: 'Victreebel', nivel: 85, types: ['GRASS', 'POISON'], stage: 3, region: 'Kanto' },
  { slug: 'scyther', nome: 'Scyther', nivel: 95, types: ['BUG', 'FLYING'], stage: 1, region: 'Kanto' },
  { slug: 'dratini', nome: 'Dratini', nivel: 110, types: ['DRAGON'], stage: 1, region: 'Kanto' },
  { slug: 'gyarados', nome: 'Gyarados', nivel: 125, types: ['WATER', 'FLYING'], stage: 3, region: 'Kanto' },
  { slug: 'dragonite', nome: 'Dragonite', nivel: 140, types: ['DRAGON', 'FLYING'], stage: 3, region: 'Kanto' },
  { slug: 'outland-ancient-pupitar', nome: 'Ancient Pupitar (Outland)', nivel: 150, types: ['ROCK', 'GROUND'], stage: 3, region: 'Outland', isOutland: true },
  { slug: 'outland-ancient-dragonair', nome: 'Ancient Dragonair (Outland)', nivel: 165, types: ['DRAGON'], stage: 3, region: 'Outland', isOutland: true },
  { slug: 'chikorita', nome: 'Chikorita', nivel: 200, types: ['GRASS'], stage: 1, region: 'Johto' },
  { slug: 'mareep', nome: 'Mareep', nivel: 230, types: ['ELECTRIC'], stage: 1, region: 'Johto' },
  { slug: 'houndour', nome: 'Houndour', nivel: 290, types: ['DARK', 'FIRE'], stage: 1, region: 'Johto' },
  { slug: 'scizor', nome: 'Scizor', nivel: 380, types: ['BUG', 'STEEL'], stage: 3, region: 'Johto' },
  { slug: 'tyranitar', nome: 'Tyranitar', nivel: 470, types: ['ROCK', 'DARK'], stage: 3, region: 'Johto' },
  { slug: 'treecko', nome: 'Treecko', nivel: 500, types: ['GRASS'], stage: 1, region: 'Hoenn' },
  { slug: 'gible', nome: 'Gible', nivel: 1000, types: ['DRAGON', 'GROUND'], stage: 1, region: 'Sinnoh' }
];

function cleanSpeciesKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(outland|ancient|furious|elder|mega|alolan|galarian|hisuian|paldean|shiny|rota|route)\b/g, ' ')
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

export function inferRegionByLevel(level: number, isOutland: boolean): string {
  if (isOutland) return 'Outland';
  if (level >= 75_000) return 'Paldea';
  if (level >= 40_000) return 'Galar';
  if (level >= 25_000) return 'Alola';
  if (level >= 10_000) return 'Kalos';
  if (level >= 5_000) return 'Unova';
  if (level >= 1_000) return 'Sinnoh';
  if (level >= 500) return 'Hoenn';
  if (level >= 200) return 'Johto';
  return 'Kanto';
}

export function detectOutlandHunt(entry: HuntCatalogEntry): boolean {
  if (entry.isOutland) return true;
  if (entry.region && /outland/i.test(entry.region)) return true;
  return /\b(outland|ancient|furious|elder|crystal|dark\s+abra|toxic)\b/i.test(
    `${entry.slug} ${entry.nome}`
  );
}

export function stageToStoneDropPct(stage: 1 | 2 | 3): number {
  if (stage === 3) return 0.5;
  if (stage === 2) return 0.35;
  return 0.2;
}

export function enrichHuntEntry(entry: HuntCatalogEntry): EnrichedHunt {
  const isOutland = detectOutlandHunt(entry);

  // Try direct lookup on slug/nome words
  const candidates = [
    ...cleanSpeciesKey(entry.nome).split(' '),
    ...cleanSpeciesKey(entry.slug).split(' ')
  ].filter(Boolean);

  let matchedMeta: SpeciesHuntMeta | null = null;
  for (const token of candidates) {
    if (SPECIES_META[token]) {
      matchedMeta = SPECIES_META[token];
      break;
    }
  }
  if (!matchedMeta) {
    const joined = candidates.join('');
    if (SPECIES_META[joined]) matchedMeta = SPECIES_META[joined];
  }

  const validServerTypes = (entry.types ?? [])
    .map((t) => String(t).toUpperCase())
    .filter((t): t is PokemonType => VALID_TYPE_SET.has(t));

  const types: PokemonType[] =
    validServerTypes.length > 0
      ? validServerTypes.slice(0, 2)
      : matchedMeta?.types ?? [];

  // Wiki rule: Outland variants count as final form (0.5% stone drop)
  const stage: 1 | 2 | 3 = isOutland
    ? 3
    : entry.stage ?? matchedMeta?.stage ?? (entry.nivel >= 80 ? 3 : entry.nivel >= 30 ? 2 : 1);

  const region = entry.region || matchedMeta?.region || inferRegionByLevel(entry.nivel, isOutland);

  return {
    ...entry,
    types,
    stage,
    region,
    isOutland,
    stoneDropChancePct: stageToStoneDropPct(stage)
  };
}

export interface HuntMatchupEvaluation {
  offenseMultiplier: number;
  defenseRiskMultiplier: number;
  seasonalPlayerBoost: boolean;
  seasonalEnemyDanger: boolean;
}

/**
 * Evaluates combat effectiveness of the player's active Pokémon types against a hunt's wild types
 * using the official PokeIdle amplified hunt effectiveness table (×2.5, ×5.5, ×0.333, ×0.167, ×0)
 * and the 18:00 BRT Seasonal Day (×2).
 */
export function evaluateHuntMatchup(
  playerTypes: ReadonlyArray<PokemonType>,
  huntTypes: ReadonlyArray<PokemonType>,
  seasonalType: PokemonType | null
): HuntMatchupEvaluation {
  const pTypes: PokemonType[] = playerTypes.length > 0 ? [...playerTypes] : ['NORMAL'];

  if (huntTypes.length === 0) {
    return {
      offenseMultiplier: 1,
      defenseRiskMultiplier: 1,
      seasonalPlayerBoost: Boolean(seasonalType && pTypes.includes(seasonalType)),
      seasonalEnemyDanger: false
    };
  }

  // Player best STAB move against the wild hunt species
  const hTypes = [...huntTypes];
  let bestOffense = 0;
  for (const atk of pTypes) {
    const mult = amplifyHuntEffectiveness(getBaseEffectiveness(atk, hTypes));
    if (mult > bestOffense) bestOffense = mult;
  }

  // Worst incoming STAB move from the wild species against the player
  let worstDefense = 0;
  for (const wildAtk of hTypes) {
    const mult = amplifyHuntEffectiveness(getBaseEffectiveness(wildAtk, pTypes));
    if (mult > worstDefense) worstDefense = mult;
  }

  return {
    offenseMultiplier: bestOffense,
    defenseRiskMultiplier: worstDefense,
    seasonalPlayerBoost: Boolean(seasonalType && pTypes.includes(seasonalType)),
    seasonalEnemyDanger: Boolean(seasonalType && huntTypes.includes(seasonalType))
  };
}
