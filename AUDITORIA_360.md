# Auditoría 360° — Plataforma de análisis de fútbol

**Fecha:** 19/11/2026 · **Alcance:** código real del repositorio, base de datos real (`data/analisis-futbol.sqlite`), precios verificados el mismo día.

**Cómo leer las cifras de este informe:**

- Todo lo que sale del código y de la base está **medido**, no estimado. Se indica el comando o la tabla.
- Los precios de proveedores se leyeron de sus páginas oficiales el 19/11/2026, con el enlace. Donde el proveedor bloquea el acceso automático o no publica tarifa, se dice explícitamente.
- Las conversiones usan **USD/COP ≈ 3.300** y **EUR/USD ≈ 1,10** (mediados de noviembre de 2026, aproximados). Para cifras exactas, consultar la TRM oficial de la Superintendencia Financiera el día del pago.
- Lo que es **hipótesis** (ingresos, usuarios, conversión) va marcado como tal. No hay ningún dato de mercado propio detrás.

---

## 1. Resumen ejecutivo

La plataforma está **mucho mejor construida de lo que su estado comercial sugiere**, y el problema que la separa de ser un negocio no es de calidad de código.

**Lo que está bien, y es poco común:**

- 26.954 partidos reales, 32 competiciones, **100 % de cobertura en xG, tiros y tarjetas**.
- **Cero datos simulados** fuera de los tests. La regla de "nunca inventes, si no hay dato es `null`" está cumplida en el código.
- 654 tests en verde, `tsc -b` limpio, linter sin avisos, 7 dependencias de ejecución.
- Un motor de apuestas **medido y calibrado**: dice 82,3 % y acierta 82,7 % sobre 2.825 picks históricos resueltos.

**Lo que impide comercializarla, por orden de gravedad:**

1. **El suministro de datos no es licenciable.** 24 de las 32 competiciones dependen exclusivamente de FotMob, cuyos términos prohíben la extracción y la obtención sistemática sin consentimiento escrito. Para uso personal es una cosa; cobrar por ello es otra. **Este es el bloqueo central: no se resuelve programando, se resuelve pagando una licencia.**
2. **La arquitectura tiene techo en un usuario.** `/api/store` envía **27,4 MB de JSON** en cada carga (11,2 s solo en serializar) y el modelo entero se recalcula **en el navegador**. Con dos usuarios concurrentes esto no funciona.
3. **No hay autenticación de usuarios.** Existe un único `TOKEN_ADMIN` para reemplazar la base. Hay **un solo perfil** en la tabla `betting_profiles`: es monousuario por diseño, no por casualidad.
4. **El producto no es lo que el encargo asume.** Esto no compite con SofaScore ni FotMob. Es un **motor de análisis para apuestas** con bankroll, Kelly, tickets e historial. Es un mercado distinto, más pequeño y más rentable por usuario.
5. **Exposición regulatoria sin evaluar.** Desde la red del usuario, football-data.co.uk ya redirige a la advertencia de Coljuegos. Monetizar una herramienta de apuestas en Colombia tiene una dimensión legal que **requiere asesoría profesional**, no una opinión técnica.

**Veredicto:** el proyecto está a **6-10 semanas de trabajo y ~€130/mes** de ser un producto comercializable *para un nicho pequeño de apostadores*. Está a **mucho más** de competir con plataformas generalistas de estadísticas, y esa segunda carrera no la recomiendo.

---

## 2. Diagnóstico técnico

### 2.1 Lo que hay, medido

| Métrica | Valor |
|---|---|
| Código de aplicación | 215 archivos, **60.154 líneas** (`src/`) |
| Backend | 29 archivos, **4.770 líneas** (`server/`) |
| Tests | **62 archivos**, 654 tests en verde |
| Dependencias de ejecución | **7** (react, react-dom, react-router-dom, zustand, recharts, lucide-react, xlsx) |
| Partidos en base | **26.954** |
| Partidos pendientes | 2.526 |
| Competiciones | 32 |
| Perfiles de apuesta | **1** |
| Tamaño de la base | 21,9 MB |

**Stack:** React 19 + TypeScript + Vite + Tailwind v4 + Zustand (persistencia) en el cliente; Node con `--experimental-strip-types` y `node:sqlite` en el servidor. Sin framework de backend: un mini-router propio (`server/produccion.ts`).

