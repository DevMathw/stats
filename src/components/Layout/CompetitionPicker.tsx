/**
 * Selector de competición de la barra de contexto.
 *
 * Sustituye al `<select>` nativo. El motivo no es estético: con 32 competiciones, el desplegable del
 * sistema es una lista de 32 nombres sin bandera, sin país, sin buscador y sin forma de distinguir
 * «Primera Division (Liga Profesional)» de «Primera Division (Paraguay)» más que leyéndolas enteras. En
 * móvil además abre la rueda del sistema, que tapa la pantalla.
 *
 * Aquí se busca escribiendo, se ve la bandera y el país de cada una, y están agrupadas por
 * confederación, que es como el usuario las tiene en la cabeza.
 *
 * El estado es el mismo de siempre (`filters.leagueId`): esto solo cambia cómo se elige.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import type { League } from '../../types';
import { CountryFlag } from '../LeagueLabel';
import { countryName } from '../../domain/models/countries';
import { inputClass } from '../ui';

/** Sin tildes ni mayúsculas: buscar «futve» tiene que encontrar «Liga FUTVE». */
const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function CompetitionPicker({
  leagues,
  value,
  onChange,
}: {
  leagues: League[];
  value: string | null;
  onChange: (leagueId: string | null) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState('');
  const caja = useRef<HTMLDivElement>(null);
  const busca = useRef<HTMLInputElement>(null);

  const elegida = leagues.find((l) => l.id === value) ?? null;

  // Cerrar SIEMPRE limpia la búsqueda: al volver a abrir se ven las 32, no el último filtro escrito.
  // Va aquí y no en un efecto sobre `abierto` porque un `setState` dentro de un efecto encadena un
  // render de más para algo que ya sabe quien cierra.
  const cerrar = useCallback(() => {
    setAbierto(false);
    setQ('');
  }, []);

  // Escape y clic fuera. No se usa `useDismiss` de Tooltip a propósito: aquel cierra también al hacer
  // scroll, y aquí la lista de 32 competiciones ES una lista que se desplaza.
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
    };
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) cerrar();
    };
    window.addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fuera);
    return () => {
      window.removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fuera);
    };
  }, [abierto, cerrar]);

  // Al abrir, el foco va al buscador: con 32 competiciones, escribir es más rápido que recorrer.
  useEffect(() => {
    if (abierto) busca.current?.focus();
  }, [abierto]);

  const grupos = useMemo(() => {
    const t = plano(q.trim());
    const filtradas = t
      ? leagues.filter((l) => plano(`${l.name} ${countryName(l.country)} ${l.confederation}`).includes(t))
      : leagues;
    const porConf = new Map<string, League[]>();
    for (const l of filtradas) {
      const k = l.confederation || 'Otras';
      const lista = porConf.get(k);
      if (lista) lista.push(l);
      else porConf.set(k, [l]);
    }
    return [...porConf];
  }, [leagues, q]);

  const elegir = (id: string | null) => {
    onChange(id);
    cerrar();
  };

  return (
    <div ref={caja} className="relative min-w-0">
      <button
        type="button"
        onClick={() => (abierto ? cerrar() : setAbierto(true))}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className="toque-alto flex min-h-8 w-full min-w-0 items-center gap-2 rounded-pill border border-border bg-surface-2 px-3 text-[12.5px] transition-colors hover:border-border-strong hover:bg-surface-hover"
      >
        {elegida ? <CountryFlag country={elegida.country} /> : <Globe size={13} className="shrink-0 text-faint" aria-hidden />}
        <span className="min-w-0 truncate font-medium">{elegida?.name ?? 'Todas las competiciones'}</span>
        <ChevronDown size={13} className="ml-auto shrink-0 text-faint" aria-hidden />
      </button>

      {abierto && (
        <div
          role="listbox"
          aria-label="Competición"
          className="absolute top-[calc(100%+6px)] left-0 z-50 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-border bg-elevated shadow-pop enter"
        >
          <div className="relative border-b border-border p-2">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint" aria-hidden />
            <input
              ref={busca}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar competición o país…"
              className={`${inputClass} w-full pl-8 [&::-webkit-search-cancel-button]:hidden`}
            />
          </div>

          <div className="max-h-[min(26rem,60vh)] overflow-y-auto overscroll-contain p-1.5">
            <button
              type="button"
              role="option"
              aria-selected={value === null}
              onClick={() => elegir(null)}
              className="toque-alto flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-surface-2"
            >
              <Globe size={15} className="text-faint" aria-hidden />
              <span className="font-medium">Todas las competiciones</span>
              {value === null && <Check size={14} className="ml-auto text-accent" aria-hidden />}
            </button>

            {grupos.map(([conf, lista]) => (
              <div key={conf}>
                <div className="t-label px-2.5 pt-3 pb-1 text-faint">{conf}</div>
                {lista.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="option"
                    aria-selected={l.id === value}
                    onClick={() => elegir(l.id)}
                    className={`toque-alto flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors hover:bg-surface-2 ${
                      l.id === value ? 'bg-accent-soft' : ''
                    }`}
                  >
                    <CountryFlag country={l.country} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium">{l.name}</span>
                      <span className="block truncate text-[11px] text-faint">{countryName(l.country)}</span>
                    </span>
                    {l.id === value && <Check size={14} className="shrink-0 text-accent" aria-hidden />}
                  </button>
                ))}
              </div>
            ))}

            {grupos.length === 0 && (
              <p className="flex items-center gap-2 px-2.5 py-6 text-[13px] text-faint">
                <X size={14} aria-hidden /> Ninguna competición contiene «{q.trim()}».
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
