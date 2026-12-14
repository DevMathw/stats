/**
 * TheSportsDB (API v1) como fuente de partidos.
 *
 * Se añade el 14/12/2026. Con FotMob cerrado desde el día 2 y football-data.org cubriendo solo 5 de
 * las competiciones caídas, esta es la única que llega a las 20: medido liga por liga, las 20 devuelven
 * su temporada entera con marcador y jornada.
 *
 * Sus términos permiten expresamente lo que hacemos —«You may import data from our official API
 * endpoints and store it locally»—, a diferencia de los agregadores, que lo prohíben.
 *
 * ESTADÍSTICAS: las publica, pero NO en todas las ligas. Medido el 14/12/2026 con tres partidos
 * repartidos por la temporada de cada una:
 *
 *   Con estadísticas (7)  Bélgica · Austria · Escocia · Argentina · Chile · Liga MX · MLS
 *                         18 campos, córners, tarjetas, posesión, tiros a puerta y xG incluidos.
 *   Sin ellas (13)        Dinamarca · Turquía · Grecia · Noruega · Polonia · Suiza · Suecia ·
 *                         Colombia · Paraguay · Uruguay · Venezuela · Bolivia · Ecuador.
 *
 * No se distingue por liga en el código a propósito: se piden siempre y, donde no hay, la respuesta
 * viene vacía y se dice. Una lista fija envejecería mal en cuanto rellenen una liga más.
 *
 * El plan importa: con el gratuito la temporada se corta en 15 partidos y las estadísticas en 5 campos
 * de 18. Esto necesita un plan de pago; sin él la fuente responde, pero truncada.
 */
import { getJson } from '../http.ts';
import { sameSeason } from '../fetchLeague.ts';
import { SourceError, statValues, type MatchSource, type SourceMatch, type SourceStatus } from '../types.ts';
import { zonedDateTime } from '../../../src/domain/models/leagueTimeZones.ts';

const BASE = 'https://www.thesportsdb.com/api/v1/json';

/** Slug del registro → id de liga en TheSportsDB. Comprobados uno a uno el 14/12/2026. */
export const SPORTSDB_BY_SLUG: Record<string, number> = {
  'den.1': 4340,
  'bel.1': 4338,
  'tur.1': 4339,
  'aut.1': 4621,
  'gre.1': 4336,
  'nor.1': 4358,
  'pol.1': 4422,
  'sco.1': 4330,
  'sui.1': 4675,
  'swe.1': 4347,
  'arg.1': 4406,
  'col.1': 4497,
  'chi.1': 4627,
  'par.1': 4687,
  'uru.1': 4432,
  'ven.1': 4513,
  'bol.1': 4685,
  'ecu.1': 4686,
  'mex.1': 4350,
  'usa.1': 4346,
};

interface SdbEvent {
  idEvent?: string;
  strTimestamp?: string | null;
  dateEvent?: string | null;
  strHomeTeam?: string | null;
  strAwayTeam?: string | null;
  intHomeScore?: string | number | null;
  intAwayScore?: string | number | null;
  intRound?: string | number | null;
  strStatus?: string | null;
  strPostponed?: string | null;
}

interface SdbStat {
  strStat?: string | null;
  intHome?: string | number | null;
  intAway?: string | number | null;
}

const numero = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * Las temporadas de la fuente que se corresponden con la que pide el libro.
 *
 * Cada liga la etiqueta a su manera: las europeas «2026-2027» y las de año natural «2026». Se compara
 * con `sameSeason`, el mismo criterio que usa después la cadena de fuentes, para que no pueda pasar
 * que aquí encaje y allí se rechace.
 *
 * Pueden encajar DOS, y hay que traerlas TODAS porque son fases distintas de la misma campaña, no
 * copias. Colombia es el caso: «2026» son los 394 partidos de la fase regular, que acaba el 14 de
 * noviembre, y «2026-2027» los 26 de los cuadrangulares y la final, del 20/11 al 16/12. Quedarse con
 * la que más trae —lo que hacía esta función al principio— descartaba justo los que se están jugando.
 */