### 2.2 Qué está bien implementado

- **Separación de dominio.** `src/domain/` es puro: sin React, sin store, ejecutable en Node. Por eso se pudo auditar el motor con scripts sin levantar la aplicación.
- **Honestidad del dato.** `null` explícito donde no hay dato; el motor descarta mercados de ligas que publican ceros falsos (`MAX_ZERO_SHARE`). Hay una lista medida de qué liga publica basura y por qué.
- **Trazabilidad.** Cada decisión de modelo lleva en el comentario la fecha y la medición que la respalda. Esto es raro y vale dinero: permite auditar en vez de confiar.
- **Cobertura de pruebas real**, no decorativa: los tests detectaron 3 roturas al recortar mercados esta misma semana.
- **Sin deuda de dependencias.** 7 paquetes de ejecución es excepcionalmente austero.

### 2.3 Qué está incompleto o es un obstáculo

| # | Problema | Evidencia medida | Gravedad |
|---|---|---|---|
| 1 | `/api/store` devuelve la base entera | **27,4 MB** de JSON; **11,2 s** solo en `JSON.stringify` | 🔴 Bloqueante |
| 2 | El modelo se calcula en el cliente | `useStore.ts` importa `recalculateAll`; arranque medido ~25 s en el navegador | 🔴 Bloqueante |
| 3 | Sin autenticación de usuarios | Solo `TOKEN_ADMIN` (Bearer) en `/api/admin/base` | 🔴 Bloqueante |
| 4 | Monousuario | 1 fila en `betting_profiles`; no hay concepto de cuenta | 🔴 Bloqueante |
| 5 | SQLite en volumen único | `data/analisis-futbol.sqlite` en disco de Railway | 🟡 Limita |
| 6 | Vercel no puede servir la API | Límite de 4,5 MB por respuesta frente a 27,4 MB | 🟡 Ya resuelto con Railway, pero fija la arquitectura |
| 7 | Sin CDN ni caché de datos | Cada carga reconstruye todo | 🟡 Limita |
| 8 | Sin SEO | SPA que renderiza en cliente, sin SSR ni metadatos por ruta | 🟡 Limita captación |
| 9 | Sin observabilidad | No hay logging estructurado, métricas ni alertas | 🟡 Limita operación |
| 10 | Sin copias automáticas | `storage_backups` tiene 2 filas, proceso manual | 🟠 Riesgo de pérdida |

**El 1 y el 2 son el mismo problema y la raíz de casi todo lo demás:** la aplicación trata la base entera como un objeto en memoria del navegador. Funciona para una persona con 27.000 partidos. No escala a dos personas ni a 100.000 partidos.

### 2.4 Qué NO es un problema (contra lo que suele suponerse)

- **No hay datos simulados.** Búsqueda de `mock|dummy|faker|lorem` fuera de tests: **cero resultados**.
- **No hay código muerto significativo** ni dependencias abandonadas.
- **El modelo no está roto.** Medido esta semana: calibrado al 82,7 % real frente a 82,3 % prometido.
- **El responsive funciona.** Verificado a 375 px esta semana: sin desbordamiento horizontal.

### 2.5 Seguridad

| Aspecto | Estado |
|---|---|
| Autenticación de usuarios | ❌ No existe |
| Autorización por roles | ❌ No existe |
| Token de administración | ✅ Bearer con `TOKEN_ADMIN`; sin la variable, la ruta no existe |
| CORS | ✅ Lista explícita en `ORIGENES_PERMITIDOS` |
| Traversal de rutas estáticas | ✅ Guardado en `rutaEstatica()` |
| Validación en frontera | 🟡 Parcial: valida la cabecera mágica de SQLite y cuenta filas antes de reemplazar |
| Secretos | 🟡 En variables de entorno y en tabla `server_secrets`; hubo un token filtrado a Git ya rotado |
| Rate limiting | ❌ No existe |
| HTTPS | ✅ Por plataforma (Railway/Vercel) |

**Para uso personal el modelo de seguridad es adecuado.** Para multiusuario hay que construirlo entero.

---

## 3. Diagnóstico funcional

