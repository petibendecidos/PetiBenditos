# Dashboard estratégico integral CIO/CTO (Gobierno de TI, Datos e IA)

Entrega del curso Gobierno y Servicios de TI (Universidad Santiago de Cali, docente Jair Sanclemente Castro): "Cargar: Desarrollar y cargar enlace de un dashboard estratégico integral CIO/CTO" (Unidad 6. Gobierno de IA; cierre: miércoles 2 de diciembre de 2026, 23:59). Equipo Firmes por la Gobernanza (J. M. Salas, L. A. De Avila, N. Chávez, J. P. Sotelo, J. E. Aldana).

Aplicación web interactiva sin servidor (HTML5, CSS3 moderno, JavaScript y Chart.js 4) diseñada para toma de decisiones en tiempo real sobre la operación de **Perficient Inc. en Colombia**, integrando en un solo tablero los entregables de **Gobierno de TI**, **Gobierno de Datos** y **Gobierno de IA**.

## Archivos

| Archivo | Qué es |
|---|---|
| [dashboard-cio-integral/index.html](dashboard-cio-integral/index.html) | Punto de entrada de la aplicación web (6 vistas, barra lateral de filtros contextuales, modales nativos `<dialog>`). |
| [dashboard-cio-integral/styles.css](dashboard-cio-integral/styles.css) | Hoja de estilos en tema oscuro ejecutivo (CSS Grid con barra lateral fija y cajón móvil, `@container`, tablas con encabezados fijos). |
| [dashboard-cio-integral/app.js](dashboard-cio-integral/app.js) | Motor de cálculo (replica exactamente `medidas.dax`), gráficos, simulador, pronósticos académicos y centro de exportaciones CSV/ZIP. |
| [dashboard-cio-integral/data.js](dashboard-cio-integral/data.js) | Paquete de datos unificado extraído de los libros y diagnósticos del repositorio. |
| `scripts/generar_datos_dashboard_integral.py` | Script reproducible que extrae y valida los datos contra `control_corte_mes12.csv`. |
| `.github/workflows/pages.yml` | Flujo de publicación automática en GitHub Pages. |

## Qué integra y qué decisiones habilita

1. **Barra lateral de navegación y filtros en tiempo real:** controles globales de **Mes de corte** (deslizador y selector Mes 1 a Mes 12) y **Célula operativa** (12 células), más **filtros contextuales propios de cada vista** (Dominio/Estado en Resumen, Estado PETI/COBIT en TI, Área/Ola/Buscador DAMA en Datos, Exposición en IA y Foco en Bitácora). Cada tarjeta y gráfico indica si el indicador mide toda la `Operación`, `12 células` o un diagnóstico `Base`, evitando ambigüedad al filtrar.
2. **Vista 1 — Resumen Ejecutivo CIO/CTO:** 18 indicadores validados al 100 % contra `control_corte_mes12.csv`, comparativo de madurez multimarco (BSC, MinTIC, CEIPA, EIS, COBIT 2019 y DAMA-DMBOK2), agrupación por tarea ISO/IEC 38500:2024 y panel de alertas accionables. Clic en cualquier barra abre la **Hoja de vida del indicador** con tendencia mensual y desglose por célula.
3. **Vista 2 — Gobierno de TI:** curva S de los 25 proyectos del PETI Colombia v1.0, capacidad COBIT 2019 por dominio (40 objetivos, filtro rápido para los 11 de riesgo alto y los 24 sin responsable), MTTR crítico por célula (`KPI-05` sobre 2.531 vulnerabilidades) y evolución de riesgos `R01`–`R08`.
4. **Vista 3 — Gobierno de Datos (DAMA-DMBOK2 + Ley 1581):** evolución mensual de 79 solicitudes de titulares (`DAT-01`), evolución trimestral de activos clasificados y transferencias internacionales (`DAT-02`, `DAT-03`), radar de madurez de las 11 áreas (`0,83` → `2,63`, brecha `1,80`), y brechas por área con clic para filtrar los 44 reactivos auditados y las 18 iniciativas en 3 olas.
5. **Vista 4 — Gobierno de IA (ISO/IEC 42001 + NIST AI RMF):** embudo de los 50 sistemas de IA (identificados → registrados `KPI-08` → supervisión humana `IA-02` → evaluación de riesgo `IA-01`), exposición por riesgo y datos personales, e inconsistencias detectadas (`KPI-03` frente a fase 3).
6. **Vista 5 — Simulador de Decisiones y Bitácora:** simulador interactivo "¿Qué pasa si...?" con cuatro palancas respaldadas por los análisis de sensibilidad del repositorio (vigencia ISO/IEC 27001 `PUB-002`, adelantar `P2.8` a fase 1, plan de choque MTTR/rotación y ejecución por olas DMMA) + registro de nuevas decisiones del Comité con exportación a CSV.
7. **Vista 6 — Pronósticos:** proyección de los indicadores con continuidad mensual para los próximos 1, 2 o 3 meses. Compara una tendencia lineal con el último valor conocido; muestra errores retrospectivos, una prueba reservada y el motivo por el que otras series no se proyectan. Los controles globales de Mes y Célula delimitan la información utilizada. Indicador, Horizonte y Método son filtros propios de esta vista.

## Alcance de la función predictiva

Las cinco vistas originales describen el estado del ejercicio y permiten simular decisiones mediante supuestos. La sexta añade **pronósticos estadísticos académicos** ajustados a las series disponibles. Los pronósticos son estimaciones, no reportes futuros ni efectos causales del portafolio.

