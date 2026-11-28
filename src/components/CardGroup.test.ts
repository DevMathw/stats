import { describe, expect, it } from 'vitest';
import { agruparSeguidas } from './CardGroup';

const liga = (r: { liga: string }) => ({ id: r.liga, label: r.liga });
const filas = (...ligas: string[]) => ligas.map((liga, i) => ({ liga, i }));

describe('agruparSeguidas', () => {
  it('sin filas no hay grupos', () => {
    expect(agruparSeguidas([], liga)).toEqual([]);
  });

  it('junta las filas seguidas de la misma clave', () => {
    const g = agruparSeguidas(filas('PL', 'PL', 'UCL'), liga);
    expect(g.map((x) => [x.id, x.rows.length])).toEqual([
      ['PL', 2],
      ['UCL', 1],
    ]);
  });

  /*
   * Lo que separa esto de un `groupBy`: si la lista viene ordenada por otra cosa, la misma competición
   * aparece en dos sitios y tiene que salir en DOS grupos. Reagruparla rompería el orden que el usuario
   * ha pedido, que es justo lo que no puede pasar en una tabla ordenable.
   */
  it('la misma clave separada da dos grupos, no uno', () => {
    const g = agruparSeguidas(filas('PL', 'UCL', 'PL'), liga);
    expect(g.map((x) => x.id)).toEqual(['PL', 'UCL', 'PL']);
    expect(g.every((x) => x.rows.length === 1)).toBe(true);
  });

  it('no pierde ni duplica ninguna fila', () => {
    const entrada = filas('A', 'A', 'B', 'C', 'C', 'C');
    const salida = agruparSeguidas(entrada, liga).flatMap((x) => x.rows);
    expect(salida).toEqual(entrada);
  });
});
