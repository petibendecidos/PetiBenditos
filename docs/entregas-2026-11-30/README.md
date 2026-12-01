# Dashboard estratégico integral CIO/CTO (Gobierno de TI, Datos e IA)

Entrega del curso Gobierno y Servicios de TI (Universidad Santiago de Cali, docente Jair Sanclemente Castro): "Cargar: Desarrollar y cargar enlace de un dashboard estratégico integral CIO/CTO" (Unidad 6. Gobierno de IA; cierre: miércoles 2 de diciembre de 2026, 23:59). Equipo Firmes por la Gobernanza (J. M. Salas, L. A. De Avila, N. Chávez, J. P. Sotelo, J. E. Aldana).

Aplicación web interactiva sin servidor (HTML5, CSS3 moderno, JavaScript y Chart.js 4) diseñada para toma de decisiones en tiempo real sobre la operación de **Perficient Inc. en Colombia**, integrando en un solo tablero los entregables de **Gobierno de TI**, **Gobierno de Datos** y **Gobierno de IA**.

## Archivos

| Archivo | Qué es |
|---|---|
| [dashboard-cio-integral/index.html](dashboard-cio-integral/index.html) | Punto de entrada de la aplicación web (5 vistas, barra lateral de filtros contextuales, modales nativos `<dialog>`). |
| [dashboard-cio-integral/styles.css](dashboard-cio-integral/styles.css) | Hoja de estilos en tema oscuro ejecutivo (CSS Grid con barra lateral fija y cajón móvil, `@container`, tablas con encabezados fijos). |
| [dashboard-cio-integral/app.js](dashboard-cio-integral/app.js) | Motor de cálculo (replica exactamente `medidas.dax`), gráficos interactivos con filtrado cruzado, simulador de escenarios y bitácora exportable a CSV. |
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

## Cómo regenerar y publicar el enlace

```bash
python scripts/generar_datos_dashboard_integral.py
python -m http.server 8765 --directory docs/entregas-2026-11-30/dashboard-cio-integral
```

Para activar el enlace público en GitHub Pages:

1. En el repositorio en GitHub (`petibendecidos/PetiBenditos` o `Luxury213/PetiBenditos`), ir a **Settings → Pages**.
2. En **Build and deployment → Source**, seleccionar **GitHub Actions**.
3. Ejecutar o esperar el workflow **Publicar Tablero CIO/CTO en GitHub Pages**. El enlace público quedará activo en:
   - `https://petibendecidos.github.io/PetiBenditos/` (o `https://luxury213.github.io/PetiBenditos/`).