La nota de datos de `data.js` declara que las series operativas son **sintéticas y reproducibles (semilla 38500)**. Por ello, la evaluación implementada demuestra el funcionamiento del método en el ejercicio; no acredita su desempeño sobre la operación real de Perficient. El horizonte de datos corresponde al PETI académico y no a la fecha actual del navegador.

Las vistas **Resumen, TI, Datos, IA y Decisiones** también presentan un bloque **«Qué podría pasar»** junto a su resumen. Compara el valor reportado con la proyección, muestra el cambio, el rango de referencia y el error reservado, y permite abrir el detalle del mismo indicador con idéntico horizonte y método automático. El control **Horizonte de perspectiva** de la barra lateral afecta solo a las proyecciones de esa vista y conserva su selección al navegar.

El Resumen aplica sus filtros de Dominio, Estado y Tarea ISO a esta perspectiva. TI, Datos e IA usan los indicadores de su dominio; los filtros de tablas PETI, COBIT, DAMA o inventario no modifican las series de los indicadores. Decisiones reúne los dominios y mantiene el pronóstico independiente de las palancas del simulador. Las series sin datos suficientes se identifican con su motivo, sin presentar ceros como pronósticos. Cada bloque se exporta a CSV o como parte del ZIP de la vista.

| Elemento | Regla aplicada |
|---|---|
| Datos de entrada | Se reutiliza `computeKpiAt` para obtener cada mes con reporte efectivo hasta el corte. Se conservan agregación y ponderación existentes. No se rellenan meses sin reporte. |
| Condición de uso | Para un horizonte de `h` meses se requieren al menos `h + 6` reportes mensuales consecutivos y reporte en el corte. Se excluyen indicadores binarios y series sin continuidad suficiente. Se comprueba la periodicidad observada; la frecuencia declarada del catálogo puede ser distinta, como en KPI-01. |
| Métodos | Último valor conocido o regresión lineal por mínimos cuadrados, con un máximo de 6 observaciones por ajuste. La tendencia usa el mes como variable temporal. |
| Selección automática | Se calculan pronósticos retrospectivos al mismo horizonte elegido para 3 meses de evaluación. Cada ajuste utiliza exclusivamente datos anteriores a su objetivo. Se escoge el menor error absoluto medio (MAE); en empate se conserva el último valor. También puede fijarse un método manualmente. |
| Prueba reservada | Un cuarto mes, el más reciente del corte, no interviene en la selección. Se muestra el error absoluto del elegido y del último valor sobre ese mes. Después se reajusta el método con los reportes disponibles para producir el pronóstico futuro. Una sola prueba reservada no demuestra generalización. |
| Rango de referencia | Para cada paso se muestra el pronóstico ± el mayor error absoluto de los 4 cortes retrospectivos a ese paso. Es una referencia empírica de error; no tiene una cobertura probabilística garantizada. Un error nulo en una serie corta no significa certeza. |
| Límites de dominio | Coberturas entre 0 y 100 %, horas y cantidades no negativas y ejecución acumulada KPI-01 sin disminuciones. Los mismos límites se aplican durante evaluación y pronóstico. No se recorta la variación de costos como si fuera una cobertura. |
| Metas | Se conservan las referencias existentes de M12 y M24. No se interpolan metas mensuales ni se califica incumplimiento de una meta intermedia inexistente. |
| Separación del simulador | Las palancas del simulador no afectan el modelo estadístico ni sus datos de entrada. Los diagnósticos base tampoco se extrapolan. |
| Exportación | Gráfico, tabla de disponibilidad y evaluación retrospectiva se descargan en CSV individual o juntos en ZIP. Se incluyen horizonte, método, tipo de dato y límites del ejercicio; los valores sin pronóstico se dejan vacíos con su motivo. |

Referencias metodológicas: [Hyndman y Athanasopoulos, *Forecasting: Principles and Practice*, métodos de referencia y evaluación temporal](https://otexts.com/fpp3/toolbox.html); [NIST, regresión por mínimos cuadrados y límites de extrapolación](https://www.itl.nist.gov/div898/handbook/pmd/section1/pmd141.htm).

La comprobación reproducible del modelo y del control de los 18 indicadores se ejecuta sin dependencias adicionales:

```bash
node scripts/verificar_pronosticos_dashboard.cjs
```

## Control de cambios

| Fecha | Cambio | Integridad |
|---|---|---|
| 2026-12-01 | Se añade la vista de pronósticos, evaluación temporal, límites de uso y exportación de resultados. | Se mantienen `data.js`, el generador de datos y las fórmulas originales de los indicadores. |
| 2026-12-01 | Se integra «Qué podría pasar» en los resúmenes de las cinco vistas estratégicas, con horizonte por vista y acceso al pronóstico correspondiente. | Se reutiliza el mismo modelo estadístico, sin alterar datos, indicadores ni supuestos del simulador. |

## Cómo regenerar y publicar el enlace

```bash
python scripts/generar_datos_dashboard_integral.py
python -m http.server 8765 --directory docs/entregas-2026-11-30/dashboard-cio-integral
```

Para activar el enlace público en GitHub Pages:

1. En el repositorio en GitHub (`petibendecidos/PetiBenditos`), ir a **Settings → Pages**.
2. En **Build and deployment → Source**, seleccionar **GitHub Actions**.
3. Ejecutar o esperar el workflow **Publicar Tablero CIO/CTO en GitHub Pages**. El enlace público quedará activo en:
   - `https://petibendecidos.github.io/PetiBenditos/`.
