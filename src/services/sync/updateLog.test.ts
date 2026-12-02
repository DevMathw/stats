import { describe, expect, it } from 'vitest';
import { describeUpdateEntry, summarizeUpdateLog, type UpdateLogEntry } from './updateLog';

/** Lo mínimo que miran `describeUpdateEntry` y `summarizeUpdateLog`. */
const entrada = (over: Partial<UpdateLogEntry>): UpdateLogEntry =>
  ({ leagueId: 'L', leagueName: 'Liga', ok: true, errors: [], source: 'oficial', secondary: false, created: 0, updated: 0, unchanged: 0, ...over }) as UpdateLogEntry;

describe('resumen del registro de actualizaciones', () => {
  it('con alguna liga actualizada cuenta cuántas', () => {
    expect(summarizeUpdateLog([entrada({ ok: true }), entrada({ ok: false })])).toBe(
      'Actualización completada · 1/2 ligas procesadas correctamente',
    );
  });

  /*
   * El caso que motivó esto: el 02/12/2026 FotMob cerró su API y las 24 competiciones que dependen solo de
   * él se cayeron a la vez. El mensaje decía «No se actualizó ninguna liga» a secas, así que averiguar que
   * la causa era un 401 ajeno costó abrir el código.
   */
  it('sin ninguna actualizada, dice POR QUÉ', () => {
    const fallo = entrada({ ok: false, errors: ['Ninguna fuente devolvió partidos utilizables (FotMob: respondió 401)'] });
    expect(summarizeUpdateLog([fallo])).toBe(
      'No se actualizó ninguna liga · Ninguna fuente devolvió partidos utilizables (FotMob: respondió 401)',
    );
  });

  it('si la entrada no trae motivo, no inventa ninguno', () => {
    expect(summarizeUpdateLog([entrada({ ok: false, errors: [] })])).toBe('No se actualizó ninguna liga');
  });

  it('sin entradas tampoco inventa nada', () => {
    expect(summarizeUpdateLog([])).toBe('No se actualizó ninguna liga');
  });

  it('la línea de una liga fallida lleva su motivo', () => {
    expect(describeUpdateEntry(entrada({ ok: false, leagueName: 'Division Profesional', errors: ['FotMob: respondió 401'] }))).toBe(
      'Division Profesional: FotMob: respondió 401',
    );
  });
});
