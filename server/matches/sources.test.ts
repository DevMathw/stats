import { describe, expect, it } from 'vitest';
import { parseUefaMatches, parseUefaStats } from './sources/uefa.ts';
import { parsePremierLeague, parsePremierLeagueStats } from './sources/premierLeague.ts';
import { ligue1Status, parseLigue1Stats, parseLigue1Week } from './sources/ligue1.ts';
import { parseLaLigaMatches, readLaLigaPage } from './sources/laliga.ts';
import {
  parseBundesligaMatches,
  parseBundesligaStats,
  readBundesligaMatchday,
  readBundesligaStats,
} from './sources/bundesliga.ts';
import { parseTffWeek } from './sources/tff.ts';
import { anioDeTemporada, parseFootballData } from './sources/footballData.ts';
import { SPORTSDB_BY_SLUG, parseSportsDb, parseSportsDbStats, temporadasCandidatas } from './sources/sportsDb.ts';
import { FASE_SIN_JORNADA } from '../../src/domain/models/phases.ts';
import { FOOTBALL_DATA_CODE_BY_SLUG } from '../../src/domain/models/footballDataCodes.ts';
import { fotmobCardMinimums, parseFotmobLeague, parseFotmobStats, subfase, splitRound, type FmMatch } from './sources/fotmob.ts';
import { AllSourcesFailed, fetchLeague, sameSeason } from './fetchLeague.ts';
import { SourceError, type MatchSource, type SourceMatch, type SourceResult } from './types.ts';

const sinDescanso = { homeHalfTime: null, awayHalfTime: null };

describe('UEFA', () => {
  it('solo toma la fase liga, con la hora local de la sede', () => {
    const { matches, notes } = parseUefaMatches([
      {
        id: 1,
        status: 'FINISHED',
        round: { metaData: { type: 'GROUP_STANDINGS' } },
        matchday: { sequenceNumber: '2' },
        kickOffTime: { dateTime: '2026-09-30T19:00:00Z', utcOffsetInHours: 2 },
        homeTeam: { internationalName: 'Arsenal' },
        awayTeam: { internationalName: 'Inter' },
        score: { total: { home: 2, away: 1 } },
      },
      {
        id: 2,
        status: 'FINISHED',
        round: { metaData: { type: 'FIRST_QUALIFYING' } },
        matchday: { sequenceNumber: '1' },
        kickOffTime: { dateTime: '2026-07-08T18:00:00Z', utcOffsetInHours: 2 },
        homeTeam: { internationalName: 'X' },
        awayTeam: { internationalName: 'Y' },
        score: { total: { home: 0, away: 0 } },
      },
    ]);
    expect(matches).toEqual([
      // La hora es la del estadio (UTC+2); el instante se guarda tal cual lo publica la UEFA.
      { sourceId: '1', round: 2, date: '2026-09-30', time: '21:00', utc: '2026-09-30T19:00:00.000Z', phase: null, homeTeam: 'Arsenal', awayTeam: 'Inter', homeGoals: 2, awayGoals: 1, ...sinDescanso, status: 'finished' },
    ]);
    expect(notes).toHaveLength(1);
  });
});

describe('Premier League', () => {
  it('marcador solo en los completados y hora británica', () => {
    const [jugado, pendiente] = parsePremierLeague([
      { id: 10, gameweek: { gameweek: 1 }, kickoff: { millis: Date.UTC(2026, 7, 21, 19), gmtOffset: 1 }, teams: [{ team: { name: 'Arsenal' }, score: 2 }, { team: { name: 'Chelsea' }, score: 0 }], status: 'C' },
      { id: 11, gameweek: { gameweek: 5 }, kickoff: { millis: Date.UTC(2026, 8, 19, 14), gmtOffset: 1 }, teams: [{ team: { name: 'Everton' }, score: 0 }, { team: { name: 'Fulham' }, score: 0 }], status: 'U' },
    ]);
    expect(jugado).toMatchObject({ sourceId: '10', round: 1, date: '2026-08-21', time: '20:00', homeGoals: 2, awayGoals: 0, status: 'finished' });
    // Un 0-0 «por jugar» no es un resultado.
    expect(pendiente).toMatchObject({ round: 5, homeGoals: null, awayGoals: null, status: 'scheduled' });
  });
});

describe('Ligue 1', () => {
  it('convierte UTC a la hora de París', () => {
    const [p] = parseLigue1Week([
      { matchId: 'l1_1', gameWeekNumber: 3, date: '2026-08-30T18:45:00.000Z', period: 'fullTime', home: { score: 1, clubIdentity: { name: 'Olympique de Marseille' } }, away: { score: 1, clubIdentity: { name: 'Paris Saint-Germain' } } },
    ]);
    expect(p).toMatchObject({ round: 3, date: '2026-08-30', time: '20:45', homeGoals: 1, awayGoals: 1, status: 'finished' });
    expect(ligue1Status('preMatch')).toBe('scheduled');
    expect(ligue1Status('secondHalf')).toBe('live');
  });
});

