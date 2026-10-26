/**
 * ¿Se puede jugar este pick? La pregunta que el resto de la ficha no contesta.
 *
 * La ventaja de un pick es `probabilidad del modelo − frecuencia en la liga`. Esa frecuencia es una
 * MEDIA MUESTRAL, así que trae su propio error, y `MIN_LEAGUE_COUNT_SAMPLE` solo pide 20 partidos:
 * con 20 y una frecuencia del 78 %, el margen al 95 % es de ±18 pp. Una ventaja de +4 pp contra eso
 * no se distingue del ruido, y hoy se enseña igual que una de +4 pp medida sobre 745 partidos, que sí
 * significa algo.
 *
 * Esto no cambia qué pick elige el modelo ni ninguna probabilidad: solo pone al lado cuánta confianza
 * merece la comparación. Los avisos del `RiskAssessment` se arrastran aquí porque hoy viven dentro de
 * un tooltip y no se leen.
 */
import type { RiskAssessment } from '../../types/betting';

/*
 * Por qué NO se avisa del componente `modelo` del riesgo, que sería lo primero que uno miraría:
 *
 * Ese componente suma el `FAMILY_PENALTY`, que castiga con 25 al conteo por equipo por un argumento
 * teórico (dispersión mayor y un supuesto extra sobre el reparto entre los dos equipos). El backtest
 * del 21/10/2026 midió lo contrario: en la zona de picks esa familia es la MEJOR calibrada de todas
 * (+3,79 pp, el modelo se queda corto). Avisar por ahí marcaba el 78 % de los picks y contradecía el
 * dato. Los avisos de verdad ya los trae `RiskAssessment.notes`.
 */
export type NivelViabilidad = 'viable' | 'dudoso' | 'descartable';

export interface Viabilidad {
  nivel: NivelViabilidad;
  /** Margen al 95 % de la frecuencia de la liga, en puntos porcentuales. `null` si no hay frecuencia. */
  margenLiga: number | null;
  /** Lo que habría que mirar antes de jugarlo, en el orden en que importa. */
  avisos: string[];
}

/**
 * Margen al 95 % de una proporción muestral: `1,96 · √(p(1−p)/n)`.
 *
 * Normal sobre la binomial. Con n ≥ 20, que es el mínimo que exige el pick, y proporciones del 0,7–0,9
 * la aproximación se queda corta por poco; el error va hacia un margen algo MENOR que el real, así que
 * cuando esta función dice que la ventaja no llega, no llega.
 */
export function margenProporcion(rate: number, n: number): number | null {
  if (!Number.isFinite(rate) || !Number.isFinite(n) || n <= 0 || rate < 0 || rate > 1) return null;
  return 1.96 * Math.sqrt((rate * (1 - rate)) / n);
}

export function pickViability(input: {
  lift: number | null;
  league: { rate: number; n: number } | null;
  risk: RiskAssessment | null;
}): Viabilidad {
  const avisos: string[] = [];
  const margen = input.league ? margenProporcion(input.league.rate, input.league.n) : null;

  // Lo primero y lo que más pesa: si la ventaja cabe dentro del error de la liga, no hay ventaja medida.
  const ventajaAhogada = input.lift !== null && margen !== null && input.lift <= margen;
  if (ventajaAhogada) {
    avisos.push(
      `La ventaja de ${(input.lift! * 100).toFixed(2)} pp no supera el margen de error de la frecuencia de la ` +
        `liga (±${(margen * 100).toFixed(1)} pp con ${input.league!.n} partidos): no se distingue del ruido.`,
    );
  }

  // Las notas del riesgo ya están redactadas y hoy solo se ven al pasar el cursor por el badge.
  avisos.push(...(input.risk?.notes ?? []));

  const nivel: NivelViabilidad = ventajaAhogada ? 'descartable' : avisos.length > 0 ? 'dudoso' : 'viable';

  return { nivel, margenLiga: margen, avisos };
}
