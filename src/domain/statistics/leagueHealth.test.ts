import { describe, expect, it } from 'vitest';
import type { UpdateLogEntry } from '../../services/sync/updateLog';
import { healthOf, leagueHealth } from './leagueHealth';

const entrada = (leagueId: string, at: string, ok: boolean, error?: string): UpdateLogEntry =>
  ({ leagueId, leagueName: leagueId, at, ok, errors: error ? [error] : [] }) as UpdateLogEntry;

describe('salud de una competición', () => {
  it('la última actualización fallida la marca como congelada, con su motivo', () => {
    const m = leagueHealth([entrada('Liga MX', '2026-12-11T10:00:00Z', false, 'FotMob: respondió 401')]);
    expect(healthOf(m, 'Liga MX')).toEqual({ congelada: true, motivo: 'FotMob: respondió 401', intentadoEn: '2026-12-11T10:00:00Z' });
  });

  /* Lo que hace que la marca se cure sola: manda la entrada más reciente, no la primera que aparezca. */
  it('si la última fue bien, no se marca aunque antes fallara', () => {
    const m = leagueHealth([
      entrada('Serie A', '2026-12-02T10:00:00Z', false, 'FotMob: respondió 401'),
      entrada('Serie A', '2026-12-11T10:00:00Z', true),
    ]);
    expect(healthOf(m, 'Serie A').congelada).toBe(false);
  });

  it('y al revés: una entrada vieja que fue bien no tapa el fallo de hoy', () => {
    const m = leagueHealth([
      entrada('Süper Lig', '2026-12-11T10:00:00Z', false, 'tff.org: respondió 403'),
      entrada('Süper Lig', '2026-11-01T10:00:00Z', true),
    ]);
    expect(healthOf(m, 'Süper Lig')).toMatchObject({ congelada: true, motivo: 'tff.org: respondió 403' });
  });

  /* No intentarlo nunca no es lo mismo que fallar: una liga recién dada de alta no se marca. */
  it('una competición sin registro no se marca', () => {
    expect(healthOf(leagueHealth([]), 'Recién creada')).toEqual({ congelada: false, motivo: null, intentadoEn: null });
  });

  it('un fallo sin motivo apuntado no deja la marca sin explicación', () => {
    expect(healthOf(leagueHealth([entrada('X', '2026-12-11T10:00:00Z', false)]), 'X').motivo).toBe('no se pudo actualizar');
  });
});
