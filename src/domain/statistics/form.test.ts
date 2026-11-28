import { describe, expect, it } from 'vitest';
import type { Match } from '../../types';
import { formSequence } from './form';

/** Lo mínimo que `formSequence` mira: liga, fecha, jornada, nombres y marcador. */
function partido(round: number, home: string, away: string, hg: number | null, ag: number | null): Match {
  return {
    id: `${round}-${home}-${away}`,
    leagueId: 'L',
    date: `2026-03-${String(round).padStart(2, '0')}`,
    round,
    homeTeamName: home,
    awayTeamName: away,
    homeGoals: hg,
    awayGoals: ag,
  } as Match;
}

describe('formSequence', () => {
  // «Nos» gana en casa, pierde fuera, empata, gana fuera y pierde en casa.
  const PARTIDOS = [
    partido(1, 'Nos', 'A', 2, 0),
    partido(2, 'B', 'Nos', 3, 1),
    partido(3, 'Nos', 'C', 1, 1),
    partido(4, 'D', 'Nos', 0, 2),
    partido(5, 'Nos', 'E', 0, 1),
  ];

  it('da la racha del más antiguo al más reciente, mirando de qué lado jugó', () => {
    expect(formSequence(PARTIDOS, 'L', 'Nos', 5, 'fecha')).toEqual(['W', 'L', 'D', 'W', 'L']);
  });

  it('la ventana recorta por el final: los 3 últimos son los 3 últimos', () => {
    expect(formSequence(PARTIDOS, 'L', 'Nos', 5, 'fecha').slice(-3)).toEqual(['D', 'W', 'L']);
  });

  it('los partidos sin marcador no entran: no cuentan como empate', () => {
    const conPendiente = [...PARTIDOS, partido(6, 'Nos', 'F', null, null)];
    expect(formSequence(conPendiente, 'L', 'Nos', 5, 'fecha')).toEqual(['W', 'L', 'D', 'W', 'L']);
  });

  it('los de otra competición no entran', () => {
    const otra = { ...partido(6, 'Nos', 'G', 5, 0), leagueId: 'OTRA' } as Match;
    expect(formSequence([...PARTIDOS, otra], 'L', 'Nos', 5, 'fecha')).toEqual(['W', 'L', 'D', 'W', 'L']);
  });

  it('un equipo sin partidos da una racha vacía, no una fila de empates', () => {
    expect(formSequence(PARTIDOS, 'L', 'Nadie', 5, 'fecha')).toEqual([]);
  });
});