export function temporadasCandidatas(disponibles: string[], expected: string): string[] {
  // Como mucho dos: con más, cada actualización serían varias consultas de temporada entera.
  return disponibles.filter((d) => sameSeason(expected, d)).slice(-2);
}

/** Su estado → el nuestro. Lo que no se reconozca se trata como programado, nunca como jugado. */
function estado(e: SdbEvent, conMarcador: boolean): SourceStatus {
  if ((e.strPostponed ?? '').toLowerCase() === 'yes') return 'postponed';
  const s = (e.strStatus ?? '').toUpperCase();
  if (s === 'FT' || s === 'AET' || s === 'PEN' || conMarcador) return 'finished';
  if (s === 'PST') return 'postponed';
  if (s === 'CANC' || s === 'ABD') return 'cancelled';
  if (s === 'SUSP') return 'suspended';
  if (s === '1H' || s === '2H' || s === 'HT' || s === 'LIVE') return 'live';
  return 'scheduled';
}

/**
 * Nombre de la fase para los partidos que la fuente publica SIN jornada.
 *
 * Dice solo lo que se sabe. La fuente manda `intRound: 0` y ni un campo más —comprobado en v1 y en v2,
 * 50 campos, ninguno de fase—, así que no se puede afirmar que sea una final ni una liguilla: de los 11
 * de Argentina unos son eliminatorias del Apertura y alguno un partido reprogramado suelto.
 */
export const FASE_SIN_JORNADA = 'Sin jornada publicada';

export function parseSportsDb(events: SdbEvent[], timeZone: string): { matches: SourceMatch[]; notes: string[] } {
  const matches: SourceMatch[] = [];
  const vistos = new Set<string>();
  let sinJornada = 0;

  for (const e of events) {
    const local = e.strHomeTeam;
    const visitante = e.strAwayTeam;
    const instante = e.strTimestamp;
    // Sin los dos equipos o sin instante no se puede situar el partido: se descarta en vez de entrar a medias.
    if (!local || !visitante || !instante) continue;

    const d = new Date(instante.includes('Z') || instante.includes('+') ? instante : `${instante.replace(' ', 'T')}Z`);
    if (Number.isNaN(d.getTime())) continue;

    // La fuente publica UTC; el libro guarda la fecha oficial de la competición. Un partido a las
    // 01:00 UTC es todavía el día anterior en Sudamérica, y en UTC le cambiaría la jornada.
    const { date, time } = zonedDateTime(d, timeZone);

    /*
     * Al juntar dos fases, un partido que esté en las dos entraría repetido. No basta con el id:
     * Venezuela publica dos partidos del 16/09 en sus dos etiquetas con idEvent DISTINTO, así que se
     * mira también fecha y equipos, que es lo que de verdad identifica al partido.
     */
    const huella = `${date}|${local}|${visitante}`;
    if (vistos.has(huella) || (e.idEvent && vistos.has(e.idEvent))) continue;
    vistos.add(huella);
    if (e.idEvent) vistos.add(e.idEvent);
    // Su `intRound` vale 0 en las ligas sin jornadas (MLS): 0 no es una jornada, es «no la publica».
    const jornada = numero(e.intRound) || null;
    if (jornada === null) sinJornada++;

    const goles: [number | null, number | null] = [numero(e.intHomeScore), numero(e.intAwayScore)];
    matches.push({
      sourceId: e.idEvent ?? null,
      round: jornada,
      date,
      time,
      utc: d.toISOString(),
      phase: null,
      homeTeam: local,
      awayTeam: visitante,
      homeGoals: goles[0],
      awayGoals: goles[1],
      // No publica el marcador al descanso en este endpoint.
      homeHalfTime: null,
      awayHalfTime: null,
      status: estado(e, goles[0] !== null && goles[1] !== null),
    });
  }

  /*
   * Los partidos sin jornada son los decisivos —la liguilla de Liga MX, la final de Uruguay, la de
   * Colombia— y el libro exige jornada numérica, así que antes se descartaban todos.
   *
   * No se les inventa un número: se agrupan en una fase propia y se numeran por JORNADA DE JUEGO, que
   * es lo que la fuente sí publica. Los que se juegan el mismo día son la misma jornada, igual que en
   * el resto del libro, y el orden sale de las fechas, no de una suposición sobre el cuadro.
   */
  const fechas = [...new Set(matches.filter((m) => m.round === null).map((m) => m.date))].sort();
  for (const m of matches) {
    if (m.round !== null) continue;
    m.phase = FASE_SIN_JORNADA;
    m.round = fechas.indexOf(m.date) + 1;
  }

  const notes = sinJornada > 0 ? [`${sinJornada} partidos sin jornada: van a la fase «${FASE_SIN_JORNADA}»`] : [];
  return { matches, notes };
}