describe('LaLiga', () => {
  it('lee los datos incrustados de la página de una jornada', () => {
    const props = {
      season: '2026',
      gameweek: { week: 4 },
      matches: [
        { id: 5, date: '2026-09-06T19:00:00+00:00', home_score: 2, away_score: 0, status: 'FullTime', home_team: { nickname: 'Sevilla FC', name: 'Sevilla Fútbol Club SAD' }, away_team: { nickname: 'Real Betis' } },
        { id: 6, date: '2026-09-13T16:15:00+00:00', home_score: 0, away_score: 0, status: 'PreMatch', home_team: { nickname: 'Getafe CF' }, away_team: { nickname: 'Villarreal CF' } },
      ],
    };
    const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: props } })}</script></html>`;
    const [jugado, pendiente] = parseLaLigaMatches(readLaLigaPage(html)!);
    expect(jugado).toMatchObject({ sourceId: '5', round: 4, date: '2026-09-06', time: '21:00', homeTeam: 'Sevilla FC', homeGoals: 2, status: 'finished' });
    expect(pendiente).toMatchObject({ homeGoals: null, awayGoals: null, status: 'scheduled' });
    expect(readLaLigaPage('<html></html>')).toBeNull();
  });
});

describe('Bundesliga', () => {
  it('lee el estado incrustado, con marcador al descanso', () => {
    const estado = {
      abc: {
        b: {
          'DFL-MAT-J03WQ1': {
            matchId: 'DFL-MAT-J03WQ1', matchday: 3, plannedKickOff: '2026-09-12T13:30:00+0000', kickOff: '2026-09-12T13:32:08+0000', matchStatus: 'FINAL_WHISTLE',
            score: { home: { fulltime: 2, halftime: 1 }, away: { fulltime: 0, halftime: 0 } },
            teams: { home: { nameFull: 'Borussia Dortmund' }, away: { nameFull: 'SC Paderborn 07' } },
          },
          'DFL-MAT-J03WQ2': {
            matchId: 'DFL-MAT-J03WQ2', matchday: 3, kickOff: '2026-09-12T16:30:00+0000', matchStatus: 'FIRST_HALF',
            score: { home: { fulltime: 0 }, away: { fulltime: 0 } },
            teams: { home: { nameFull: 'FC Bayern München' }, away: { nameFull: 'Hamburger SV' } },
          },
        },
      },
    };
    const html = `<script id="ng-state" type="application/json">${JSON.stringify(estado)}</script>`;
    const [final, enJuego] = parseBundesligaMatches(readBundesligaMatchday(html));
    expect(final).toMatchObject({ sourceId: 'DFL-MAT-J03WQ1', round: 3, date: '2026-09-12', time: '15:30', homeGoals: 2, awayGoals: 0, homeHalfTime: 1, awayHalfTime: 0, status: 'finished' });
    // Un partido en juego nunca se da por terminado ni lleva marcador.
    expect(enJuego).toMatchObject({ homeGoals: null, status: 'live' });
  });
});

describe('Süper Lig (TFF)', () => {
  const fila = (fecha: string, local: string, marcador: string, visitante: string, macId: number) => `
    <tr class="haftaninMaclariTr"> <td align="left" class="haftaninMaclariTarih"> <b> <span id="x_lblTarih">${fecha}</span> <span id="x_lblSaat">20:00</span> </b> </td>
    <td align="right" class="haftaninMaclariEv"> <a href="Default.aspx?pageId=28&kulupID=1"> <span id="x_Label4">${local}</span></a> </td>
    <td align="center" class="haftaninMaclariSkor"> <b><a href="Default.aspx?pageId=29&macId=${macId}"> ${marcador}</a> </td>
    <td class="haftaninMaclariDeplasman"> <a href="Default.aspx?pageId=28&kulupID=2"> <span>${visitante}</span></a> </td> </tr>`;

  it('lee fecha, hora, equipos y marcador de cada fila', () => {
    const html =
      '<span>Trendyol Süper Lig 2026-2027 Sezonu Fikstürü « 4.Hafta »</span>' +
      fila('04.09.2026', 'İSTANBUL BAŞAKŞEHİR FK', '<span>2</span> - <span>3</span>', 'GALATASARAY A.Ş.', 317813) +
      fila('19.09.2026', 'BEŞİKTAŞ A.Ş.', '-', 'GÖZTEPE A.Ş.', 317900);
    const { season, matches } = parseTffWeek(html, 4);
    expect(season).toBe('2026/2027');
    expect(matches).toEqual([
      // Turquía va en UTC+3 todo el año: las 20:00 de Estambul son las 17:00Z.
      { sourceId: '317813', round: 4, date: '2026-09-04', time: '20:00', utc: '2026-09-04T17:00:00.000Z', phase: null, homeTeam: 'İSTANBUL BAŞAKŞEHİR FK', awayTeam: 'GALATASARAY A.Ş.', homeGoals: 2, awayGoals: 3, ...sinDescanso, status: 'finished' },
      { sourceId: '317900', round: 4, date: '2026-09-19', time: '20:00', utc: '2026-09-19T17:00:00.000Z', phase: null, homeTeam: 'BEŞİKTAŞ A.Ş.', awayTeam: 'GÖZTEPE A.Ş.', homeGoals: null, awayGoals: null, ...sinDescanso, status: 'scheduled' },
    ]);
  });
});

describe('FotMob (secundaria)', () => {
  it('separa el torneo de la jornada', () => {
    expect(splitRound('Clausura - Round 10')).toEqual({ phase: 'Clausura', round: 10 });
    expect(splitRound('5')).toEqual({ phase: '', round: 5 });
  });

  /*
   * Lo que fallaba hasta el 21/11/2026: «Clausura - 8th Finals» daba torneo «Clausura - 8th Finals» en vez
   * de «Clausura», así que `parseFotmobLeague` tomaba ese como el torneo vigente y devolvía 8 partidos de
   * 248, dejando fuera las 16 jornadas de la liga. En la Liga Profesional argentina eso dejó las jornadas
   * 13 a 16 sin cargar y los octavos sin aparecer.
   */
  it('la eliminatoria es del mismo torneo que la fase regular', () => {
    expect(splitRound('Clausura - 8th Finals')).toEqual({ phase: 'Clausura', round: null });
    expect(splitRound('Apertura - Quarter-finals')).toEqual({ phase: 'Apertura', round: null });
    expect(splitRound('Clausura - Final')).toEqual({ phase: 'Clausura', round: null });
    // Uruguay la publica suelta, sin torneo delante.
    expect(splitRound('Final')).toEqual({ phase: '', round: null });
    expect(subfase('Clausura - 8th Finals')).toEqual({ escalon: 1, ronda: null });
    expect(subfase('Apertura - Semi-finals')).toEqual({ escalon: 3, ronda: null });
    expect(subfase('Clausura - Round 10')).toBeNull();
    expect(subfase('Clausura - Quadrangular - Round 1')).toEqual({ escalon: null, ronda: 1 });
  });

  it('numera las eliminatorias detrás de la última jornada', () => {
    const j = (n: number, id: number) => ({
      id,
      roundName: `Clausura - Round ${n}`,
      home: { name: `L${id}` },
      away: { name: `V${id}` },
      status: { utcTime: `2026-10-${String(n).padStart(2, '0')}T20:00:00Z`, finished: true, scoreStr: '1 - 0' },
    });
    const r = parseFotmobLeague(
      {
        details: { selectedSeason: '2026 - Clausura' },
        fixtures: {
          firstUnplayedMatch: { firstUnplayedMatchId: '90' },
          allMatches: [
            j(1, 1),
            j(2, 2),
            j(3, 3),
            { id: 90, roundName: 'Clausura - 8th Finals', home: { name: 'River' }, away: { name: 'Lanús' }, status: { utcTime: '2026-11-22T22:00:00Z', started: false } },
            { id: 91, roundName: 'Clausura - Final', home: { name: 'Boca' }, away: { name: 'Racing' }, status: { utcTime: '2026-12-13T22:00:00Z', started: false } },
          ],
        },
      },
      'America/Argentina/Buenos_Aires',
    );
    // Las tres jornadas siguen igual y la escalera continúa en 4 y 5, no en 4 y 7: se numera por las fases
    // presentes, no por su hueco en la escalera completa.
    expect(r.matches.map((m) => [m.round, m.phase])).toEqual([
      [1, 'Clausura'],
      [2, 'Clausura'],
      [3, 'Clausura'],
      [4, 'Clausura'],
      [5, 'Clausura'],
    ]);
    expect(r.notes).toEqual([]);
  });

  /*
   * Liga MX: numera su fase regular SIN prefijo («11») y sus eliminatorias CON él
   * («Apertura - Quarter-finals»), y la temporada ya dice cuál es el torneo. Antes el filtro las separaba
   * en dos grupos y la liga se quedaba en los 12 partidos de la fase final.
   */
  const ligaMx = (temporada: string) =>
    parseFotmobLeague(
      {
        details: { selectedSeason: temporada },
        fixtures: {
          firstUnplayedMatch: { firstUnplayedMatchId: '5' },
          allMatches: [
            { id: 3, round: '10', home: { name: 'Pachuca' }, away: { name: 'Chivas' }, status: { utcTime: '2026-10-04T01:00:00Z', finished: true, scoreStr: '0 - 0' } },
            { id: 4, round: '11', home: { name: 'Toluca' }, away: { name: 'Atlas' }, status: { utcTime: '2026-10-11T01:00:00Z', finished: true, scoreStr: '2 - 1' } },
            { id: 5, roundName: 'Apertura - Quarter-finals', home: { name: 'Monterrey' }, away: { name: 'América' }, status: { utcTime: '2026-11-25T03:00:00Z', started: false } },
            { id: 6, roundName: 'Apertura - Semi-finals', home: { name: 'Cruz Azul' }, away: { name: 'León' }, status: { utcTime: '2026-11-29T03:00:00Z', started: false } },
          ],
        },
      },
      'America/Mexico_City',
    );

  it('pliega el torneo que ya nombra la temporada: la fase regular y su eliminatoria son lo mismo', () => {
    const r = ligaMx('2026/2027 - Apertura');
    // Las dos jornadas sueltas se conservan y la fase final continúa en J12 y J13.
    expect(r.matches.map((m) => m.round)).toEqual([10, 11, 12, 13]);
    expect(r.notes).toEqual([]);
  });

  it('sin torneo en el nombre de la temporada no se pliega, y la eliminatoria suelta se descarta', () => {
    // Sin «- Apertura» en la temporada, el filtro deja solo la fase final; sin jornada regular detrás de la
    // que numerar, se devuelve `null` en vez de inventar una J1 que chocaría con la de verdad.
    const r = ligaMx('2026');
    expect(r.matches.map((m) => [m.round, m.phase])).toEqual([
      [null, 'Apertura'],
      [null, 'Apertura'],
    ]);
  });

  // Anzoátegui 0-3 Táchira (Liga FUTVE, 31/07/2026): FotMob lo publica terminado, «Awarded win» y sin estadísticas.
  it('marca los resultados adjudicados', () => {
    const r = parseFotmobLeague(
      {
        fixtures: {
          allMatches: [
            { id: 1, round: '1', home: { name: 'Anzoátegui FC' }, away: { name: 'Deportivo Táchira' }, status: { utcTime: '2026-07-31T22:30:00Z', finished: true, awarded: true, scoreStr: '0 - 3' } },
            { id: 2, round: '1', home: { name: 'Caracas' }, away: { name: 'Zamora' }, status: { utcTime: '2026-07-31T23:30:00Z', finished: true, awarded: false, scoreStr: '1 - 0' } },
          ],
        },
      },
      'America/Caracas',
    );
    expect(r.matches.map((m) => [m.homeGoals, m.awayGoals, m.awarded])).toEqual([
      [0, 3, true],
      [1, 0, undefined],
    ]);
  });

  it('solo toma el torneo vigente y usa la hora local de la liga', () => {
    const r = parseFotmobLeague(
      {
        details: { selectedSeason: '2026' },
        fixtures: {
          firstUnplayedMatch: { firstUnplayedMatchId: '3' },
          allMatches: [
            { id: 1, round: '11', home: { name: 'Nacional' }, away: { name: 'Millonarios' }, status: { utcTime: '2026-06-01T23:00:00Z', finished: true, scoreStr: '1 - 0' } },
            { id: 2, roundName: 'Clausura - Round 1', home: { name: 'Santa Fe' }, away: { name: 'América' }, status: { utcTime: '2026-07-19T01:00:00Z', finished: true, scoreStr: '2 - 2' } },
            { id: 3, roundName: 'Clausura - Round 2', home: { name: 'América' }, away: { name: 'Nacional' }, status: { utcTime: '2026-09-20T20:00:00Z', started: false } },
          ],
        },
      },
      'America/Bogota',
    );
    expect(r.season).toBe('2026');
    expect(r.matches.map((m) => [m.sourceId, m.round, m.date, m.time, m.homeGoals, m.status])).toEqual([
      ['2', 1, '2026-07-18', '20:00', 2, 'finished'],
      ['3', 2, '2026-09-20', '15:00', null, 'scheduled'],
    ]);
    expect(r.notes).toHaveLength(1);
  });

  it('separa dos torneos con la misma numeración (Apertura y Clausura en Argentina)', () => {
    const p = (id: number, fecha: string, local: string, visitante: string, round: string, marcador?: string): FmMatch => ({
      id,
      round,
      home: { name: local },
      away: { name: visitante },
      status: { utcTime: fecha, finished: marcador !== undefined, scoreStr: marcador },
    });
    const r = parseFotmobLeague(
      {
        details: { selectedSeason: '2026' },
        fixtures: {
          firstUnplayedMatch: { firstUnplayedMatchId: '4' },
          allMatches: [
            p(1, '2026-01-22T20:00:00Z', 'Aldosivi', 'Defensa y Justicia', '1', '0 - 0'),
            p(2, '2026-01-29T20:00:00Z', 'Defensa y Justicia', 'Boca Juniors', '2', '1 - 1'),
            p(3, '2026-07-24T20:00:00Z', 'Defensa y Justicia', 'Aldosivi', '1', '1 - 1'),
            p(4, '2026-07-31T20:00:00Z', 'Boca Juniors', 'Defensa y Justicia', '2'),
          ],
        },
      },
      'America/Argentina/Buenos_Aires',
    );
    expect(r.matches.map((m) => [m.sourceId, m.round])).toEqual([['3', 1], ['4', 2]]);
    expect(r.notes).toHaveLength(1);
  });

  it('un torneo corto en medio no se queda con las jornadas altas del siguiente (Uruguay)', () => {
    const p = (id: number, fecha: string, local: string, round: string, jugado: boolean): FmMatch => ({
      id,
      round,
      home: { name: local },
      away: { name: local === 'Nacional' ? 'Peñarol' : 'Nacional' },
      status: { utcTime: fecha, finished: jugado, scoreStr: jugado ? '1 - 0' : undefined },
    });
    const r = parseFotmobLeague(
      {
        details: { selectedSeason: '2026' },
        fixtures: {
          firstUnplayedMatch: { firstUnplayedMatchId: '5' },
          allMatches: [
            p(1, '2026-02-06T22:00:00Z', 'Nacional', '1', true), // Apertura
            p(2, '2026-02-13T22:00:00Z', 'Peñarol', '2', true),
            p(3, '2026-05-17T22:00:00Z', 'Nacional', '1', true), // Intermedio: solo la J1
            p(4, '2026-08-07T22:00:00Z', 'Peñarol', '1', true), // Clausura
            // J2 del Clausura: sus equipos solo la habían jugado una vez (el Intermedio no tuvo J2).
            p(5, '2026-08-14T22:00:00Z', 'Nacional', '2', false),
          ],
        },
      },
      'America/Montevideo',
    );
    expect(r.matches.map((m) => m.sourceId)).toEqual(['4', '5']);
  });

  it('la fase final en grupos paralelos entra entera, con su fase y su numeración (LigaPro)', () => {
    const p = (id: number, fecha: string, local: string, visitante: string, round: string, jugado: boolean): FmMatch => ({
      id,
      roundName: round,
      home: { name: local },
      away: { name: visitante },
      status: { utcTime: fecha, finished: jugado, scoreStr: jugado ? '2 - 0' : undefined },
    });
    const r = parseFotmobLeague(
      {
        details: { selectedSeason: '2026' },
        fixtures: {
          firstUnplayedMatch: { firstUnplayedMatchId: '11' },
          allMatches: [
            // Las 30 jornadas de las dos etapas, numeradas de corrido.
            p(1, '2026-02-21T20:00:00Z', 'Barcelona SC', 'Emelec', '1', true),
            p(2, '2026-09-12T20:00:00Z', 'Emelec', 'Barcelona SC', '30', true),
            // Fase final: tres grupos a la vez, cada uno numerando desde 1 y sin equipos comunes.
            p(10, '2026-09-19T20:00:00Z', 'Barcelona SC', 'Emelec', 'Championship Round - Round 1', true),
            p(11, '2026-10-11T20:00:00Z', 'Emelec', 'Barcelona SC', 'Championship Round - Round 2', false),
            p(20, '2026-09-20T20:00:00Z', 'Macará', 'Mushuc Runa', 'Relegation Round - Round 1', true),
            p(21, '2026-10-11T20:00:00Z', 'Mushuc Runa', 'Macará', 'Relegation Round - Round 2', false),
            p(30, '2026-09-19T20:00:00Z', 'Orense', 'Técnico U.', 'Copa Sudamericana Play-off - Round 1', true),
          ],
        },
      },
      'America/Guayaquil',
    );
    expect(r.matches.map((m) => [m.sourceId, m.phase, m.round])).toEqual([
      ['10', 'Championship Round', 1],
      ['11', 'Championship Round', 2],
      ['20', 'Relegation Round', 1],
      ['21', 'Relegation Round', 2],
      ['30', 'Copa Sudamericana Play-off', 1],
    ]);
  });

  it('un Apertura y un Clausura no son grupos paralelos: van seguidos y repiten equipos', () => {
    const p = (id: number, fecha: string, local: string, round: string, jugado: boolean): FmMatch => ({
      id,
      roundName: round,
      home: { name: local },
      away: { name: local === 'Cerro' ? 'Olimpia' : 'Cerro' },
      status: { utcTime: fecha, finished: jugado, scoreStr: jugado ? '1 - 0' : undefined },
    });
    const r = parseFotmobLeague(
      {
        details: { selectedSeason: '2026' },
        fixtures: {
          firstUnplayedMatch: { firstUnplayedMatchId: '3' },
          allMatches: [
            p(1, '2026-01-23T22:00:00Z', 'Cerro', 'Apertura - Round 1', true),
            p(2, '2026-07-24T22:00:00Z', 'Olimpia', 'Clausura - Round 1', true),
            p(3, '2026-07-28T22:00:00Z', 'Cerro', 'Clausura - Round 2', false),
          ],
        },
      },
      'America/Asuncion',
    );
    expect(r.matches.map((m) => m.sourceId)).toEqual(['2', '3']);
  });
});

describe('orden de fuentes', () => {
  const partido: SourceMatch = { sourceId: '1', round: 1, date: '2026-08-15', time: null, utc: null, phase: null, homeTeam: 'A', awayTeam: 'B', homeGoals: 1, awayGoals: 0, ...sinDescanso, status: 'finished' };
  const fuente = (name: string, secondary: boolean, r: Partial<SourceResult> | Error): MatchSource => ({
    name,
    secondary,
    fetch: async () => {
      if (r instanceof Error) throw r;
      return { season: '2026/2027', url: `https://${name}`, matches: [partido], notes: [], ...r };
    },
  });

  it('usa la oficial cuando sirve y no toca las secundarias', async () => {
    const r = await fetchLeague([fuente('oficial', false, {}), fuente('FotMob', true, new Error('no debería llamarse'))], '2026/27');
    expect(r).toMatchObject({ source: 'oficial', secondary: false });
    expect(r.attempts).toHaveLength(1);
  });

  it('si la oficial falla, prueba las secundarias en orden y deja constancia de cada intento', async () => {
    const r = await fetchLeague(
      [
        fuente('oficial', false, new SourceError('respondió 403', 'https://oficial')),
        fuente('FBref', true, new SourceError('respondió 403', 'https://fbref')),
        fuente('FotMob', true, {}),
      ],
      '2026/27',
    );
    expect(r).toMatchObject({ source: 'FotMob', secondary: true });
    expect(r.attempts.map((a) => [a.source, a.ok, a.error])).toEqual([
      ['oficial', false, 'respondió 403'],
      ['FBref', false, 'respondió 403'],
      ['FotMob', true, null],
    ]);
  });

  it('rechaza una fuente que publica otra temporada o no devuelve partidos', async () => {
    const e = await fetchLeague(
      [fuente('oficial', false, { season: '2025/2026' }), fuente('FotMob', true, { matches: [] })],
      '2026/27',
    ).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(AllSourcesFailed);
    expect((e as AllSourcesFailed).attempts.map((a) => a.error)).toEqual([
      'publica la temporada «2025/2026», no la 2026/27',
      'no devolvió ningún partido',
    ]);
  });

  it('compara temporadas por sus años', () => {
    expect(sameSeason('2026/27', '2026/2027')).toBe(true);
    expect(sameSeason('2026/27*', '2026 - Clausura')).toBe(true);
    expect(sameSeason('2026/27', '2025/2026')).toBe(false);
    expect(sameSeason('2026/27', '')).toBe(false);
  });
});

