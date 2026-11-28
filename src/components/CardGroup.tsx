// oxlint-disable react/only-export-components -- `agruparSeguidas` es la regla de agrupación de esta cabecera: separarlas obliga a leer dos archivos para entender una
/**
 * Agrupación de listas de tarjetas, con la cabecera del grupo pegada arriba mientras se recorre.
 *
 * Una lista plana de partidos repite la competición y la fecha en cada tarjeta: en Proyecciones eso eran
 * dos líneas por tarjeta diciendo lo mismo que la anterior. Agrupando, el dato sale una vez por bloque y
 * se queda a la vista mientras se baja, que es como lo resuelven las aplicaciones deportivas.
 *
 * Lo usan la portada y la vista de tarjetas de `DataTable`.
 */
import type { ReactNode } from 'react';

export interface Grupo<T> {
  id: string;
  label: ReactNode;
  rows: T[];
}

/**
 * Agrupa filas SEGUIDAS que comparten clave, no todas las de la misma clave.
 *
 * Es deliberado: la lista ya viene ordenada por quien la pinta —por fecha, o por lo que el usuario haya
 * elegido en la tabla— y reagrupar de verdad rompería ese orden. Agrupando solo lo contiguo, ordenar por
 * fecha da un bloque por competición y ordenar por cualquier otra columna deja grupos de uno, que es
 * exactamente lo que el orden pedido significa.
 */
export function agruparSeguidas<T>(rows: T[], clave: (row: T) => { id: string; label: ReactNode }): Grupo<T>[] {
  const out: Grupo<T>[] = [];
  for (const row of rows) {
    const { id, label } = clave(row);
    const ultimo = out[out.length - 1];
    if (ultimo?.id === id) ultimo.rows.push(row);
    else out.push({ id, label, rows: [row] });
  }
  return out;
}

/**
 * Cabecera de un grupo, pegada arriba mientras se recorre su bloque.
 *
 * Se pega por debajo de la barra de contexto, cuyo alto publica `AppShell` en `--cabecera`: con `top: 0`
 * se metía detrás de ella. Dentro de una caja con scroll propio —la vista de tarjetas en escritorio— el
 * contenedor pone `--cabecera: 0px`, porque allí lo que se desplaza es la caja y no la página.
 *
 * El `z` es bajo a propósito: tiene que quedar por debajo de la barra de la aplicación, no taparla.
 */
export function CardGroupHeader({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-[var(--cabecera,0px)] z-10 -mx-3 mb-2 flex items-center gap-2 border-b border-border bg-surface/95 px-3 py-1.5 backdrop-blur">
      <span className="t-h3 min-w-0 truncate">{children}</span>
    </div>
  );
}
