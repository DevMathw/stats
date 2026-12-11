/**
 * Códigos de competición de football-data.org, en UN solo sitio.
 *
 * Estaban en `src/services/providers/footballData.ts`, que es código de navegador. Al pasar
 * football-data.org a fuente de partidos (04/12/2026), el servidor también los necesita, y copiarlos
 * allí los habría dejado separándose en silencio. Vive aquí porque es dominio: ni toca la red ni
 * depende del navegador, así que lo pueden importar los dos lados.
 *
 * Verificado contra `GET /v4/competitions` el 08/09/2026.
 */
import { ESPN_LEAGUES } from './espnLeagues.ts';

/** Liga (como se llama en LIGAS) → código de competición. */
export const FOOTBALL_DATA_CODES: Record<string, string> = {
  'Premier League': 'PL',
  Championship: 'ELC',
  LaLiga: 'PD',
  'Serie A': 'SA',
  Bundesliga: 'BL1',
  'Ligue 1': 'FL1',
  Eredivisie: 'DED',
  'Liga Portugal (Primeira Liga)': 'PPL',
  'Brasileirao Serie A': 'BSA',
  'Champions League': 'CL',
  'UEFA Champions League': 'CL',
  // De pago en football-data.org (TIER_TWO / TIER_FOUR): se dejan mapeadas para que el error
  // que se muestre sea "no incluida en tu plan" y no "sin mapear".
  'Europa League': 'EL',
  'UEFA Europa League': 'EL',
  'Conference League': 'UCL',
  'UEFA Conference League': 'UCL',
  Superliga: 'DSU',
  'Belgian Pro League': 'BJL',
  'Super Lig': 'TSL',
  'Primera Division (Liga Profesional)': 'ASL',
  'Primera Division (Campeonato Nacional)': 'CPD',
  'Primera A (Liga BetPlay Dimayor)': 'CLP',
  'Primera Division (Uruguay)': 'UPD',
  'LigaPro Serie A': 'ELP',
};

/**
 * El mismo mapa indexado por slug del registro, que es como lo necesita el servidor.
 *
 * Se deriva, no se escribe: así no hay dos listas que mantener. Varios nombres apuntan al mismo slug
 * («Champions League» y «UEFA Champions League»), y como les corresponde el mismo código da igual cuál
 * gane.
 */
export const FOOTBALL_DATA_CODE_BY_SLUG: Record<string, string> = Object.fromEntries(
  Object.entries(FOOTBALL_DATA_CODES)
    .map(([nombre, code]) => [ESPN_LEAGUES[nombre], code] as const)
    .filter(([slug]) => !!slug),
);
