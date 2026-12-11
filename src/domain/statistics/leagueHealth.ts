/**
 * Si una competición se puede actualizar o se ha quedado congelada.
 *
 * Se deriva del REGISTRO de la última actualización, no de una lista escrita a mano: así la marca
 * aparece sola cuando una fuente cae y desaparece sola cuando vuelve, sin que nadie tenga que
 * acordarse de tocar el código.
 *
 * Nació el 11/12/2026: FotMob cerró su API el día 2 y dejó 20 de las 32 competiciones sin forma de
 * actualizarse. Sus datos siguen siendo válidos —hay ligas con más de 2.000 partidos cargados—, pero
 * se van quedando viejos y nada en pantalla lo decía.
 */
import type { UpdateLogEntry } from '../../services/sync/updateLog';

export interface LeagueHealth {
  /** La última actualización de esta liga falló: lo cargado sigue valiendo, pero no crece. */
  congelada: boolean;
  /** Por qué falló, en las palabras de la fuente. `null` si nunca se ha intentado. */
  motivo: string | null;
  /** Cuándo se intentó por última vez (ISO). `null` si nunca. */
  intentadoEn: string | null;
}

const SANA: LeagueHealth = { congelada: false, motivo: null, intentadoEn: null };

/**
 * Estado de cada competición a partir del registro.
 *
 * Solo cuenta la entrada MÁS RECIENTE de cada liga: que fallara hace un mes no dice nada si la última
 * fue bien. Una liga sin ninguna entrada no se marca: no se ha intentado, que no es lo mismo que fallar.
 */
export function leagueHealth(log: UpdateLogEntry[]): Map<string, LeagueHealth> {
  const ultima = new Map<string, UpdateLogEntry>();
  for (const e of log) {
    const previa = ultima.get(e.leagueId);
    if (!previa || e.at > previa.at) ultima.set(e.leagueId, e);
  }

  const out = new Map<string, LeagueHealth>();
  for (const [leagueId, e] of ultima) {
    out.set(leagueId, e.ok ? { ...SANA, intentadoEn: e.at } : { congelada: true, motivo: e.errors[0] ?? 'no se pudo actualizar', intentadoEn: e.at });
  }
  return out;
}

export const healthOf = (mapa: Map<string, LeagueHealth>, leagueId: string): LeagueHealth => mapa.get(leagueId) ?? SANA;