/** Sus nombres de estadística → los pares que entiende `statValues`. */
export function parseSportsDbStats(lista: SdbStat[]) {
  const por = new Map(lista.map((s) => [String(s.strStat ?? '').toLowerCase(), [s.intHome, s.intAway] as [unknown, unknown]]));
  const par = (nombre: string): [unknown, unknown] => por.get(nombre) ?? [null, null];
  return statValues({
    // El marcador no viene en este endpoint. Queda `null`, y eso APAGA la comprobación de identidad de
    // `matchStats.ts`, que aquí no hace falta: las estadísticas se piden por el id de evento que dio la
    // propia fuente en su calendario, así que no pueden ser de otro partido.
    score: [null, null],
    shots: par('total shots'),
    onTarget: par('shots on goal'),
    possessionPct: par('ball possession'),
    corners: par('corner kicks'),
    yellow: par('yellow cards'),
    red: par('red cards'),
    fouls: par('fouls'),
    offsides: par('offsides'),
    xg: par('expected_goals'),
  });
}

export function sportsDbSource(leagueId: number, apiKey: string, timeZone: string, expectedSeason: string): MatchSource {
  const url = (ruta: string) => `${BASE}/${apiKey}/${ruta}`;
  // Sin la clave en el log: `fetchLeague` guarda estas urls y acabarían en el registro y en la pantalla.
  const publica = `https://www.thesportsdb.com/league/${leagueId}`;

  return {
    name: 'TheSportsDB',
    secondary: true,
    site: 'https://www.thesportsdb.com/',
    async fetch() {
      const temporadas = ((await getJson<{ seasons?: { strSeason?: string }[] }>(url(`search_all_seasons.php?id=${leagueId}`), { retries: 0 })).seasons ?? [])
        .map((s) => s.strSeason)
        .filter((s): s is string => !!s);
      const candidatas = temporadasCandidatas(temporadas, expectedSeason);
      if (candidatas.length === 0) {
        throw new SourceError(`no publica la temporada ${expectedSeason} (tiene: ${temporadas.slice(-3).join(', ') || 'ninguna'})`, publica);
      }

      // Las candidatas se juntan, no se elige: son fases distintas de la misma campaña.
      const eventos: SdbEvent[] = [];
      for (const s of candidatas) {
        const d = await getJson<{ events?: SdbEvent[] }>(url(`eventsseason.php?id=${leagueId}&s=${encodeURIComponent(s)}`), { retries: 0 });
        eventos.push(...(d.events ?? []));
      }
      const { matches, notes } = parseSportsDb(eventos, timeZone);
      // Se declara la etiqueta más reciente; cualquiera de las dos pasa el `sameSeason` de la cadena.
      return { season: candidatas[candidatas.length - 1], url: publica, matches, notes };
    },
    async matchStats(sourceId) {
      const d = await getJson<{ eventstats?: SdbStat[] }>(url(`lookupeventstats.php?id=${encodeURIComponent(sourceId)}`), { retries: 0 });
      const lista = d.eventstats ?? [];
      // 13 de las 20 ligas no las publican: eso no es un fallo, es un dato que esa liga no tiene.
      if (lista.length === 0) throw new SourceError('no publica estadísticas de este partido', publica);
      return { url: publica, values: parseSportsDbStats(lista) };
    },
  };
}
