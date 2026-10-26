import { describe, expect, it } from 'vitest';
import type { RiskAssessment } from '../../types/betting';
import { margenProporcion, pickViability } from './viability';

const riesgo = (modelo: number, notes: string[] = []): RiskAssessment =>
  ({ level: 'bajo', score: 25, components: { datos: 19, modelo, mercado: 15, varianza: 18, correlacion: 0 }, notes }) as RiskAssessment;

describe('Viabilidad de un pick', () => {
  it('el margen de la liga se encoge con la muestra', () => {
    // La misma frecuencia medida sobre 20 partidos o sobre 745 no vale lo mismo.
    expect(margenProporcion(0.78, 20)! * 100).toBeCloseTo(18.15, 1);
    expect(margenProporcion(0.78, 745)! * 100).toBeCloseTo(2.97, 1);
    expect(margenProporcion(0.78, 0)).toBeNull();
  });

  it('descarta el pick cuando la ventaja cabe dentro del error de la liga', () => {
    // +4 pp contra una frecuencia medida sobre 20 partidos (±18 pp) no significa nada.
    const v = pickViability({ lift: 0.04, league: { rate: 0.78, n: 20 }, risk: riesgo(30) });
    expect(v.nivel).toBe('descartable');
    expect(v.avisos[0]).toContain('no se distingue del ruido');
  });

  it('la misma ventaja sobre muestra grande sí es viable', () => {
    // Caso real: Pasto Under 14.5 tiros, +4,25 pp sobre 745 partidos.
    const v = pickViability({ lift: 0.0425, league: { rate: 0.781, n: 745 }, risk: riesgo(55) });
    expect(v.nivel).toBe('viable');
    expect(v.avisos).toEqual([]);
  });

  it('marca dudoso lo que trae un aviso del riesgo, aunque el riesgo salga «bajo»', () => {
    // Caso real: Nacional Over 2.5 sot, +17,29 pp. El riesgo total sale 31/100 («bajo») y aun así avisa.
    const v = pickViability({
      lift: 0.1729,
      league: { rate: 0.672, n: 745 },
      risk: riesgo(100, ['Edge de 10 pp o más: con más frecuencia es un error del modelo que valor real.']),
    });
    expect(v.nivel).toBe('dudoso');
    expect(v.avisos).toEqual(['Edge de 10 pp o más: con más frecuencia es un error del modelo que valor real.']);
  });

  it('no avisa por el componente «modelo» solo: el backtest contradice el castigo de familia', () => {
    // Conteo por equipo con ventaja de 7 pp: modelo 75/100 por el FAMILY_PENALTY, pero es la familia
    // mejor calibrada que hay (+3,79 pp medido). Sin nota del riesgo, no hay nada que avisar.
    const v = pickViability({ lift: 0.07, league: { rate: 0.75, n: 745 }, risk: riesgo(75) });
    expect(v.nivel).toBe('viable');
    expect(v.avisos).toEqual([]);
  });

  it('sin frecuencia de liga no inventa un margen ni descarta por ello', () => {
    const v = pickViability({ lift: null, league: null, risk: riesgo(30) });
    expect(v.margenLiga).toBeNull();
    expect(v.nivel).toBe('viable');
  });
});
