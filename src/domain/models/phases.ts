/**
 * Qué fases de una temporada son el TORNEO y cuáles una eliminatoria dentro de él.
 *
 * `Match.phase` mezcla dos cosas muy distintas, y de ahí sale esta distinción (14/12/2026):
 *
 *   Torneos      «Apertura», «Clausura» — campeonatos completos, todos los equipos, ida y vuelta.
 *                Son 3.900 partidos de los guardados y SÍ son la liga: cuentan en la tabla.
 *   Eliminatorias «Championship Round», «Round of», los play-off — un puñado de partidos entre unos
 *                pocos equipos. No son la liga, y sumarlos daba equipos con partidos jugados de más.
 *
 * Vive en el dominio, y no junto al adaptador que la estrenó, porque la usan los dos lados: el
 * servidor al leer la fuente y el análisis al calcular la tabla.
 */

/**
 * Nombre de la fase de los partidos que la fuente publica SIN jornada.
 *
 * Dice solo lo que se sabe. TheSportsDB manda `intRound: 0` y ni un campo más —comprobado en v1 y en
 * v2, 50 campos, ninguno de fase—, así que no se puede afirmar que sea una final ni una liguilla: de
 * los 11 de Argentina unos son eliminatorias del Apertura y alguno un partido reprogramado suelto.
 */
export const FASE_SIN_JORNADA = 'Sin jornada publicada';

/** Las que se han visto en los datos. Una nueva se nota: salen partidos jugados de más, no un error mudo. */
const ELIMINATORIAS = new Set(['Championship Round', 'Relegation Round', 'Round of', FASE_SIN_JORNADA]);

/**
 * Si la fase es una eliminatoria y no el torneo. Sin fase (`null`) es la liga de siempre: cuenta.
 *
 * OJO con afinar esto por patrón: «Finalización» es el nombre del SEGUNDO TORNEO de varias ligas
 * colombianas, así que buscar «final» dentro del nombre borraría media temporada de la tabla. Por eso
 * la lista es de nombres exactos y el único patrón es «play-off», que ningún torneo usa.
 */
export function isKnockoutPhase(phase: string | null | undefined): boolean {
  if (!phase) return false;
  return ELIMINATORIAS.has(phase) || /play-?off/i.test(phase);
}
