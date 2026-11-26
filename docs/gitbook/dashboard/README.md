# Qué muestra el dashboard

El dashboard "Gobierno de datos, IA y TI (ISO/IEC 38500:2024)" es un informe de Power BI Desktop para el Comité Directivo del PETI. Tiene tres páginas visibles (Resumen, Portafolio y Operación) y una página oculta de detalle (Hoja de vida). Trabaja sobre un modelo en estrella de 14 tablas con datos sintéticos y 35 medidas DAX.

## Para quién es y qué decide

| Usuario | Qué hace con el dashboard |
|---|---|
| Comité Directivo del PETI (trimestral) | Revisa el cumplimiento de los indicadores, aprueba ajustes al portafolio y acepta o escala el riesgo residual |
| Comité Táctico de TI (mensual) | Sigue la operación por célula y prepara los planes correctivos que suben al Comité Directivo |

Las dos instancias son propuestas del PETI (§12).

## Cómo entra la ISO/IEC 38500:2024

* **Cada indicador tiene un principio** (§5.2 a §5.12), **una tarea del modelo** (involucrar a las partes interesadas, evaluar, dirigir o monitorear) y **un elemento del marco** (§7.2). La página Resumen agrupa los indicadores por tarea.
* **Los 11 principios están en el modelo aunque alguno no tenga indicador.** Propósito (5.2) y Liderazgo (5.8) quedan sin indicador a propósito: el tablero no los mide; se revisan en las actas del comité y en la autoevaluación de gobierno de TI. Es un hallazgo, no un error.
* **Las decisiones se registran** con fecha, ciclo, célula, tema, justificación, decisión y responsable, como pide la guía de gobierno de TI de EIS. Son las mismas columnas de la bitácora del [flujo automatizado](../flujo/README.md).

## Página 1: Resumen

Responde a la tarea **evaluar**: ¿cómo van los indicadores y qué decidió el Comité?

* Conteo de indicadores en meta (bueno), intermedios y bajos, y la ejecución acumulada del PETI.
* Cumplimiento de cada indicador, de mayor a menor.
* Indicadores por tarea de la norma, con su estado.
* Decisiones recientes del Comité.
* Filtros por dominio (TI, datos, IA), por tarea de la norma y por célula.

![Página Resumen, corte de septiembre de 2027](../imagenes/dashboard-resumen.png)

## Página 2: Portafolio

Responde a la tarea **dirigir**: ¿qué proyectos van atrasados y qué riesgos subieron?

* Proyectos terminados, en ejecución, atrasados y por iniciar al mes de corte. Solo "atrasados" va en rojo.
* Proyectos terminados según el plan y en la realidad, mes a mes.
* Proyectos por objetivo de TI y por estado.
* Riesgos del PETI (§11) con su nivel inicial y su nivel al corte.
* Filtros por fase, objetivo y estado.

![Página Portafolio, corte de septiembre de 2027](../imagenes/dashboard-portafolio.png)

## Página 3: Operación

Responde a la tarea **monitorear** y a la de **involucrar a las partes interesadas**: ¿la seguridad, la IA y la atención a titulares de datos están en meta?

* Remediación de vulnerabilidades críticas (KPI-05), cobertura del inventario de IA (KPI-08), supervisión humana de la IA (IA-02) y solicitudes de titulares respondidas en plazo (DAT-01).
* Horas de remediación de vulnerabilidades críticas por célula.
* Vulnerabilidades detectadas por mes y severidad.
* Sistemas de IA desde que se identifican hasta que tienen supervisión humana.
* Solicitudes de titulares por mes, consultas y reclamos.
* Filtros por severidad, riesgo de la IA y célula.

![Página Operación, corte de septiembre de 2027](../imagenes/dashboard-operacion.png)

## Hoja de vida (página oculta)

Con clic derecho sobre un indicador, **Obtener detalles → Hoja de vida** abre su ficha completa con los campos de la hoja de vida del Anexo 1 del MinTIC: fórmula, meta, frecuencia, responsable, principio, tarea y elemento de la norma. Muestra también su tendencia mensual frente a la meta y el desglose por célula. No tiene captura en esta documentación; se muestra en vivo en la sustentación.

## Cómo se usa

| Control | Qué hace |
|---|---|
| Mes de corte | Recalcula todo como lo veía el Comité en ese mes, de octubre de 2026 a septiembre de 2027. Está sincronizado en las tres páginas; sin selección muestra septiembre de 2027 |
| Célula | Filtra los indicadores que se miden por célula. Los de toda la operación conservan su valor y lo marcan como "toda la operación" |
| Botones de cada página | Dominio y tarea de la norma (Resumen); fase, objetivo y estado (Portafolio); severidad y riesgo de la IA (Operación) |
| Clic derecho → Obtener detalles | Abre la hoja de vida del indicador |

## Qué cambió frente al tablero de Grafana del 4 de noviembre

| Antes | Ahora |
|---|---|
| 22 paneles en una sola página, todos con el mismo peso | Tres páginas, una por pregunta del Comité, y una hoja de vida por indicador |
| Bloques de color saturados | Rojo solo para estado bajo, proyectos atrasados y riesgo alto; un color fijo por dominio (TI azul, datos naranja, IA verde) |
| Series rectas y metas planas | Ruido mensual, un mes sin reporte, frecuencias reales y retrocesos |
| Paneles de tickets y tiempos de atención: gestión, no gobierno | Solo los 13 indicadores del PETI y cinco complementarios de datos e IA, cada uno con su principio y tarea de la norma |
| Instantánea sin filtros | Mes de corte movible, filtros con botones y detalle por indicador |
| Metas del mes 12 supuestas | Metas del año 1 tomadas del PETI (§7) |

## Qué se entrega

El archivo de Power BI (`.pbix`, con los datos importados: abre en cualquier equipo con Power BI Desktop) y un documento Word con la justificación, el catálogo de indicadores, la lectura al corte y las capturas. Están en el repositorio del proyecto, carpeta `docs/entregas-2026-11-16/dashboard-iso38500/`, junto con el libro de datos, el archivo de control, el tema y las medidas DAX.