### 3.1 Las 16 pantallas que existen

| Pantalla | Qué hace | Estado |
|---|---|---|
| Dashboard | Resumen general | ✅ Funcional |
| Partidos | 26.954 partidos con edición manual | ✅ Completa (850 líneas) |
| Proyecciones | Probabilidades por partido pendiente + pick | ✅ Completa |
| Ficha de partido | Todos los mercados de un partido | ✅ Completa |
| Equipos | Comparación y fichas | ✅ Funcional |
| Ligas | Tabla, medias, zonas | ✅ Funcional |
| Modelos | 7 modelos de predicción comparados | ✅ Funcional |
| Oportunidades | Lista de picks filtrable | ✅ Funcional |
| Evaluador de picks | Introduce tu cuota y evalúa | ✅ Completa |
| Tickets | Combinadas | ✅ Funcional |
| Banca | Bankroll y movimientos | ✅ Funcional |
| Historial | Rendimiento por mercado/liga/banda | ✅ Funcional |
| Rendimiento | Métricas del modelo | ✅ Funcional |
| Proyección de temporada | Simulación a fin de temporada | ✅ Funcional |
| Ajustes | Fuentes, parámetros, importación | ✅ Completa (776 líneas) |
| Error | — | ✅ |

**No encontré ninguna pantalla que prometa algo que no haga.** Eso también es poco común.

### 3.2 Lo que falta para ser un producto

| Funcionalidad | Clasificación | ¿Requiere API nueva? |
|---|---|---|
| Cuentas de usuario y login | **Imprescindible** | No |
| Multi-tenancy (datos por usuario) | **Imprescindible** | No |
| API paginada por liga/fecha | **Imprescindible** | No |
| Cálculo del modelo en servidor | **Imprescindible** | No |
| Resultados en vivo | Importante | **Sí** |
| Alineaciones y sustituciones | Importante | **Sí** |
| Favoritos y alertas | Importante | No |
| Datos y estadísticas de jugadores | Diferenciadora | **Sí** |
| Mapas de calor | Opcional | **Sí** (caro) |
| Onboarding y tutorial | Importante | No |
| Facturación y suscripciones | **Imprescindible** (si se cobra) | Sí (Stripe/Wompi) |
| SEO y páginas públicas | Importante | No |

**La columna de la derecha es la clave económica:** casi todo lo *imprescindible* es trabajo, no suscripción. Lo que cuesta dinero mensual es lo *importante* y lo *diferenciador*.

---

## 4. Auditoría de APIs y proveedores

### 4.1 El problema de fondo, antes de los precios

La plataforma consume hoy:

| Fuente | Competiciones | Situación legal |
|---|---|---|
| Webs oficiales (Premier, LaLiga, Bundesliga, Ligue 1, UEFA ×3, TFF) | 8 | 🟡 Zona gris: sin licencia expresa, pero son datos públicos de la propia liga |
| **FotMob** | **24 (y secundaria en las 32)** | 🔴 **Sus términos prohíben la extracción y la obtención sistemática sin consentimiento escrito** |

Verificado en `fotmob.com/tos.txt` el 13/09/2026. **Cualquier cobro por un producto alimentado así es insostenible.** No es un riesgo teórico: es el punto donde el proyecto deja de poder crecer.

Además, ya descartados por términos o bloqueo técnico en auditorías previas de este mismo proyecto: **Sofascore** (prohíbe minería y uso comercial), **Flashscore/Livesport** (prohíbe scraping), **SoccerStats** (uso personal no comercial + Cloudflare), **MLS** (prohíbe robots), **Opta/Stats Perform** (uso personal no comercial), **ESPN/Disney** (prohíbe acceso automatizado), **football-data.co.uk** (bloqueado por Coljuegos desde la red del usuario).

### 4.2 Comparativa de proveedores (precios verificados el 19/11/2026)

