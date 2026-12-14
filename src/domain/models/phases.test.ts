import { describe, expect, it } from 'vitest';
import { FASE_SIN_JORNADA, isKnockoutPhase } from './phases';

describe('isKnockoutPhase', () => {
  it('sin fase es la liga de siempre y cuenta', () => {
    expect(isKnockoutPhase(null)).toBe(false);
    expect(isKnockoutPhase(undefined)).toBe(false);
    expect(isKnockoutPhase('')).toBe(false);
  });

  /*
   * La trampa de esta regla: «Finalización» es el nombre del SEGUNDO TORNEO de varias ligas
   * colombianas. Afinar por patrón buscando «final» dentro del nombre borraría media temporada de la
   * tabla, así que la lista es de nombres exactos.
   */
  it('un torneo completo cuenta, aunque se llame «Finalización»', () => {
    for (const fase of ['Apertura', 'Clausura', 'Finalización', 'Torneo Final']) {
      expect(isKnockoutPhase(fase), fase).toBe(false);
    }
  });

  it('las eliminatorias vistas en los datos no cuentan', () => {
    for (const fase of ['Championship Round', 'Relegation Round', 'Round of', FASE_SIN_JORNADA]) {
      expect(isKnockoutPhase(fase), fase).toBe(true);
    }
  });

  it('cualquier play-off no cuenta, se escriba como se escriba', () => {
    expect(isKnockoutPhase('Copa Sudamericana Play-off')).toBe(true);
    expect(isKnockoutPhase('Playoff')).toBe(true);
    expect(isKnockoutPhase('Promotion play-offs')).toBe(true);
  });
});