describe('estadísticas por partido', () => {
  it('Opta (Premier League): las cifras de cada equipo; las omitidas quedan vacías, no a 0; el descanso de la ficha', () => {
    const v = parsePremierLeagueStats(
      { id: 1, status: 'C', halfTimeScore: { homeScore: 1, awayScore: 0 }, teams: [{ team: { id: 1, name: 'Arsenal' }, score: 3 }, { team: { id: 5, name: 'Coventry City' }, score: 0 }] },
      {
        data: {
          '1': { M: [{ name: 'possession_percentage', value: 64.1 }, { name: 'won_corners', value: 8 }, { name: 'total_scoring_att', value: 20 }, { name: 'ontarget_scoring_att', value: 6 }, { name: 'fk_foul_lost', value: 10 }, { name: 'total_offside', value: 5 }, { name: 'total_yel_card', value: 1 }] },
          '5': { M: [{ name: 'possession_percentage', value: 35.9 }, { name: 'won_corners', value: 2 }, { name: 'total_scoring_att', value: 4 }, { name: 'ontarget_scoring_att', value: 1 }, { name: 'fk_foul_lost', value: 13 }, { name: 'total_yel_card', value: 1 }] },
        },
      },
    );
    expect(v).toEqual({
      scoreHomeFound: 3, scoreAwayFound: 0, shotsHome: 20, shotsAway: 4, shotsOnTargetHome: 6, shotsOnTargetAway: 1,
      possessionHomePct: 64.1, cornersHome: 8, cornersAway: 2, yellowCardsHome: 1, yellowCardsAway: 1,
      redCardsHome: null, redCardsAway: null, foulsHome: 10, foulsAway: 13, offsidesHome: 5, offsidesAway: null,
      xGHome: null, xGAway: null, halfTimeHome: 1, halfTimeAway: 0,
    });
  });

  it('UEFA: empareja las cifras de cada equipo por su id', () => {
    const cifras = (tiros: string, posesion: string, faltas: string) => [
      { name: 'attempts', value: tiros }, { name: 'ball_possession', value: posesion }, { name: 'red_cards', value: '0' }, { name: 'fouls_committed', value: faltas },
    ];
    const v = parseUefaStats(
      { id: 1, status: 'FINISHED', homeTeam: { id: '50043' }, awayTeam: { id: '52683' }, score: { total: { home: 2, away: 3 } } },
      [{ teamId: '52683', statistics: cifras('21', '44', '14') }, { teamId: '50043', statistics: cifras('14', '56', '17') }],
    );
    expect(v).toMatchObject({ scoreHomeFound: 2, scoreAwayFound: 3, shotsHome: 14, shotsAway: 21, possessionHomePct: 56, redCardsHome: 0, foulsAway: 14, cornersHome: null });
  });

  it('FotMob: cada clave una vez, sin las filas de título ni los textos; xG y el descanso del evento «HT»', () => {
    const v = parseFotmobStats({
      header: { teams: [{ score: 2 }, { score: 0 }], status: { finished: true } },
      content: {
        stats: {
          Periods: {
            All: {
              stats: [
                { stats: [{ key: 'BallPossesion', stats: [53, 47] }, { key: 'expected_goals', stats: ['1.84', '0.61'] }, { key: 'total_shots', stats: [14, 11] }, { key: 'corners', stats: [7, 4] }] },
                { stats: [{ key: 'shots', stats: [null, null] }, { key: 'ShotsOnTarget', stats: [5, 3] }] },
                { stats: [{ key: 'discipline', stats: [null, null] }, { key: 'yellow_cards', stats: [1, 3] }, { key: 'red_cards', stats: [0, 0] }, { key: 'fouls', stats: [4, 17] }] },
                { stats: [{ key: 'Offsides', stats: [4, 3] }, { key: 'accurate_passes', stats: ['420 (86%)', '350 (81%)'] }] },
              ],
            },
          },
        },
        matchFacts: {
          events: {
            events: [
              { type: 'Goal' },
              { type: 'Half', halfStrKey: 'halftime_short', homeScore: 1, awayScore: 0 },
              { type: 'Half', halfStrKey: 'fulltime_short', homeScore: 2, awayScore: 0 },
            ],
          },
        },
      },
    });
    expect(v).toEqual({
      scoreHomeFound: 2, scoreAwayFound: 0, shotsHome: 14, shotsAway: 11, shotsOnTargetHome: 5, shotsOnTargetAway: 3,
      possessionHomePct: 53, cornersHome: 7, cornersAway: 4, yellowCardsHome: 1, yellowCardsAway: 3,
      redCardsHome: 0, redCardsAway: 0, foulsHome: 4, foulsAway: 17, offsidesHome: 4, offsidesAway: 3,
      xGHome: 1.84, xGAway: 0.61, halfTimeHome: 1, halfTimeAway: 0,
    });
  });

  it('FotMob: la cronología da un mínimo de tarjetas por equipo, sin la doble amarilla', () => {
    const eventos = [
      { type: 'Card', card: 'Yellow', isHome: true },
      { type: 'Card', card: 'Yellow', isHome: true },
      { type: 'Card', card: 'YellowRed', isHome: false },
      { type: 'Card', card: 'Red', isHome: false },
      { type: 'Goal', isHome: true },
    ];
    expect(fotmobCardMinimums({ content: { matchFacts: { events: { events: eventos } } } })).toEqual({
      yellowCardsHome: 2,
      yellowCardsAway: 0,
      redCardsHome: 0,
      redCardsAway: 1,
    });
  });

  it('Ligue 1: las cifras de cada club, con las tarjetas de bookingsData y su xG', () => {
    const v = parseLigue1Stats({
      period: 'fullTime',
      home: { score: 4, stats: { possessionPercentage: 66.7, expectedGoals: 2.31, scoringAttempts: 14, ontargetScoringAttempts: 8, offsides: 0, corners: 3, fouls: 6, bookingsData: { yellow: 1, red: 0 } } },
      away: { score: 0, stats: { possessionPercentage: 33.3, expectedGoals: 0.4, scoringAttempts: 5, ontargetScoringAttempts: 2, offsides: 0, corners: 4, fouls: 12, bookingsData: { yellow: 3, red: 1 } } },
    });
    expect(v).toEqual({
      scoreHomeFound: 4, scoreAwayFound: 0, shotsHome: 14, shotsAway: 5, shotsOnTargetHome: 8, shotsOnTargetAway: 2,
      possessionHomePct: 66.7, cornersHome: 3, cornersAway: 4, yellowCardsHome: 1, yellowCardsAway: 3,
      redCardsHome: 0, redCardsAway: 1, foulsHome: 6, foulsAway: 12, offsidesHome: 0, offsidesAway: 0,
      xGHome: 2.31, xGAway: 0.4, halfTimeHome: null, halfTimeAway: null,
    });
  });

  it('Bundesliga: lee el bloque del partido; sin tiros totales ni tarjetas, con xG y descanso', () => {
    const estado = {
      '_getDataFromFirebase-/all/DFL-COM-000001/seasons/S/matchdays/D/DFL-MAT-J043GB/stats': {
        ballPossessionRatio: { homeValue: 59, awayValue: 41 },
        cornerKicks: { homeValue: 9, awayValue: 3 },
        shotsOnTarget: { homeValue: 9, awayValue: 4 },
        fouls: { homeValue: 10, awayValue: 12 },
        offsides: { homeValue: 3, awayValue: 1 },
        xGoals: { homeValue: 2.0319, awayValue: 0.6512 },
      },
    };
    const html = `<script id="ng-state" type="application/json">${JSON.stringify(estado)}</script>`;
    const v = parseBundesligaStats(
      { matchId: 'DFL-MAT-J043GB', score: { home: { fulltime: 5, halftime: 2 }, away: { fulltime: 1, halftime: 0 } } },
      readBundesligaStats(html, 'DFL-MAT-J043GB')!,
    );
    expect(v).toMatchObject({
      scoreHomeFound: 5, scoreAwayFound: 1, shotsHome: null, shotsOnTargetHome: 9, possessionHomePct: 59,
      cornersAway: 3, yellowCardsHome: null, redCardsAway: null, foulsAway: 12, offsidesHome: 3,
      xGHome: 2.0319, xGAway: 0.6512, halfTimeHome: 2, halfTimeAway: 0,
    });
    expect(readBundesligaStats(html, 'DFL-MAT-OTRO')).toBeNull();
  });
});