| Proveedor | Entrada | Plan útil para 32 ligas | xG | Estadísticas por partido | Histórico | Licencia comercial |
|---|---|---|---|---|---|---|
| **Sportmonks** | €29/mes (5 ligas) | **Growth €99** (30) + 2 ligas extra €8 | **Complemento €24/mes** | ✅ Sí | 3 temporadas; más antiguas **€29 pago único** | ✅ Explícita por plan |
| **football-data.org** | €0 (12 comps, con retraso) | **Standard €49** (30 comps) + stats €15 | ❌ **No lo ofrece en ningún plan** | ✅ Complemento €15/mes | "10 temporadas" solo en ML Pack Light €29 | ✅ Por plan |
| **API-Football** | $0 (100 req/día) | Pro **$19**, Ultra $29, Mega $39 | ❓ No confirmado | ✅ Sí (tipos Opta) | Según plan | ❓ No verificable |
| **Goalserve** | — | **Full Stats Package $300/mes** o Full Soccer $550 | ❌ No mencionado | ✅ Sí | Desde 2006 (su FAQ dice 2010: se contradice) | ❓ No leído |
| **TheSportsDB** | $0 | Small Business **$20/mes** | ❌ No | ❌ **No publica estadísticas por partido** | ❌ Solo "List Seasons" | 🟡 Prohíbe reventa; exige citar la fuente |
| **Sportradar** | — | **Cotización** | ✅ En Soccer Extended | ✅ Sí | Hasta 2007 según competición | ✅ A medida |
| **Opta / Stats Perform** | — | **Cotización** | ✅ | ✅ | ✅ | ✅ A medida |

**Notas de verificación:**

