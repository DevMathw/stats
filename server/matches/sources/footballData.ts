/**
 * football-data.org (API v4) como fuente de partidos.
 *
 * Se añade el 04/12/2026, después de que FotMob cerrara su API: exige ahora una cabecera firmada
 * `x-mas` y responde 401 sin ella, lo que dejó sin fuente a las 24 competiciones que dependían solo
 * de él. Esta es la única alternativa con **permiso explícito**: football-data.org publica lo que
 * cubre cada plan y da una clave para usarlo. Los agregadores (FotMob, Flashscore, Sofascore) lo
 * prohíben en sus términos, así que no son una opción aunque técnicamente se pudiera.
 *
 * QUÉ DA Y QUÉ NO, para no esperar de más:
 *  - Marcadores, jornada (`matchday`, del propio proveedor: no se deduce), fecha, hora y estado.
 *  - Marcador al descanso.
 *  - **Ni córners, ni tiros, ni posesión, ni tarjetas, ni xG.** Las estadísticas por partido son un
 *    complemento de pago y el xG no lo ofrece en ningún plan (verificado el 19/11/2026). Por eso
 *    esta fuente no implementa `matchStats` ni `matchTimeline`: lo que no publica, no se rellena.
 *
 * COBERTURA: depende del plan de la clave. El gratuito (TIER_ONE) son 12 competiciones, y de las
 * rotas por el 401 de FotMob solo cubre cinco: Serie A, Eredivisie, Liga Portugal, Brasileirão y
 * Championship. Las demás de `FOOTBALL_DATA_CODE_BY_SLUG` responden 403 («no incluida en tu plan») hasta que se
 * contrate un plan superior, y el mensaje de la sincronización lo dice con esas palabras.
 */
import { getJson } from '../http.ts';
import { SourceError, type MatchSource, type SourceMatch, type SourceStatus } from '../types.ts';
import { zonedDateTime } from '../../../src/domain/models/leagueTimeZones.ts';

const BASE = 'https://api.football-data.org/v4';


interface FdMatch {
  id?: number;
  utcDate?: string;
  status?: string;
  matchday?: number | null;
  stage?: string | null;
  homeTeam?: { name?: string | null; shortName?: string | null };
  awayTeam?: { name?: string | null; shortName?: string | null };
  score?: {
    winner?: string | null;
    fullTime?: { home?: number | null; away?: number | null };
    halfTime?: { home?: number | null; away?: number | null };
  };
}

interface FdResponse {
  matches?: FdMatch[];
  filters?: { season?: string };
  resultSet?: { first?: string; last?: string };
}

/** Su estado → el nuestro. Lo que no reconozcamos se trata como programado, nunca como jugado. */
const ESTADO: Record<string, SourceStatus> = {
  FINISHED: 'finished',
  AWARDED: 'finished',
  IN_PLAY: 'live',
  PAUSED: 'live',
  POSTPONED: 'postponed',
  CANCELLED: 'cancelled',
  SUSPENDED: 'suspended',
  TIMED: 'scheduled',
  SCHEDULED: 'scheduled',
};

const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * `2026/27` → `2026`. La API pide el año en que ARRANCA la temporada.
 *
 * Vale igual para las de año natural («2026»), que es como las etiqueta el libro en Sudamérica.
 */
export function anioDeTemporada(season: string): string | null {
  return season.match(/\d{4}/)?.[0] ?? null;
}

export function parseFootballData(d: FdResponse, timeZone: string, url: string): { season: string; matches: SourceMatch[]; notes: string[] } {
  const notes: string[] = [];
  const matches: SourceMatch[] = [];
  let sinJornada = 0;

  for (const m of d.matches ?? []) {
    const local = m.homeTeam?.name ?? m.homeTeam?.shortName;
    const visitante = m.awayTeam?.name ?? m.awayTeam?.shortName;
    // Un partido sin los dos equipos o sin instante no se puede situar: se cuenta y se descarta.
    if (!local || !visitante || !m.utcDate) continue;

    // La API solo publica UTC. La fecha y la hora OFICIALES son las de la zona de la competición:
    // guardar el día en UTC adelantaría o atrasaría un día a media Sudamérica.
    const { date, time } = zonedDateTime(new Date(m.utcDate), timeZone);
    const jornada = numero(m.matchday);
    if (jornada === null) sinJornada++;

    matches.push({
      sourceId: m.id != null ? String(m.id) : null,
      round: jornada,
      date,
      time,
      utc: new Date(m.utcDate).toISOString(),
      // `stage` es «REGULAR_SEASON» en liga; solo se guarda cuando dice algo distinto.
      phase: m.stage && m.stage !== 'REGULAR_SEASON' ? m.stage : null,
      homeTeam: local,
      awayTeam: visitante,
      homeGoals: numero(m.score?.fullTime?.home),
      awayGoals: numero(m.score?.fullTime?.away),
      homeHalfTime: numero(m.score?.halfTime?.home),
      awayHalfTime: numero(m.score?.halfTime?.away),
      status: ESTADO[m.status ?? ''] ?? 'scheduled',
      awarded: m.status === 'AWARDED' || undefined,
    });
  }

  if (sinJornada > 0) notes.push(`${sinJornada} partidos sin jornada publicada: no se cargan`);

  // `filters.season` es el año de arranque que devolvió la API, así que coincide con lo que se pidió.
  const season = d.filters?.season ?? d.resultSet?.first?.slice(0, 4) ?? '';
  if (!season) throw new SourceError('no dice de qué temporada son los partidos', url);
  return { season, matches, notes };
}

export function footballDataSource(code: string, apiKey: string, timeZone: string): MatchSource {
  return {
    name: 'football-data.org',
    secondary: true,
    site: 'https://www.football-data.org/',
    async fetch() {
      // La temporada la pone `fetchLeague` al comparar; aquí se pide la del año en curso de la liga.
      const url = `${BASE}/competitions/${encodeURIComponent(code)}/matches`;
      try {
        const d = await getJson<FdResponse>(url, { headers: { 'X-Auth-Token': apiKey }, retries: 0 });
        const { season, matches, notes } = parseFootballData(d, timeZone, url);
        return { season, url, matches, notes };
      } catch (e) {
        throw conMotivo(e, url, code);
      }
    },
  };
}

/**
 * Sus dos negativas previsibles, dichas con todas las letras.
 *
 * Un «respondió 403» a secas manda a leer el código; «no incluida en tu plan» dice qué hacer. Son los
 * dos casos que la propia API documenta, y los que de verdad se van a dar con una clave gratuita.
 */
function conMotivo(e: unknown, url: string, code: string): Error {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes('403')) return new SourceError(`la competición ${code} no está incluida en tu plan de football-data.org`, url);
  if (msg.includes('401')) return new SourceError('la clave de football-data.org no vale o no está configurada (Configuración → Proveedor)', url);
  // shortcut: sin reparto de peticiones; el plan gratuito permite 10 por minuto y hoy solo cubre 5
  // competiciones, así que no se llega. Si se contrata un plan con más, hace falta espaciarlas.
  if (msg.includes('429')) return new SourceError('se ha superado el límite de peticiones por minuto de football-data.org', url);
  return e instanceof Error ? e : new SourceError(msg, url);
}