/*
 * football-data.org, la fuente con licencia que sustituye a FotMob en las competiciones que puede.
 * Lo que se comprueba aquí es lo que de verdad puede romperse en silencio: la fecha local y la
 * jornada. Un día de desvío cambia de jornada un partido; una jornada inventada lo coloca donde no va.
 */
describe('football-data.org', () => {
  const RESPUESTA = {
    filters: { season: '2026' },
    matches: [
      {
        id: 497450,
        // 01:00 UTC del día 3 es todavía el día 2 en Brasil: la fecha oficial es la de allí.
        utcDate: '2026-11-03T01:00:00Z',
        status: 'FINISHED',
        matchday: 33,
        stage: 'REGULAR_SEASON',
        homeTeam: { name: 'CR Flamengo' },
        awayTeam: { name: 'SE Palmeiras' },
        score: { fullTime: { home: 2, away: 1 }, halfTime: { home: 1, away: 0 } },
      },
      {
        id: 497451,
        utcDate: '2026-11-09T19:00:00Z',
        status: 'TIMED',
        matchday: 34,
        homeTeam: { name: 'Santos FC' },
        awayTeam: { name: 'Grêmio FBPA' },
        score: { fullTime: { home: null, away: null } },
      },
      // Sin jornada: se cuenta en las notas y se marca `round: null`, no se inventa una.
      { id: 497452, utcDate: '2026-11-10T19:00:00Z', status: 'POSTPONED', matchday: null, homeTeam: { name: 'A' }, awayTeam: { name: 'B' }, score: {} },
    ],
  };

  it('pasa la fecha a la hora oficial de la competición, no a UTC', () => {
    const { matches } = parseFootballData(RESPUESTA, 'America/Sao_Paulo', 'u');
    expect(matches[0]).toMatchObject({
      sourceId: '497450', round: 33, date: '2026-11-02', homeTeam: 'CR Flamengo',
      homeGoals: 2, awayGoals: 1, homeHalfTime: 1, awayHalfTime: 0, status: 'finished', phase: null,
    });
    expect(matches[0].utc).toBe('2026-11-03T01:00:00.000Z');
  });

  it('un pendiente no trae marcador: queda en null, nunca en 0', () => {
    const { matches } = parseFootballData(RESPUESTA, 'America/Sao_Paulo', 'u');
    expect(matches[1]).toMatchObject({ round: 34, status: 'scheduled', homeGoals: null, awayGoals: null });
  });

  it('sin jornada no se inventa ninguna, y queda dicho en las notas', () => {
    const { matches, notes } = parseFootballData(RESPUESTA, 'America/Sao_Paulo', 'u');
    expect(matches[2]).toMatchObject({ round: null, status: 'postponed' });
    expect(notes).toEqual(['1 partidos sin jornada publicada: no se cargan']);
  });

  it('la temporada sale de la propia respuesta', () => {
    expect(parseFootballData(RESPUESTA, 'America/Sao_Paulo', 'u').season).toBe('2026');
  });

  it('sin equipos o sin fecha, el partido se descarta en vez de entrar a medias', () => {
    const roto = { filters: { season: '2026' }, matches: [{ id: 1, status: 'FINISHED', homeTeam: { name: 'A' }, score: {} }] };
    expect(parseFootballData(roto, 'America/Sao_Paulo', 'u').matches).toEqual([]);
  });

  it('el año que pide la API sale de la temporada del libro', () => {
    expect(anioDeTemporada('2026/27')).toBe('2026');
    expect(anioDeTemporada('2026')).toBe('2026');
    expect(anioDeTemporada('sin año')).toBeNull();
  });

  /* Los códigos se derivan de un solo mapa; esto fija los que el registro necesita de verdad. */
  it('las competiciones del registro tienen su código', () => {
    expect(FOOTBALL_DATA_CODE_BY_SLUG['bra.1']).toBe('BSA');
    expect(FOOTBALL_DATA_CODE_BY_SLUG['eng.2']).toBe('ELC');
    expect(FOOTBALL_DATA_CODE_BY_SLUG['col.1']).toBe('CLP');
    // Bolivia no está en su catálogo: sin código, la cadena se queda como estaba.
    expect(FOOTBALL_DATA_CODE_BY_SLUG['bol.1']).toBeUndefined();
  });
});