- **Sportmonks** ([plans-pricing](https://www.sportmonks.com/football-api/plans-pricing), leído 19/11/2026): Starter €29/mes (€24 anual, 5 ligas, 2.000 llamadas/entidad/hora), Growth €99 (€79 anual, 30 ligas), Pro €249 (€199, 120 ligas), Enterprise a medida (2.300+ ligas, histórico completo). Complementos: **xG & Pressure Index €24/mes**, Odds & Predictions €15/mes, histórico anterior a 3 temporadas **€29 pago único**, ligas extra **€4/mes**, llamadas extra desde €29/mes. Prueba de 14 días.
- **football-data.org** ([pricing](https://www.football-data.org/pricing), leído 19/11/2026): Free €0 (12 comps, marcadores con retraso, 10 llamadas/min), Free w/Livescores €12, ML Pack Light €29 (10 temporadas de histórico), Free + Deep Data €29, **Standard €49 (30 comps)**, Advanced €99 (50), Pro €199 (100). Complemento de estadísticas **€15/mes** (corners, faltas, posesión, tiros, tarjetas). **Ningún plan ofrece xG.**
- **API-Football**: su web responde **403 con verificación antibots de Cloudflare**; no se puede leer con herramientas automáticas y no voy a sortear esa verificación. Las cifras ($19/$29/$39) proceden del **listado de RapidAPI** encontrado en búsqueda el 19/11/2026, no de la web del proveedor. **Confírmalas tú en su panel antes de decidir.**
- **Goalserve** ([football-api/prices](https://www.goalserve.com/en/sport-data-feeds/football-api/prices), leído 19/11/2026): Soccer Live Game Stats $200/mes, Full Stats Package $300/mes, Full Soccer Package $550/mes (con descuentos anuales). **No indica el código de moneda** y su histórico se contradice entre página (2006) y FAQ (2010). Prueba de 30 días.
- **TheSportsDB** ([pricing](https://www.thesportsdb.com/pricing), leído 19/11/2026): Free $0, Single Developer $9/mes, Small Business $20/mes. **Su página no muestra estadísticas por partido ni xG.** Sirve para metadatos y marcadores, no para este motor.
- **Sportradar, Opta/Stats Perform, Wyscout**: **no publican tarifas**. Requieren cotización comercial.

### 4.3 El punto decisivo: xG en Sudamérica

Este motor usa xG en el 100 % de sus 26.954 partidos, y 11 de sus 32 competiciones son sudamericanas (Brasil, Argentina, Colombia, Chile, Paraguay, Uruguay, Venezuela, Bolivia, Ecuador) más Liga MX y MLS.

En la auditoría de este proyecto del **14/09/2026** se verificó que el complemento de xG de Sportmonks cubría **solo desde 2024/25 y solo las 5 grandes, segundas divisiones y las 3 UEFA — no Brasil, Argentina ni Colombia**.

🔴 **Esto hay que reconfirmar antes de pagar nada.** Si sigue así, ningún proveedor de los baratos cubre xG en Sudamérica, y la plataforma tendría que **o renunciar al xG en 11 ligas** (el modelo lo soporta: escribe `null`) **o ir a cotización con un proveedor premium**. Se resuelve en la prueba gratuita de 14 días de Sportmonks, sin gastar.

---

## 5. Análisis de costos

### 5.1 Escenario A — Presupuesto mínimo (validar el producto)

Objetivo: tener datos **licenciados** de las ligas principales y un producto usable, gastando lo mínimo.

| Concepto | Proveedor / plan | USD/mes | COP/mes |
|---|---|---|---|
| API de datos | football-data.org Standard €49 + Stats €15 = €64 | ~$70 | ~$231.000 |
| Backend | Railway Hobby ($5 incluye $5 de uso) + excedente estimado | ~$12 | ~$39.600 |
| Base de datos | Volumen Railway (~$0,15/GB/mes, 5 GB máx. en Hobby) | ~$1 | ~$3.300 |
| Frontend | Vercel Hobby | $0 | $0 |
| CDN | Incluido en Vercel (100 GB/mes) | $0 | $0 |
| Dominio | ~$12/año | ~$1 | ~$3.300 |
| **TOTAL** | | **~$84/mes** | **~$277.000/mes** |
| **Anual** | | **~$1.008** | **~$3.326.000** |

⚠️ **Limitaciones reales de este escenario:** sin xG (football-data.org no lo tiene), 30 competiciones en vez de 32, y **Vercel Hobby no aclara en su página de precios si permite uso comercial** — hay que leer su Fair Use Policy antes de cobrar un peso.

### 5.2 Escenario B — Plataforma competitiva

Objetivo: cubrir las 32 ligas con xG y estadísticas completas, con infraestructura que aguante usuarios.

| Concepto | Proveedor / plan | USD/mes | COP/mes |
|---|---|---|---|
| API de datos | Sportmonks Growth €99 + 2 ligas extra €8 | ~$118 | ~$389.000 |
| xG | Complemento Sportmonks €24 | ~$26 | ~$86.000 |
| Histórico | €29 **pago único** (no mensual) | — | — |
| Backend | Railway Pro ($20 incluye $20 de uso) + excedente | ~$35 | ~$115.500 |
| Base de datos | Neon Launch (uso; ejemplo de su web: $15) | ~$15 | ~$49.500 |
| Frontend + CDN | Vercel Pro ($20, 1 TB incluido) | $20 | ~$66.000 |
| Autenticación | Clerk/Auth0 capa gratuita o ~$25 | ~$25 | ~$82.500 |
| Monitorización | Sentry capa gratuita | $0 | $0 |
| Dominio | | ~$1 | ~$3.300 |
| **TOTAL** | | **~$240/mes** | **~$792.000/mes** |
| **Anual** | (con Sportmonks anual −20 %) | **~$2.650** | **~$8.745.000** |

### 5.3 Escenario C — Plataforma profesional

| Concepto | Proveedor / plan | USD/mes | COP/mes |
|---|---|---|---|
| API de datos | Sportmonks Pro €249 + xG €24 + Odds €15 | ~$317 | ~$1.046.000 |
| *(alternativa)* | Goalserve Full Soccer Package | *$550* | *~$1.815.000* |
| *(alternativa premium)* | Sportradar / Opta | **Cotización** | **Cotización** |
| Backend escalado | Railway Pro + réplicas | ~$120 | ~$396.000 |
| Base de datos | Neon Scale | ~$80 | ~$264.000 |
| Frontend + CDN | Vercel Pro + excedente | ~$60 | ~$198.000 |
| Autenticación + facturación | Clerk + Stripe/Wompi (comisión aparte) | ~$50 | ~$165.000 |
| Monitorización | Sentry/Datadog de pago | ~$30 | ~$99.000 |
| **TOTAL** | | **~$660/mes** | **~$2.178.000/mes** |
| **Anual** | | **~$7.900** | **~$26.070.000** |

### 5.4 Costos ocultos que nadie presupuesta

| Riesgo | Dónde aparece |
|---|---|
| **Excedente de llamadas** | Sportmonks cobra por entidad/hora; llamadas extra **desde €29/mes**. API-Football cobra $0,0025/petición sobre el límite |
| **Egreso de datos** | Railway **$0,05/GB**. Con respuestas de 27 MB, 1.000 cargas = 27 GB = **$1,35**… pero si no se arregla la arquitectura, 10.000 cargas = $13,50/mes solo en tráfico |
| **Almacenamiento histórico** | Neon **$0,35/GB/mes** + snapshots $0,09/GB/mes |
| **Carga inicial de histórico** | Traer 27.000 partidos de una API con límite horario puede llevar días y consumir el cupo de un mes |
| **Licencia por redistribución** | Mostrar datos a terceros suele requerir cláusula distinta a consumirlos internamente. **Preguntar explícitamente al proveedor** |
| **IVA** | football-data.org indica "VAT charges may apply" |
| **Pasarela de pago** | Wompi/Stripe cobran ~3 % + fijo por transacción |

---

## 6. Análisis de competencia

| Plataforma | Qué hace mejor | Dónde no compite |
|---|---|---|
| **SofaScore** | Cobertura masiva, en vivo, app móvil madura | No da bankroll, Kelly ni gestión de riesgo |
| **Flashscore** | Velocidad y amplitud de resultados | Estadística superficial, sin modelo |
| **FotMob** | UX excelente, xG, seguimiento de jugadores | Sin herramientas de apuesta ni backtesting |
| **WhoScored** | Rating por jugador, estadística táctica | Sin predicción propia auditable |
| **FBref** | Profundidad histórica y descargas | **Perdió los datos avanzados de Opta el 20/01/2026**; UX de nicho |
| **Understat** | xG de calidad | Solo 6 ligas, sin API oficial |

**Dónde está la oportunidad real, y no es "ser SofaScore":**

Ninguna de esas plataformas te dice **si una apuesta concreta se sostiene**, ni te enseña **por qué**, ni guarda **tu historial con tu bankroll** para decirte si estás ganando por habilidad o por suerte. Esta plataforma ya hace las tres cosas, y con una pieza que ninguna tiene: **un backtest que mide su propio error y lo publica en pantalla**.

El diferenciador honesto es: **"el único analizador de picks que te enseña cuánto se equivoca"**. Es defendible porque está medido, y es difícil de copiar porque exige disciplina de datos, no tecnología.

---

## 7. Estrategia de monetización

⚠️ **Todo esta sección es hipótesis.** No hay ningún dato de mercado propio: ni encuestas, ni lista de espera, ni una sola conversación con un cliente potencial. Los números sirven para dimensionar, no para planificar.

### 7.1 Modelos evaluados

| Modelo | Viabilidad | Comentario |
|---|---|---|
| **Freemium + Premium** | 🟢 Alta | Gratis: 3 ligas y picks del día. Premium: 32 ligas, historial, backtest |
| Publicidad | 🔴 Baja | Requiere decenas de miles de visitas; el nicho es pequeño |
| Informes bajo pedido | 🟡 Media | Alto margen, no escala |
| Herramientas para analistas | 🟡 Media | Mercado muy pequeño en LatAm |
| **API propia a terceros** | 🔴 Bloqueada | **Redistribuir datos de terceros exige licencia explícita** |
| Planes para medios | 🟡 Media | Requiere equipo comercial |

### 7.2 Precios propuestos para Colombia/LatAm (hipótesis)

| Plan | COP/mes | USD/mes | Qué incluye |
|---|---|---|---|
| Gratis | $0 | $0 | 3 ligas, picks del día, sin historial |
| **Básico** | **$29.900** | ~$9 | 32 ligas, proyecciones, evaluador de cuotas |
| **Pro** | **$59.900** | ~$18 | + bankroll, Kelly, tickets, historial, backtest |
| Anual Pro | $599.000 | ~$180 | 2 meses gratis |

### 7.3 Punto de equilibrio (hipótesis)

Con el **Escenario B (~$240/mes ≈ $792.000 COP)**:

| Escenario de mezcla | Suscriptores necesarios |
|---|---|
| Solo plan Pro ($59.900) | **14 usuarios** |
| Solo plan Básico ($29.900) | **27 usuarios** |
| Mezcla realista (70 % Básico / 30 % Pro) | **~21 usuarios** |

**Esa es la buena noticia del informe:** el punto de equilibrio es **de dos dígitos bajos**, no de miles. Es un negocio pequeño pero alcanzable.

**La mala:** eso cubre la infraestructura, **no tu tiempo**. A 21 usuarios no hay salario. Para que pague un sueldo mínimo colombiano (~$1.620.000/mes) harían falta **~48 usuarios adicionales**, es decir **~70 en total**.

---

## 8. Roadmap

### Fase 0 — La decisión (1 semana, $0)

**No es trabajo técnico: es una decisión de negocio que condiciona todo lo demás.**

| Tarea | Resultado |
|---|---|
| Decidir: ¿herramienta personal o producto comercial? | Si es personal, el informe termina aquí y no gastas nada |
| Abrir prueba de 14 días de Sportmonks | Confirmar **si su xG cubre Sudamérica** |
| Preguntar por escrito a Sportmonks sobre **redistribución** | Saber si puedes mostrar sus datos a clientes |
| Consultar a un abogado sobre Coljuegos | Saber si puedes cobrar por esto en Colombia |

🔴 **Prioridad máxima.** Las cuatro respuestas pueden cambiar la decisión entera, y las cuatro son gratis.

### Fase 1 — Infraestructura y datos licenciados (4-6 semanas, ~$120/mes)

| Tarea | Módulos |
|---|---|
| Sustituir FotMob por el proveedor licenciado | `server/matches/sources/`, `registry.ts`, `sourcePolicy.ts` |
| Partir `/api/store` en rutas paginadas por liga y rango de fechas | `server/api.ts`, `src/services/api.ts` |
| Mover `recalculateAll` al servidor y cachear por liga/temporada | `src/domain/engine.ts` → `server/` |
| Migrar de SQLite a Postgres gestionado | `server/storage/appStore.ts` |

**Dependencia:** Fase 0 cerrada. **Resultado:** la aplicación carga en menos de 2 s y admite un segundo usuario.

### Fase 2 — Cuentas y multiusuario (3-4 semanas, +$25/mes)

Autenticación, aislamiento de datos por usuario, migración del perfil actual. **Sin esto no se puede cobrar.**

### Fase 3 — Producto (4-6 semanas, +$0-50/mes)

Onboarding, favoritos, alertas, páginas públicas con SEO, facturación (Wompi para Colombia).

### Fase 4 — En vivo y jugadores (4+ semanas, +$30-100/mes)

Marcadores en vivo, alineaciones, estadísticas de jugadores. **Solo cuando haya usuarios pagando que lo pidan.**

### Fase 5 — Comercial (continuo)

Lanzamiento, captación, medición de conversión.

**Secuencia crítica:** cada fase depende de la anterior. **Gastar en Fase 4 antes de la Fase 2 es tirar el dinero**, porque no hay a quién cobrárselo.

---

## 9. Presupuesto recomendado

| Momento | Gasto mensual | Acumulado |
|---|---|---|
| Fase 0 (1 semana) | **$0** | $0 |
| Fases 1-2 (8-10 semanas) | ~$120 | ~$300 |
| Fase 3 (4-6 semanas) | ~$170 | ~$550 |
| Operación en marcha | ~$240 | — |

**Inversión inicial recomendada: ~$600 USD (≈ $2.000.000 COP) repartidos en 4-5 meses**, más tu tiempo de desarrollo (3-4 meses a tiempo parcial).

**No recomiendo** empezar por el Escenario C. Pagar $660/mes sin usuarios es la forma más rápida de quemar el proyecto.

---

## 10. Recomendación final — las 12 preguntas

**1. ¿En qué estado real está?**
Una herramienta personal **terminada, medida y honesta**, con una calidad de datos y de pruebas superior a la de muchos productos comerciales. Y con **cuatro bloqueos estructurales** para venderse.

**2. ¿Qué tan lejos está de ser comercial?**
**6-10 semanas de trabajo y ~$600** para un producto de nicho vendible. Entre 12 y 18 meses y una inversión muy superior para competir con plataformas generalistas — carrera que **no recomiendo correr**.

**3. Cinco debilidades principales**
1. Datos no licenciables (FotMob en 24 de 32 ligas).
2. 27,4 MB por carga y modelo en el navegador: techo en un usuario.
3. Sin autenticación ni multiusuario.
4. Identidad de producto difusa (herramienta de apuestas vendida como plataforma de estadísticas).
5. Exposición regulatoria sin evaluar (Coljuegos).

**4. ¿Qué API contrataría primero?**
**Sportmonks Growth (€99) con la prueba de 14 días primero.** Razones: licencia comercial explícita por plan, 30 ligas elegibles **a tu gusto** (clave, porque tus 32 incluyen ligas sudamericanas que los planes cerrados no cubren), ligas extra a €4 y xG como complemento. **Pero no pagues hasta confirmar el xG sudamericano en la prueba.**

**5. ¿Qué API NO contrataría todavía?**
**Sportradar y Opta**: cotización comercial, pensados para casas de apuestas, fuera de escala. **Goalserve**: $300-550/mes sin xG declarado y con su propio histórico contradictorio. **TheSportsDB**: no publica estadísticas por partido, no sirve para este motor. **football-data.org**: barata, pero **sin xG en ningún plan**, y tu modelo lo usa en el 100 % de los partidos.

**6. Arquitectura ideal**
Postgres gestionado + API REST paginada + **cálculo del modelo en el servidor con caché por liga/temporada** + frontend que pide solo lo que muestra + un trabajo programado que ingiere del proveedor. Conservar `src/domain/` tal cual: es puro y ya corre en Node. **No hace falta reescribir el motor, solo moverlo de sitio.**

**7. Inversión inicial**
**~$600 USD (≈ $2.000.000 COP)** en 4-5 meses, más tu tiempo.

**8. Mantenimiento mensual**
**~$240 USD (≈ $792.000 COP)** en el Escenario B, que es el que recomiendo.

**9. Qué implementaría primero**
Nada de cara al usuario. **Primero las Fases 0, 1 y 2**: datos licenciados, API paginada, modelo en servidor, cuentas. Son invisibles y son las únicas que hoy impiden cobrar.

**10. Tiempo hasta versión comercial**
**4-5 meses** a tiempo parcial, con las fases en orden.

**11. Posibilidades reales de monetización**
**Reales pero modestas.** El equilibrio está en ~21 suscriptores y un sueldo mínimo en ~70. Es un negocio de nicho defendible, no un producto masivo. La API propia a terceros está **bloqueada** por licencia.

**12. Si fuera mi proyecto, ¿cómo invertiría?**

En este orden exacto:

1. **$0 — Fase 0.** Las cuatro respuestas gratis. Si el abogado dice que no se puede cobrar en Colombia, me ahorré todo lo demás.
2. **$0 — Prueba de Sportmonks.** Confirmar el xG sudamericano antes de pagar.
3. **~$120/mes — Datos licenciados y arquitectura.** El dinero va a lo aburrido, que es lo que desbloquea.
4. **$0 — Cuentas.** Solo tiempo.
5. **~$50/mes — Facturación y SEO**, y salir con 10 usuarios de prueba gratuitos.
6. **Solo entonces**, con gente pagando, el resto.

**Y lo que no haría:** no gastaría un peso en datos en vivo, jugadores ni mapas de calor hasta tener 20 personas pagando. Esas funciones se ven muy bien en una demo y no las pide nadie que no esté ya usando el producto.

---

## 11. Lo que esta auditoría no cubre

- **No verifiqué los precios de API-Football en su web**: responde 403 con verificación antibots y no la sorteé. Las cifras citadas vienen del listado de RapidAPI y hay que confirmarlas.
- **No reconfirmé la cobertura de xG de Sportmonks en Sudamérica**: el dato es del 14/09/2026 y es el punto más decisivo del informe. Se resuelve gratis en su prueba.
- **No leí los términos y condiciones de Goalserve** ni de Sportradar.
- **No hay asesoría legal aquí.** Lo que digo sobre FotMob y Coljuegos es lectura de términos públicos y una observación de red, no una opinión jurídica.
- **Las cifras de monetización son hipótesis sin ningún dato de mercado detrás.**
- **No medí el rendimiento bajo carga** porque no hay nada que cargar: la plataforma nunca ha tenido más de un usuario.