/*
 * TheSportsDB, la fuente que recupera las 20 competiciones que FotMob dejó sin actualizar.
 * Se comprueba lo que puede romperse sin avisar: la fecha local, la jornada y el nombre de la temporada.
 */
describe('TheSportsDB', () => {
  const EVENTOS = [
    {
      idEvent: '2499795',
      // 01:00 UTC del día 3 es todavía el día 2 en Bolivia: la fecha oficial es la de allí.
      strTimestamp: '2026-11-03 01:00:00',
      strHomeTeam: 'The Strongest',
      strAwayTeam: 'Bolívar',
      intHomeScore: '2',
      intAwayScore: '1',
      intRound: '18',
      strStatus: 'FT',
    },
    { idEvent: '2', strTimestamp: '2026-11-09 19:00:00', strHomeTeam: 'A', strAwayTeam: 'B', intHomeScore: null, intAwayScore: null, intRound: '19', strStatus: 'NS' },
    // MLS no numera jornadas y la fuente manda 0: 0 no es una jornada, es «no la publica».
    { idEvent: '3', strTimestamp: '2026-11-10 19:00:00', strHomeTeam: 'C', strAwayTeam: 'D', intHomeScore: '1', intAwayScore: '1', intRound: '0', strStatus: 'FT' },
    { idEvent: '4', strTimestamp: '2026-11-11 19:00:00', strHomeTeam: 'E', strAwayTeam: 'F', intHomeScore: null, intAwayScore: null, intRound: '20', strPostponed: 'yes' },
  ];

  it('pasa la fecha a la hora oficial de la competición, no a UTC', () => {
    const { matches } = parseSportsDb(EVENTOS, 'America/La_Paz');
    expect(matches[0]).toMatchObject({
      sourceId: '2499795', round: 18, date: '2026-11-02', homeTeam: 'The Strongest',
      homeGoals: 2, awayGoals: 1, status: 'finished', phase: null, homeHalfTime: null,
    });
    expect(matches[0].utc).toBe('2026-11-03T01:00:00.000Z');
  });

  it('un pendiente no trae marcador: queda en null, nunca en 0', () => {
    expect(parseSportsDb(EVENTOS, 'America/La_Paz').matches[1]).toMatchObject({ status: 'scheduled', homeGoals: null, awayGoals: null });
  });

  /*
   * La jornada 0 de la fuente es «no la publico», y son justo los partidos decisivos. Antes se
   * descartaban por exigir el libro jornada numérica; ahora van a una fase propia, numerados por
   * jornada de juego: los del mismo día comparten jornada y el orden sale de las fechas.
   */
  it('los partidos sin jornada van a su propia fase, numerados por fecha', () => {
    const { matches, notes } = parseSportsDb(EVENTOS, 'America/La_Paz');
    expect(matches[2]).toMatchObject({ phase: FASE_SIN_JORNADA, round: 1 });
    expect(notes).toEqual([`1 partidos sin jornada: van a la fase «${FASE_SIN_JORNADA}»`]);
    // Los numerados no se tocan: siguen sin fase.
    expect(matches[0]).toMatchObject({ round: 18, phase: null });
  });

  it('numera por jornada de juego: mismo día, misma jornada', () => {
    const sin = (id: string, fecha: string, visitante: string) => ({
      idEvent: id, strTimestamp: `${fecha} 19:00:00`, strHomeTeam: 'A', strAwayTeam: visitante, intRound: '0',
      intHomeScore: '1', intAwayScore: '0',
    });
    // Ida y vuelta de una final, con dos partidos el primer día.
    const { matches } = parseSportsDb(
      [sin('1', '2026-12-16', 'B'), sin('2', '2026-12-13', 'C'), sin('3', '2026-12-13', 'D')],
      'America/Bogota',
    );
    const por = Object.fromEntries(matches.map((m) => [m.awayTeam, m.round]));
    expect(por).toEqual({ C: 1, D: 1, B: 2 });
  });

  it('un aplazado se marca como tal aunque no traiga estado', () => {
    expect(parseSportsDb(EVENTOS, 'America/La_Paz').matches[3].status).toBe('postponed');
  });

  it('sin equipos o sin instante, el partido se descarta en vez de entrar a medias', () => {
    expect(parseSportsDb([{ idEvent: '9', strHomeTeam: 'A', intRound: '1' }], 'America/La_Paz').matches).toEqual([]);
  });

  /*
   * Cada liga etiqueta su temporada a su manera y pueden encajar DOS, que hay que traer las dos porque
   * son fases distintas de la misma campaña: en Colombia «2026» es la fase regular (hasta el 14/11) y
   * «2026-2027» los cuadrangulares y la final (20/11 → 16/12). Quedarse con la que más partidos trae
   * descartaba justo los que se estaban jugando, y por eso la liga no avanzaba.
   */
  it('devuelve todas las etiquetas de temporada que encajan', () => {
    expect(temporadasCandidatas(['2024-2025', '2025-2026', '2026-2027'], '2026/27')).toEqual(['2026-2027']);
    expect(temporadasCandidatas(['2025', '2026'], '2026/27')).toEqual(['2026']);
    expect(temporadasCandidatas(['2026', '2026-2027'], '2026/27')).toEqual(['2026', '2026-2027']);
    expect(temporadasCandidatas(['2024-2025'], '2026/27')).toEqual([]);
  });

  it('al juntar dos fases, un partido repetido entra una sola vez', () => {
    const uno = { idEvent: '7', strTimestamp: '2026-12-16 23:00:00', strHomeTeam: 'A', strAwayTeam: 'B', intRound: '6' };
    expect(parseSportsDb([uno, { ...uno }], 'America/Bogota').matches).toHaveLength(1);
    // Y con OTRO id: Venezuela publica así dos partidos en sus dos etiquetas, y por id no se cazaban.
    expect(parseSportsDb([uno, { ...uno, idEvent: '99' }], 'America/Bogota').matches).toHaveLength(1);
    // Dos partidos distintos el mismo día no se confunden.
    expect(parseSportsDb([uno, { ...uno, idEvent: '8', strAwayTeam: 'C' }], 'America/Bogota').matches).toHaveLength(2);
  });

  it('traduce sus nombres de estadística a los del libro', () => {
    const v = parseSportsDbStats([
      { strStat: 'Corner Kicks', intHome: '9', intAway: '0' },
      { strStat: 'Yellow Cards', intHome: '2', intAway: '3' },
      { strStat: 'Ball Possession', intHome: '67', intAway: '33' },
      { strStat: 'Shots on Goal', intHome: '10', intAway: '1' },
      { strStat: 'Total Shots', intHome: '24', intAway: '3' },
      { strStat: 'expected_goals', intHome: '3', intAway: '0' },
    ]);
    expect(v).toMatchObject({
      cornersHome: 9, cornersAway: 0, yellowCardsHome: 2, yellowCardsAway: 3,
      possessionHomePct: 67, shotsOnTargetHome: 10, shotsHome: 24, xGHome: 3, xGAway: 0,
    });
    // Lo que la fuente no manda queda `null`: nunca un 0 inventado.
    expect(v.redCardsHome).toBeNull();
    expect(v.foulsAway).toBeNull();
    // El marcador no viene en ese endpoint, y eso apaga la comprobación de identidad a propósito.
    expect(v.scoreHomeFound).toBeNull();
  });

  it('están mapeadas las 20 competiciones que FotMob dejó sin fuente', () => {
    expect(Object.keys(SPORTSDB_BY_SLUG)).toHaveLength(20);
    expect(SPORTSDB_BY_SLUG['bol.1']).toBe(4685);
    expect(SPORTSDB_BY_SLUG['tur.1']).toBe(4339);
  });
});
