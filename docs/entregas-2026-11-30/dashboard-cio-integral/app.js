(() => {
  "use strict";

  const D = window.CIO_DATA;
  if (!D) {
    console.error("No se cargó window.CIO_DATA desde data.js");
    return;
  }

  // Configure Chart.js for crisp dark executive readability
  if (window.Chart) {
    Chart.defaults.color = "#a4afb8";
    Chart.defaults.font.family = 'Inter, "Segoe UI", sans-serif';
    Chart.defaults.font.size = 11;
    Chart.defaults.locale = "es-CO";
    Chart.defaults.animation = false;
    Chart.defaults.borderColor = "rgba(164, 175, 184, 0.10)";
    Chart.defaults.plugins.legend.labels.padding = 16;
    Chart.defaults.plugins.legend.labels.boxHeight = 8;
    Chart.defaults.plugins.legend.labels.color = "#cbd2d8";
    Chart.defaults.plugins.tooltip.backgroundColor = "#11171b";
    Chart.defaults.plugins.tooltip.titleColor = "#edf1f3";
    Chart.defaults.plugins.tooltip.bodyColor = "#cbd2d8";
    Chart.defaults.plugins.tooltip.borderColor = "#45515b";
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.displayColors = false;
    Chart.defaults.plugins.tooltip.titleMarginBottom = 8;
    Chart.defaults.plugins.tooltip.callbacks.title = (items) => wrapLabel(items[0]?.label || "", window.innerWidth < 600 ? 32 : 70);
    Chart.defaults.plugins.tooltip.callbacks.label = formatChartTooltip;
    Chart.register({
      id: "executiveReadability",
      beforeInit(chart) {
        const id = chart.canvas.id;
        const mobile = window.matchMedia("(max-width: 600px)").matches;
        const options = chart.config.options;
        // El filtrado espera a que Chart.js termine de procesar el clic.
        const handleClick = options.onClick;
        if (handleClick) options.onClick = (event, elements) => {
          queueMicrotask(() => {
            if (chart.ctx && chart.canvas?.isConnected) handleClick.call(chart, event, elements, chart);
          });
        };
        const horizontal = options.indexAxis === "y";
        if (horizontal && options.scales?.y) {
          options.scales.y.ticks = {
            ...options.scales.y.ticks,
            autoSkip: false,
            callback(value) {
              const label = this.getLabelForValue(value);
              if (id === "chart-kpi-cumplimiento" && mobile) return label.split(" · ")[0];
              return wrapLabel(label, mobile ? 18 : 30);
            },
          };
        }
        if (id === "chart-kpi-cumplimiento") {
          chart.canvas.parentElement.style.height = `${Math.max(280, chart.data.labels.length * (mobile ? 29 : 43) + 55)}px`;
        }
        if (id === "chart-ia-tipo") options.plugins.legend.position = "bottom";
        if (id === "chart-simulador") {
          options.indexAxis = "y";
          options.scales = {
            x: { min: 0, max: 100, ticks: { callback: (v) => `${fmtNum(v, 0)} %` } },
            y: { grid: { display: false }, ticks: { callback(value) { return wrapLabel(this.getLabelForValue(value), mobile ? 16 : 24); } } },
          };
        }
        if (chart.config.type === "bar") Chart.defaults.datasets.bar.maxBarThickness = 24;
      },
    });
  }

  const STORAGE_KEY = "petibenditos_cio_decisions_v1";

  const COLORS = {
    brand: "#8bc9bd",
    brandStrong: "#649f93",
    brandSoft: "rgba(139, 201, 189, 0.10)",
    indigo: "#969dbd",
    ok: "#91c8a7",
    warn: "#d8b477",
    bad: "#df9693",
    neutral: "#94a3b8",
    slateSoft: "#475569",
  };

  const VIEW_META = {
    "panel-resumen": {
      title: "Resumen ejecutivo",
      ctxId: "ctx-filters-resumen",
    },
    "panel-ti": {
      title: "Gobierno de TI",
      ctxId: "ctx-filters-ti",
    },
    "panel-datos": {
      title: "Gobierno de Datos",
      ctxId: "ctx-filters-datos",
    },
    "panel-ia": {
      title: "Gobierno de IA",
      ctxId: "ctx-filters-ia",
    },
    "panel-decisiones": {
      title: "Decisiones y simulador",
      ctxId: "ctx-filters-decisiones",
    },
    "panel-pronosticos": {
      title: "Pronósticos",
      ctxId: "ctx-filters-pronosticos",
    },
  };

  const state = {
    tab: "panel-resumen",
    mes: 12,
    dominio: "Todos",
    celula: "TODAS",
    estadoKpi: "Todos",
    isoTask: null,
    proyectoEstado: "Todos",
    cobitDomain: null,
    cobitQuick: "Todos",
    damaArea: "Todas",
    damaOla: "Todas",
    damaSearch: "",
    iaFilter: "Todos",
    decFoco: "Todos",
    forecastIndicator: "KPI-05",
    forecastHorizon: 3,
    forecastMethod: "auto",
    outlookHorizons: Object.fromEntries(Object.keys(VIEW_META).filter((panel) => panel !== "panel-pronosticos").map((panel) => [panel, 3])),
    customDecisions: loadCustomDecisions(),
  };

  const charts = {};
  let dialogCharts = [];
  let simulatorExportRows = [];
  let exportSelection = [];
  let exportToastTimer;
  let forecastSnapshot = null;
  const outlookSnapshots = new Map();

  const fechaByMes = new Map(D.dim_fecha.map((f) => [f.mes, f]));
  const tareaById = new Map(D.dim_tarea.map((t) => [t.id_tarea, t]));
  const principioBySec = new Map(D.dim_principio.map((p) => [p.seccion, p]));
  const indById = new Map(D.dim_indicador.map((i) => [i.id_indicador, i]));
  const proyById = new Map(D.dim_proyecto.map((p) => [p.id_proyecto, p]));

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(val, dec = 1) {
    if (val === null || val === undefined || Number.isNaN(val)) return "—";
    return Number(val).toLocaleString("es-CO", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function wrapLabel(text, limit = 28) {
    const lines = [""];
    for (const word of String(text).split(" ")) {
      const last = lines.length - 1;
      if (lines[last] && `${lines[last]} ${word}`.length > limit) lines.push(word);
      else lines[last] += `${lines[last] ? " " : ""}${word}`;
    }
    return lines;
  }

  function radarAreaLabel(label) {
    if (window.innerWidth >= 600) return wrapLabel(label, 20);
    const aliases = {
      "Gobierno de Datos": "Gobierno", "Arquitectura de Datos": "Arquitectura",
      "Modelamiento y Diseño": "Modelado", "Almacenamiento y Operaciones": "Operaciones",
      "Datos Maestros y de Referencia": ["Maestros y", "referencia"],
      "Integración e Interoperabilidad": "Integración", "Bodegas de Datos y BI": "Bodegas y BI",
      "Documentos y Contenidos": "Documentos", "Seguridad de Datos": "Seguridad",
      "Gestión de Metadatos": "Metadatos", "Calidad de Datos": "Calidad",
    };
    return aliases[label] || wrapLabel(label, 12);
  }

  function updateTableOverflow(wrapper) {
    const note = wrapper.nextElementSibling;
    if (note?.classList.contains("table-scroll-note")) note.hidden = wrapper.scrollWidth <= wrapper.clientWidth;
  }

  function formatChartTooltip(ctx) {
    const id = ctx.chart.canvas.id;
    const horizontal = ctx.chart.options.indexAxis === "y";
    const val = ctx.chart.config.type === "doughnut" ? ctx.parsed : ctx.parsed[horizontal ? "x" : "y"] ?? ctx.parsed.r;
    const units = {
      "chart-iso-tareas": " indicadores", "chart-peti-curva": " proyectos",
      "chart-cobit-dominios": " / 5", "chart-vuln-celula": " h",
      "chart-vuln-mes": " hallazgos", "chart-titulares": " solicitudes",
      "chart-datos-tendencia": " %", "chart-dama-radar": " / 5",
      "chart-ia-embudo": " sistemas", "chart-ia-riesgo": " sistemas",
      "chart-ia-tipo": " sistemas", "chart-simulador": " %", "dlg-chart-proy": " %",
    };
    const isKpi = id === "dlg-chart-trend" || id === "dlg-chart-cells" || id === "chart-forecast";
    const ind = isKpi ? indById.get(ctx.chart.canvas.dataset.indicator) : null;
    const formatted = ind ? fmtValueWithUnit(val, ind.unidad) : `${fmtNum(val, Number.isInteger(val) ? 0 : 2)}${units[id] || ""}`;
    return `${ctx.dataset.label || ctx.label}: ${formatted}`;
  }

  function refreshCardScopes() {
    const cell = state.celula === "TODAS" ? "12 células" : state.celula;
    const cut = `M${state.mes}`;
    const scopeMap = {
      "chart-kpi-cumplimiento": `Operación + ${cell} · Corte ${cut} · Último reporte por indicador`,
      "chart-marcos": "Operación · Base fija · Meta a 24 meses",
      "chart-iso-tareas": `Operación + ${cell} · Corte ${cut}`,
      "tbl-resumen-kpis": `Operación + ${cell} · Corte ${cut} · Rep. M# por fila`,
      "resumen-alertas": `Operación + ${cell} · Corte ${cut} · DAMA: Base fija`,
      "chart-peti-curva": `Operación · M1–${cut}`,
      "chart-cobit-dominios": "Operación · Base fija · Meta a 24 meses",
      "chart-vuln-celula": `12 células · Corte ${cut} · Selección: ${cell}`,
      "chart-vuln-mes": `${cell} · M1–${cut}`,
      "tbl-proyectos": `Operación · Corte ${cut}`,
      "tbl-cobit": "Operación · Base fija",
      "tbl-riesgos": "Operación · Base y estado de referencia fijos (M12)",
      "chart-titulares": `Operación · M1–${cut}`,
      "chart-datos-tendencia": `Operación · Corte ${cut} · Reporte trimestral`,
      "chart-dama-radar": "Operación · Base fija del 29 nov · Meta a 24 meses",
      "chart-dama-brechas": "Operación · Base fija del 29 nov",
      "tbl-dama-ruta": "Operación · Base fija · Área y ola seleccionadas",
      "tbl-dama-reactivos": "Operación · Base fija · Área y búsqueda seleccionadas",
      "chart-ia-embudo": `${cell} · Corte ${cut}`,
      "chart-ia-riesgo": `${cell} · Corte ${cut}`,
      "chart-ia-tipo": `${cell} · Corte ${cut}`,
      "ia-hallazgos": `${cell} · Corte ${cut} · PETI: Base fija`,
      "tbl-sistemas-ia": `${cell} · Corte ${cut} · Exposición seleccionada`,
      "chart-simulador": "Operación · Base fija → Escenario propuesto",
      "tbl-decisiones": `Operación + ${cell} · Corte ${cut} + registros locales`,
      "form-decision": `Operación + ${cell} · Corte ${cut} · Registro local`,
      "chart-forecast": `${indById.get(state.forecastIndicator)?.nivel === "Operación" ? "Operación" : cell} · Reportes hasta ${cut} · Pronóstico a ${state.forecastHorizon} mes(es)`,
      "tbl-forecasts": `Operación + ${cell} · Reportes hasta ${cut} · Proyecciones académicas`,
      "tbl-forecast-validation": `${indById.get(state.forecastIndicator)?.nivel === "Operación" ? "Operación" : cell} · Evaluación retrospectiva a ${state.forecastHorizon} mes(es) · Hasta ${cut}`,
    };
    document.querySelectorAll(".tab-panel .card").forEach((card) => {
      const content = card.querySelector("canvas, table, .alerts-list, form, .outlook-content");
      const header = card.querySelector(".card-header");
      if (!content || !header) return;
      let scope = card.querySelector(".card-scope");
      if (!scope) {
        scope = document.createElement("div");
        scope.className = "card-scope";
        header.after(scope);
      }
      scope.textContent = content.matches(".outlook-content") ? strategicOutlookScope(card.dataset.strategicPanel) : scopeMap[content.id] || `Operación · Corte ${cut}`;
      scope.dataset.fixed = String(scope.textContent.includes("fija") || content.id === "tbl-riesgos");
      if (content.tagName === "CANVAS") {
        content.setAttribute("role", "img");
        content.setAttribute("aria-label", `${header.querySelector("h3").textContent}. ${scope.textContent}`);
      }
    });
    document.querySelectorAll(".kpi-strip .kpi-scope-tag").forEach((tag) => {
      const label = tag.dataset.scopeLabel || (tag.dataset.scopeLabel = tag.textContent);
      if (label.includes("Base")) {
        tag.textContent = `Operación · ${label}`;
      } else if (!label.includes(" · ")) {
        const button = tag.closest(".kpi-card");
        const id = button.dataset.dkpi || button.dataset.iakpi || { kpi05: "KPI-05", kpi08: "KPI-08", "go-ti": "KPI-01" }[button.dataset.action];
        const result = id ? computeKpiAt(indById.get(id), state.mes, state.celula) : null;
        const area = result?.isOp ? "Operación" : label.startsWith("Rep.") || label.startsWith("Mes") || label === "Sin rep." ? "Operación" : label === "Todos" || ["TI", "Datos", "IA"].includes(label) ? `Operación + ${cell}` : label;
        tag.textContent = `${area} · ${result ? result.mesUltimo ? `Rep. M${result.mesUltimo}` : "Sin reporte" : cut}`;
      }
    });
  }

  function fmtValueWithUnit(val, unidad) {
    if (val === null || val === undefined || Number.isNaN(val)) return "—";
    const r = Math.round(val * 10) / 10;
    const dec = Math.abs(r - Math.trunc(r)) < 0.001 ? 0 : 1;
    if (unidad === "%") return `${fmtNum(r, dec)} %`;
    if (unidad === "h") return `${fmtNum(r, dec)} h`;
    if (unidad === "sí/no") return r >= 1 ? "Sí" : "No";
    return fmtNum(r, dec);
  }

  function statusBadgeClass(status) {
    if (["Bueno", "Terminado", "Controlado", "Sí", "En plazo", "Gobernado"].includes(status)) return "badge-ok";
    if (["Intermedio", "Prioritario", "En ejecución", "Sin eval. riesgo"].includes(status)) return "badge-warn";
    if (["Bajo", "Atrasado", "Crítico", "No", "Fuera de plazo", "Sin registrar"].includes(status)) return "badge-bad";
    return "badge-neutral";
  }

  function riskBadgeClass(level) {
    if (level === "Alto") return "badge-bad";
    if (level === "Medio") return "badge-warn";
    if (level === "Bajo") return "badge-ok";
    return "badge-neutral";
  }

  function colorForKpiState(estado) {
    if (estado === "Bueno") return COLORS.ok;
    if (estado === "Intermedio") return COLORS.warn;
    if (estado === "Bajo") return COLORS.bad;
    return COLORS.slateSoft;
  }

  function loadCustomDecisions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCustomDecisions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.customDecisions));
    } catch {}
  }

  function destroyChart(id) {
    if (charts[id]) {
      charts[id].destroy();
      delete charts[id];
    }
  }

  function destroyDialogCharts() {
    for (const c of dialogCharts) c.destroy();
    dialogCharts = [];
  }

  // Exportaciones de los datos que respaldan la vista, sin alterar el motor.
  const EXPORT_UNITS = {
    "chart-marcos": "%", "chart-iso-tareas": "indicadores", "chart-peti-curva": "proyectos",
    "chart-cobit-dominios": "nivel / 5", "chart-vuln-celula": "h", "chart-vuln-mes": "hallazgos",
    "chart-titulares": "solicitudes", "chart-datos-tendencia": "%", "chart-dama-radar": "nivel / 5",
    "chart-dama-brechas": "puntos de nivel", "chart-ia-embudo": "sistemas", "chart-ia-riesgo": "sistemas",
    "chart-ia-tipo": "sistemas", "chart-simulador": "%", "dlg-chart-proy": "%",
  };

  function exportText(element) {
    if (!element) return "";
    const copy = element.cloneNode(true);
    copy.querySelectorAll("br").forEach((br) => br.replaceWith(document.createTextNode("\n")));
    return copy.textContent.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
  }

  function applicableExportFilters(id) {
    if (id.startsWith("outlook-")) {
      const panel = `panel-${id.slice("outlook-".length)}`;
      const domain = STRATEGIC_OUTLOOK_DOMAINS[panel];
      return `Horizonte: ${state.outlookHorizons[panel]} mes(es); Método: Automático; ${panel === "panel-resumen" ? applicableExportFilters("tbl-resumen-kpis") : domain ? `Dominio: ${domain}` : "Todos los dominios"}`;
    }
    if (["chart-forecast", "tbl-forecasts", "tbl-forecast-validation"].includes(id)) {
      return `Horizonte: ${state.forecastHorizon} mes(es); Método solicitado: ${FORECAST_METHODS[state.forecastMethod]}${id === "tbl-forecasts" ? "; Todos los indicadores" : `; Indicador: ${state.forecastIndicator}`}`;
    }
    const task = state.isoTask ? tareaById.get(state.isoTask)?.tarea : null;
    const summary = [["Dominio", state.dominio, "Todos"], ["Tarea ISO", task, null]];
    const filters = {
      "chart-kpi-cumplimiento": [...summary, ["Estado", state.estadoKpi, "Todos"]],
      "tbl-resumen-kpis": [...summary, ["Estado", state.estadoKpi, "Todos"]],
      "resumen-cards": summary, "resumen-alertas": [["Dominio", state.dominio, "Todos"]],
      "chart-iso-tareas": [["Dominio", state.dominio, "Todos"]],
      "tbl-proyectos": [["Estado PETI", state.proyectoEstado, "Todos"]],
      "tbl-cobit": [["Dominio COBIT", state.cobitDomain, null], ["Foco COBIT", state.cobitQuick === "SinResp" ? "Sin responsable" : state.cobitQuick, "Todos"]],
      "tbl-dama-ruta": [["Área DAMA", state.damaArea, "Todas"], ["Ola", state.damaOla, "Todas"]],
      "tbl-dama-reactivos": [["Área DAMA", state.damaArea, "Todas"], ["Búsqueda", state.damaSearch, ""]],
      "tbl-sistemas-ia": [["Exposición", { SinEval: "Sin evaluación de riesgo", DatosPers: "Con datos personales" }[state.iaFilter] || state.iaFilter, "Todos"]],
      "tbl-decisiones": [["Foco de decisión", state.decFoco, "Todos"]],
    };
    if (["sim-metrics", "chart-simulador"].includes(id)) {
      return `ISO 27001 vigente: ${document.getElementById("sim-iso27001").checked ? "Sí" : "No"}; Adelantar P2.8: ${document.getElementById("sim-adelantar-p28").checked ? "Sí" : "No"}; Plan de choque: ${document.getElementById("sim-choque-mttr").checked ? "Sí" : "No"}; Ola DMMA: ${document.getElementById("sim-dama-ola").value}`;
    }
    return (filters[id] || []).filter(([, value, initial]) => value !== initial && value != null).map(([label, value]) => `${label}: ${value}`).join("; ") || "Sin filtros contextuales";
  }

  function exportResource(id, title, columns, rows, scope, kind = "Reporte al corte") {
    return {
      id, title, columns, rows,
      metadata: {
        vista: VIEW_META[state.tab].title,
        mes_corte: state.mes,
        periodo_corte: fechaByMes.get(state.mes)?.etiqueta || "",
        celula_consulta: state.celula === "TODAS" ? "12 células" : state.celula,
        alcance: scope,
        origen_datos: kind,
        filtros_aplicados: applicableExportFilters(id),
      },
    };
  }

  function exportChartRows(chart) {
    const id = chart.canvas.id;
    const indicator = indById.get(chart.canvas.dataset.indicator);
    const unit = indicator?.unidad || EXPORT_UNITS[id] || "";
    return chart.data.datasets.flatMap((dataset, datasetIndex) => {
      if (!chart.isDatasetVisible(datasetIndex)) return [];
      return chart.data.labels.flatMap((label, index) => {
        if (chart.config.type === "doughnut" && !chart.getDataVisibility(index)) return [];
        const value = dataset.data[index] ?? null;
        return [[Array.isArray(label) ? label.join(" ") : label, dataset.label || "Distribución", value, unit, value === null ? "Sin reporte" : "Disponible"]];
      });
    });
  }

  function snapshotExport(id) {
    const element = document.getElementById(id);
    if (!element) return null;
    const card = element.closest(".card");
    const title = card?.querySelector("h3")?.textContent || "Indicadores destacados";
    const scope = card?.querySelector(".card-scope")?.textContent || "Operación y células · Alcance por registro";
    const kind = id === "sim-metrics" || id === "chart-simulador" ? "Escenario propuesto" : ["chart-marcos", "chart-cobit-dominios", "tbl-cobit", "tbl-riesgos", "chart-dama-radar", "chart-dama-brechas", "tbl-dama-ruta", "tbl-dama-reactivos"].includes(id) ? "Base fija" : id.endsWith("-cards") || id.includes("alertas") || id === "ia-hallazgos" ? "Alcance por registro" : "Reporte al corte";
    if (element.matches(".outlook-content")) return snapshotStrategicOutlookExport(id, scope);
    if (["chart-forecast", "tbl-forecasts", "tbl-forecast-validation"].includes(id)) return snapshotForecastExport(id, title, scope);
    if (id === "chart-kpi-cumplimiento" || id === "tbl-resumen-kpis") {
      let results = getFilteredKpiResults().filter((r) => state.estadoKpi === "Todos" || r.estado === state.estadoKpi);
      if (id === "chart-kpi-cumplimiento") results = [...results].sort((a, b) => (a.cumplimiento ?? -1) - (b.cumplimiento ?? -1));
      return exportResource(id, title, ["id_indicador", "indicador", "dominio", "alcance_indicador", "mes_ultimo_reporte", "valor", "unidad", "meta", "cumplimiento_pct", "estado"], results.map((r) => [r.ind.id_indicador, r.ind.nombre, r.ind.dominio, r.isOp ? "Operación" : state.celula === "TODAS" ? "12 células" : state.celula, r.mesUltimo, r.valor, r.ind.unidad, r.meta, r.cumplimiento, r.estado]), scope);
    }
    if (element.matches(".kpi-strip")) {
      const rows = [...element.querySelectorAll(".kpi-card")].map((box) => [exportText(box.querySelector(".kpi-card-label")), exportText(box.querySelector(".kpi-card-value")), exportText(box.querySelector(".kpi-scope-tag")), exportText(box.querySelector(".kpi-card-sub"))]);
      return exportResource(id, "Indicadores destacados", ["indicador", "valor_mostrado", "alcance_indicador", "detalle"], rows, scope, kind);
    }
    if (id === "sim-metrics") return exportResource(id, "Resultados del simulador", ["indicador", "valor_base", "valor_escenario", "delta_vs_base", "unidad"], simulatorExportRows.map((row) => [...row]), "Operación · Base fija y escenario propuesto", kind);
    if (element.tagName === "CANVAS") {
      const chart = Chart.getChart(element);
      if (!chart) return null;
      const resource = exportResource(id, title, ["categoria", "serie", "valor", "unidad", "disponibilidad"], exportChartRows(chart), scope, kind);
      const hidden = chart.data.datasets.filter((_, index) => !chart.isDatasetVisible(index)).map((dataset) => dataset.label);
      if (chart.config.type === "doughnut") hidden.push(...chart.data.labels.filter((_, index) => !chart.getDataVisibility(index)));
      if (hidden.length) resource.metadata.filtros_aplicados += `; Leyenda: se excluyen ${hidden.join(", ")}`;
      return resource;
    }
    if (element.tagName === "TABLE") {
      if (id === "tbl-decisiones") {
        const fields = ["fecha", "instancia", "foco", "celula", "responsable", "id_indicador", "id_proyecto", "justificacion", "decision"];
        return exportResource(id, title, fields, getVisibleDecisions().map((decision) => fields.map((field) => decision[field] ?? "")), scope);
      }
      const columns = [...element.querySelectorAll("thead th")].map(exportText);
      const rows = [...element.querySelectorAll("tbody tr")].map((row) => [...row.cells].map((cell) => {
        const text = exportText(cell);
        if (!cell.classList.contains("num")) return text;
        const value = text.replace(/\./g, "").replace(",", ".");
        return /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : text;
      }));
      return exportResource(id, title, columns, rows, scope, kind);
    }
    if (element.matches(".alerts-list")) {
      return exportResource(id, title, ["hallazgo", "referencia", "detalle"], [...element.querySelectorAll(".alert-item")].map((alert) => [exportText(alert.querySelector(".alert-title")), exportText(alert.querySelector(".badge")), exportText(alert.querySelector(".alert-desc"))]), scope, kind);
    }
    return null;
  }

  function exportCatalog() {
    const panel = document.getElementById(state.tab);
    const ids = [...panel.querySelectorAll(".kpi-strip, .sim-metrics")].map((element) => element.id);
    panel.querySelectorAll(".card").forEach((card) => {
      const element = card.querySelector("canvas, table, .alerts-list, .outlook-content");
      if (element) ids.push(element.id);
    });
    return ids.map(snapshotExport).filter(Boolean);
  }

  function exportCell(value) {
    if (value == null) return "";
    if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString("es-CO", { useGrouping: false, maximumFractionDigits: 15 }) : "";
    const text = String(value);
    return /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
  }

  function serializeExport(resource, delimiter = ";") {
    const metadata = Object.entries(resource.metadata);
    const headers = [...metadata.map(([key]) => key), ...resource.columns];
    const quote = (value) => `"${exportCell(value).replace(/"/g, '""')}"`;
    return "\uFEFF" + [headers, ...resource.rows.map((row) => [...metadata.map(([, value]) => value), ...row])].map((row) => row.map(quote).join(delimiter)).join("\r\n") + "\r\n";
  }

  function exportSlug(value) {
    return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  }

  function exportFilename(resource) {
    return `peti_${exportSlug(resource.metadata.vista)}_${exportSlug(resource.title).slice(0, 90)}_M${String(resource.metadata.mes_corte).padStart(2, "0")}_${exportSlug(resource.metadata.celula_consulta)}${resource.metadata.origen_datos === "Base fija" ? "_base" : ""}.csv`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function announceExport(message) {
    const toast = document.getElementById("export-toast");
    clearTimeout(exportToastTimer);
    toast.textContent = message;
    toast.hidden = false;
    exportToastTimer = window.setTimeout(() => { toast.hidden = true; }, 5000);
  }

  function downloadResource(resource, delimiter = ";") {
    if (!resource) return;
    downloadBlob(new Blob([serializeExport(resource, delimiter)], { type: "text/csv;charset=utf-8;" }), exportFilename(resource));
    announceExport(`${resource.title}: ${resource.rows.length} filas exportadas a CSV.`);
  }

  // Archivo ZIP sin compresión: los CSV se empaquetan localmente, sin dependencias.
  function zipExports(files) {
    const encoder = new TextEncoder();
    const local = [];
    const central = [];
    let offset = 0;
    const crcTable = Array.from({ length: 256 }, (_, value) => {
      for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
      return value >>> 0;
    });
    files.forEach(({ name, text }) => {
      const filename = encoder.encode(name);
      const data = encoder.encode(text);
      let crc = 0xffffffff;
      for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
      crc = (crc ^ 0xffffffff) >>> 0;
      const header = new Uint8Array(30 + filename.length);
      const view = new DataView(header.buffer);
      view.setUint32(0, 0x04034b50, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 0x0800, true);
      view.setUint16(12, 0x0021, true);
      view.setUint32(14, crc, true);
      view.setUint32(18, data.length, true);
      view.setUint32(22, data.length, true);
      view.setUint16(26, filename.length, true);
      header.set(filename, 30);
      const record = new Uint8Array(46 + filename.length);
      const directory = new DataView(record.buffer);
      directory.setUint32(0, 0x02014b50, true);
      directory.setUint16(4, 20, true);
      directory.setUint16(6, 20, true);
      directory.setUint16(8, 0x0800, true);
      directory.setUint16(14, 0x0021, true);
      directory.setUint32(16, crc, true);
      directory.setUint32(20, data.length, true);
      directory.setUint32(24, data.length, true);
      directory.setUint16(28, filename.length, true);
      directory.setUint32(42, offset, true);
      record.set(filename, 46);
      local.push(header, data);
      central.push(record);
      offset += header.length + data.length;
    });
    const end = new Uint8Array(22);
    const view = new DataView(end.buffer);
    view.setUint32(0, 0x06054b50, true);
    view.setUint16(8, files.length, true);
    view.setUint16(10, files.length, true);
    view.setUint32(12, central.reduce((sum, part) => sum + part.length, 0), true);
    view.setUint32(16, offset, true);
    return new Blob([...local, ...central, end], { type: "application/zip" });
  }

  function refreshExportSelection() {
    const selected = [...document.querySelectorAll("#export-list input:checked")].map((input) => exportSelection[Number(input.value)]);
    const all = document.getElementById("export-select-all");
    all.checked = selected.length === exportSelection.length;
    all.indeterminate = selected.length > 0 && !all.checked;
    document.getElementById("export-selection-count").textContent = `${selected.length} de ${exportSelection.length} archivos`;
    const button = document.getElementById("btn-download-export");
    button.disabled = selected.length === 0;
    button.textContent = selected.length > 1 ? `Descargar ${selected.length} CSV en ZIP` : "Descargar CSV";
    const first = selected[0];
    const table = document.getElementById("export-preview-table");
    table.innerHTML = first ? `<thead><tr>${first.columns.map((column) => `<th>${esc(column)}</th>`).join("")}</tr></thead><tbody>${first.rows.slice(0, 5).map((row) => `<tr>${row.map((value) => `<td${typeof value === "number" ? ' class="num"' : ""}>${esc(exportCell(value))}</td>`).join("")}</tr>`).join("")}</tbody>` : "";
    document.getElementById("export-preview-caption").textContent = first ? `${first.title} · ${first.rows.length ? "Primeras " + Math.min(5, first.rows.length) + " filas" : "Sin registros para la selección actual"}` : "Selecciona al menos un conjunto.";
    document.getElementById("export-feedback").textContent = selected.length > 1 ? "Un CSV por conjunto, reunidos en un solo ZIP." : first ? `${first.rows.length} filas · Se incluyen alcance, corte y filtros aplicables.` : "Selecciona los conjuntos que necesitas.";
    return selected;
  }

  function openExportCenter() {
    exportSelection = exportCatalog();
    document.getElementById("export-title").textContent = VIEW_META[state.tab].title;
    document.getElementById("export-context").textContent = `Corte M${state.mes} · ${fechaByMes.get(state.mes)?.etiqueta || ""} · Consulta: ${state.celula === "TODAS" ? "12 células" : state.celula}`;
    document.getElementById("export-list").innerHTML = exportSelection.map((resource, index) => `<label class="export-item"><input type="checkbox" value="${index}" checked><span class="export-item-text"><strong>${esc(resource.title)}</strong><small>${esc(resource.metadata.alcance)}<br>${esc(resource.metadata.filtros_aplicados)}</small></span><span class="export-item-count">${resource.rows.length} filas</span></label>`).join("");
    refreshExportSelection();
    document.getElementById("export-dialog").showModal();
  }

  function installExportActions() {
    document.querySelectorAll(".tab-panel .card").forEach((card) => {
      const element = card.querySelector("canvas, table, .alerts-list, .outlook-content");
      const header = card.querySelector(".card-header");
      if (!element || !header) return;
      let actions = header.querySelector(".card-actions");
      if (!actions) {
        actions = document.createElement("div");
        actions.className = "card-actions";
        [...header.children].filter((child) => child.tagName === "BUTTON").forEach((button) => actions.appendChild(button));
        header.appendChild(actions);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn-outline btn-sm export-card-button";
      button.dataset.export = element.id;
      button.textContent = element.id === "tbl-decisiones" ? "↓ CSV filtrado" : "↓ CSV";
      button.setAttribute("aria-label", `Exportar CSV: ${header.querySelector("h3").textContent}`);
      button.addEventListener("click", () => downloadResource(snapshotExport(element.id)));
      actions.appendChild(button);
    });
    document.querySelectorAll(".kpi-strip, .sim-metrics").forEach((strip) => {
      const action = document.createElement("div");
      action.className = "export-strip-action";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn-outline btn-sm";
      button.dataset.export = strip.id;
      button.textContent = strip.id === "sim-metrics" ? "↓ CSV de resultados" : "↓ CSV de indicadores destacados";
      button.addEventListener("click", () => downloadResource(snapshotExport(strip.id)));
      action.appendChild(button);
      strip.after(action);
    });
    document.getElementById("btn-export-center").addEventListener("click", openExportCenter);
    document.getElementById("export-list").addEventListener("change", refreshExportSelection);
    document.getElementById("export-select-all").addEventListener("change", (event) => {
      document.querySelectorAll("#export-list input").forEach((input) => { input.checked = event.target.checked; });
      refreshExportSelection();
    });
    document.getElementById("btn-download-export").addEventListener("click", () => {
      const selected = refreshExportSelection();
      if (!selected.length) return;
      const delimiter = document.getElementById("export-delimiter").value;
      if (selected.length === 1) downloadResource(selected[0], delimiter);
      else {
        downloadBlob(zipExports(selected.map((resource) => ({ name: exportFilename(resource), text: serializeExport(resource, delimiter) }))), `peti_${exportSlug(VIEW_META[state.tab].title)}_M${String(state.mes).padStart(2, "0")}_${exportSlug(selected[0].metadata.celula_consulta)}.zip`);
        document.getElementById("export-feedback").textContent = `${selected.length} archivos CSV preparados en ZIP.`;
      }
    });
    document.getElementById("btn-export-detail").addEventListener("click", () => {
      const body = document.getElementById("dialog-body");
      const rows = [...body.querySelectorAll(".kv-item")].map((item) => ["Ficha", exportText(item.querySelector("span")), "", exportText(item.querySelector("strong")), "", ""]);
      body.querySelectorAll(":scope > p:not(.dialog-scope)").forEach((paragraph) => rows.push(["Nota", "Detalle", "", exportText(paragraph), "", ""]));
      dialogCharts.forEach((chart) => exportChartRows(chart).forEach(([category, series, value, unit, status]) => rows.push(["Serie", category, series, value, unit, status])));
      const title = document.getElementById("dialog-title").textContent;
      const resource = exportResource(`ficha-${document.getElementById("dialog-kicker").textContent}`, title, ["seccion", "concepto", "serie", "valor", "unidad", "disponibilidad"], rows, exportText(body.querySelector(".dialog-scope")), "Ficha de detalle");
      resource.metadata.filtros_aplicados = "Ficha seleccionada · Series y datos propios de la ficha";
      downloadResource(resource);
    });
    const dialog = document.getElementById("export-dialog");
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let outsideDown = false;
      const outside = (event) => { const box = dialog.getBoundingClientRect(); return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom; };
      dialog.addEventListener("pointerdown", (event) => { outsideDown = outside(event); });
      dialog.addEventListener("pointerup", (event) => { if (outsideDown && outside(event)) dialog.close(); });
    }
  }

  // Exact DAX calculation engine (mirrors medidas.dax)
  function computeKpiAt(ind, corteMes, celulaFilter) {
    const isOp = ind.nivel === "Operación";
    const rows = D.fact_medicion.filter((m) => {
      if (m.id_indicador !== ind.id_indicador) return false;
      if (m.mes > corteMes) return false;
      if (m.estado_reporte !== "Reportado") return false;
      if (m.denominador === null || m.denominador === undefined || m.denominador === 0) return false;
      if (!isOp && celulaFilter !== "TODAS" && m.id_celula !== celulaFilter) return false;
      return true;
    });

    const meta = corteMes <= 12 ? ind.meta_mes12 : ind.meta_mes24;
    if (!rows.length) {
      return { ind, valor: null, meta, cumplimiento: null, estado: "No evaluado", mesUltimo: null, isOp };
    }

    const mesUltimo = Math.max(...rows.map((r) => r.mes));
    const atM = rows.filter((r) => r.mes === mesUltimo);
    const num = atM.reduce((s, r) => s + Number(r.numerador || 0), 0);
    const den = atM.reduce((s, r) => s + Number(r.denominador || 0), 0);
    const valor = den !== 0 ? (num / den) * Number(ind.escala || 1) : null;

    let cumplimiento = null;
    if (valor !== null && meta !== null && meta !== undefined) {
      if (ind.sentido === "menor") {
        if (valor <= meta) cumplimiento = 100;
        else cumplimiento = meta === 0 ? 0 : Math.round((100 * meta / valor) * 10) / 10;
      } else {
        if (meta === 0) cumplimiento = valor >= 0 ? 100 : 0;
        else cumplimiento = Math.round(Math.max(0, Math.min(100, (100 * valor) / meta)) * 10) / 10;
      }
    }

    let estado = "No evaluado";
    if (cumplimiento !== null) {
      if (cumplimiento >= 95) estado = "Bueno";
      else if (cumplimiento > 70) estado = "Intermedio";
      else estado = "Bajo";
    }
    return { ind, valor, meta, cumplimiento, estado, mesUltimo, isOp };
  }

  function computeKpiSeries(ind, maxMes, celulaFilter) {
    const isOp = ind.nivel === "Operación";
    const labels = [];
    const values = [];
    const metas = [];
    for (let m = 1; m <= maxMes; m++) {
      const f = fechaByMes.get(m);
      labels.push(f ? f.etiqueta : `M${m}`);
      metas.push(m <= 12 ? ind.meta_mes12 : ind.meta_mes24);
      const atM = D.fact_medicion.filter((r) => {
        if (r.id_indicador !== ind.id_indicador || r.mes !== m) return false;
        if (r.estado_reporte !== "Reportado" || !r.denominador) return false;
        if (!isOp && celulaFilter !== "TODAS" && r.id_celula !== celulaFilter) return false;
        return true;
      });
      if (!atM.length) values.push(null);
      else {
        const num = atM.reduce((s, r) => s + Number(r.numerador || 0), 0);
        const den = atM.reduce((s, r) => s + Number(r.denominador || 0), 0);
        values.push(den ? Math.round(((num / den) * Number(ind.escala || 1)) * 10) / 10 : null);
      }
    }
    return { labels, values, metas };
  }

  // Capa predictiva independiente: el motor de indicadores conserva sus reglas.
  const FORECAST_METHODS = { auto: "Automático", linear: "Tendencia lineal", naive: "Último valor" };

  function boundForecast(value, indicator, lastValue) {
    if (indicator.unidad === "%" && indicator.id_indicador !== "KPI-02") value = Math.max(0, Math.min(100, value));
    if (["h", "número"].includes(indicator.unidad)) value = Math.max(0, value);
    if (indicator.id_indicador === "KPI-01") value = Math.max(lastValue, value);
    return value;
  }

  function predictFromHistory(history, targetMonth, method, indicator) {
    const points = history.slice(-6);
    const last = points[points.length - 1];
    let value = last.value;
    if (method === "linear") {
      const meanX = points.reduce((sum, point) => sum + point.month, 0) / points.length;
      const meanY = points.reduce((sum, point) => sum + point.value, 0) / points.length;
      const sxx = points.reduce((sum, point) => sum + (point.month - meanX) ** 2, 0);
      const sxy = points.reduce((sum, point) => sum + (point.month - meanX) * (point.value - meanY), 0);
      value = meanY + (sxx ? sxy / sxx : 0) * (targetMonth - meanX);
    }
    return boundForecast(value, indicator, last.value);
  }

  function forecastBacktest(points, horizon, indicator) {
    return points.slice(-4).map((actual, index) => {
      const origin = actual.month - horizon;
      const history = points.filter((point) => point.month <= origin).slice(-6);
      return {
        month: actual.month, origin, trainMonths: history.map((point) => point.month),
        actual: actual.value,
        naive: predictFromHistory(history, actual.month, "naive", indicator),
        linear: predictFromHistory(history, actual.month, "linear", indicator),
        role: index === 3 ? "Prueba reservada" : "Selección de método",
      };
    });
  }

  function computeForecast(indicator, cut, cell, horizon = 3, requestedMethod = "auto") {
    horizon = Math.max(1, Math.min(3, Number(horizon) || 3));
    if (!Object.hasOwn(FORECAST_METHODS, requestedMethod)) requestedMethod = "auto";
    const observed = [];
    for (let month = 1; month <= cut; month++) {
      const result = computeKpiAt(indicator, month, cell);
      // No se arrastra el último reporte para simular observaciones mensuales.
      if (result.mesUltimo === month && Number.isFinite(result.valor)) observed.push({ month, value: result.valor });
    }
    const history = [];
    for (let index = observed.length - 1; index >= 0; index--) {
      if (history.length && observed[index].month !== history[0].month - 1) break;
      history.unshift(observed[index]);
    }
    const last = observed[observed.length - 1] || null;
    const referenceMonth = cut + horizon <= 12 ? 12 : 24;
    const result = {
      indicator, cut, cell, horizon, requestedMethod, observed, history, last,
      eligible: false, reason: "", method: null, scores: null, validation: [], future: [],
      holdoutError: null, referenceMonth,
      reference: referenceMonth === 12 ? indicator.meta_mes12 : indicator.meta_mes24,
      scope: indicator.nivel === "Operación" ? "Operación" : cell === "TODAS" ? "12 células" : cell,
    };
    if (indicator.unidad === "sí/no") result.reason = "Indicador binario: no se extrapola.";
    else if (!last) result.reason = "Sin reportes disponibles al corte.";
    else if (observed.length > 1 && history.length === 1) result.reason = `Serie sin continuidad mensual (${observed.length} reportes disponibles).`;
    else if (last.month !== cut) result.reason = `Falta reporte al corte; el último es M${last.month}.`;
    else if (history.length < horizon + 6) result.reason = `Requiere ${horizon + 6} reportes mensuales consecutivos; hay ${history.length}.`;
    if (result.reason) return result;

    const validation = forecastBacktest(history, horizon, indicator);
    const selection = validation.slice(0, 3);
    const scores = Object.fromEntries(["naive", "linear"].map((method) => [method, selection.reduce((sum, row) => sum + Math.abs(row.actual - row[method]), 0) / selection.length]));
    // Empates favorecen al método de referencia, sin añadir complejidad.
    const method = requestedMethod === "auto" ? scores.linear < scores.naive - 1e-9 ? "linear" : "naive" : requestedMethod;
    result.eligible = true;
    result.method = method;
    result.scores = scores;
    result.validation = validation;
    result.holdoutError = Math.abs(validation[3].actual - validation[3][method]);
    result.future = Array.from({ length: horizon }, (_, index) => {
      const step = index + 1;
      const month = cut + step;
      const value = predictFromHistory(history, month, method, indicator);
      const stepValidation = step === horizon ? validation : forecastBacktest(history, step, indicator);
      const maxError = Math.max(...stepValidation.map((row) => Math.abs(row.actual - row[method])));
      return {
        month, value, maxError,
        lower: boundForecast(value - maxError, indicator, last.value),
        upper: boundForecast(value + maxError, indicator, last.value),
      };
    });
    return result;
  }

  function forecastMonth(month) {
    return `M${month} · ${fechaByMes.get(month)?.etiqueta || ""}`;
  }

  function formatForecastError(value, indicator) {
    if (value == null) return "—";
    return `${fmtNum(value, 2)}${indicator.unidad === "%" ? " p.p." : indicator.unidad === "h" ? " h" : ""}`;
  }

  const STRATEGIC_OUTLOOK_DOMAINS = {
    "panel-resumen": null, "panel-ti": "TI", "panel-datos": "Datos", "panel-ia": "IA", "panel-decisiones": null,
  };

  function strategicOutlookScope(panel) {
    const cell = state.celula === "TODAS" ? "12 células" : state.celula;
    const results = outlookSnapshots.get(panel) || [];
    const operation = results.some((result) => result.indicator.nivel === "Operación");
    const byCell = results.some((result) => result.indicator.nivel !== "Operación");
    const scope = operation && byCell ? `Operación + ${cell}` : byCell ? cell : "Operación";
    return `${scope} · Corte M${state.mes} · Proyecciones a ${state.outlookHorizons[panel]} mes(es)`;
  }

  function strategicOutlookIndicators(panel) {
    if (panel === "panel-resumen") return getFilteredKpiResults().filter((result) => state.estadoKpi === "Todos" || result.estado === state.estadoKpi).map((result) => result.ind);
    const domain = STRATEGIC_OUTLOOK_DOMAINS[panel];
    return D.dim_indicador.filter((indicator) => !domain || indicator.dominio === domain);
  }

  function openForecastFromOutlook(indicator, horizon) {
    state.forecastIndicator = indicator;
    state.forecastHorizon = horizon;
    state.forecastMethod = "auto";
    document.getElementById("filter-forecast-indicator").value = indicator;
    document.getElementById("filter-forecast-horizon").value = String(horizon);
    document.getElementById("filter-forecast-method").value = "auto";
    switchTab("panel-pronosticos");
    const main = document.getElementById("main-content");
    main.tabIndex = -1;
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderStrategicOutlook(panel) {
    const card = document.querySelector(`[data-strategic-panel="${panel}"]`);
    if (!card) return;
    const horizon = state.outlookHorizons[panel];
    const results = strategicOutlookIndicators(panel).map((indicator) => computeForecast(indicator, state.mes, state.celula, horizon, "auto"));
    outlookSnapshots.set(panel, results);
    const available = results.filter((result) => result.eligible);
    const missing = results.filter((result) => !result.eligible);
    const targetMonth = state.mes + horizon;
    card.querySelector(".outlook-caption").textContent = `Pronóstico al ${forecastMonth(targetMonth)} · Método automático · ${available.length} de ${results.length} indicadores con serie suficiente`;
    card.querySelector(".outlook-content").innerHTML = `
      ${available.length ? `<div class="outlook-grid">${available.map((result) => {
        const forecast = result.future[result.future.length - 1];
        const change = forecast.value - result.last.value;
        return `<button type="button" class="outlook-item" data-outlook-indicator="${esc(result.indicator.id_indicador)}" aria-label="${esc(result.indicator.nombre)}; reportado ${esc(fmtValueWithUnit(result.last.value, result.indicator.unidad))}; pronóstico ${esc(fmtValueWithUnit(forecast.value, result.indicator.unidad))} en M${targetMonth}; abrir tendencia y método">
          <span class="outlook-name"><b>${esc(result.indicator.id_indicador)}</b> · ${esc(result.indicator.nombre)}</span>
          <small>${esc(result.scope)} · Rep. M${result.last.month}</small>
          <span class="outlook-current">Reportado: ${esc(fmtValueWithUnit(result.last.value, result.indicator.unidad))}</span>
          <span class="outlook-projected">${esc(fmtValueWithUnit(forecast.value, result.indicator.unidad))}</span>
          <span class="outlook-period">Pronóstico M${targetMonth}</span>
          <small>${Math.abs(change) < 1e-9 ? "Sin cambio estimado" : `${change > 0 ? "+" : ""}${fmtNum(change, 1)}${result.indicator.unidad === "%" ? " p.p." : result.indicator.unidad === "h" ? " h" : ""} frente al reporte`}</small>
          <small>Rango de referencia: ${esc(fmtValueWithUnit(forecast.lower, result.indicator.unidad))} a ${esc(fmtValueWithUnit(forecast.upper, result.indicator.unidad))}</small>
          <small>Error reservado: ${esc(formatForecastError(result.holdoutError, result.indicator))}</small>
          <small class="outlook-link">Ver tendencia y método →</small>
        </button>`;
      }).join("")}</div>` : `<p class="outlook-empty">No hay pronósticos disponibles a ${horizon} mes(es) para esta selección. ${results.length ? "Consulta los motivos por indicador o cambia el horizonte de perspectiva en la barra lateral." : "Revisa los filtros de la vista."}</p>`}
      ${missing.length ? `<details class="outlook-unavailable"><summary>${missing.length} indicador(es) sin pronóstico · Ver motivos</summary><ul class="outlook-missing-list">${missing.map((result) => `<li><b>${esc(result.indicator.id_indicador)} · ${esc(result.scope)}</b><br>${esc(result.reason)}</li>`).join("")}</ul></details>` : ""}
      <p class="outlook-note">Series académicas; datos operativos sintéticos. Los rangos no tienen cobertura estadística garantizada.${panel === "panel-decisiones" ? " Esta perspectiva es independiente de las palancas del simulador." : ""}</p>`;
    card.querySelectorAll("[data-outlook-indicator]").forEach((button) => button.addEventListener("click", () => openForecastFromOutlook(button.dataset.outlookIndicator, horizon)));
    const first = available[0] || results[0];
    const openButton = card.querySelector(".outlook-open");
    openButton.disabled = !first;
    openButton.onclick = () => { if (first) openForecastFromOutlook(first.indicator.id_indicador, horizon); };
  }

  function snapshotStrategicOutlookExport(id, scope) {
    const panel = `panel-${id.slice("outlook-".length)}`;
    const results = outlookSnapshots.get(panel) || [];
    const columns = ["id_indicador", "indicador", "alcance_indicador", "mes_ultimo_reporte", "valor_reportado", "mes_pronosticado", "valor_pronosticado", "cambio_vs_reporte", "rango_inferior_ref", "rango_superior_ref", "unidad", "unidad_cambio", "metodo_elegido", "error_prueba_reservada", "unidad_error", "disponibilidad"];
    const rows = results.map((result) => {
      const forecast = result.future[result.future.length - 1];
      return [result.indicator.id_indicador, result.indicator.nombre, result.scope, result.last?.month ?? null, result.last?.value ?? null, result.cut + result.horizon, forecast?.value ?? null, forecast ? forecast.value - result.last.value : null, forecast?.lower ?? null, forecast?.upper ?? null, result.indicator.unidad, result.indicator.unidad === "%" ? "p.p." : result.indicator.unidad, result.method ? FORECAST_METHODS[result.method] : "Sin ajuste", result.holdoutError, result.indicator.unidad === "%" ? "p.p." : result.indicator.unidad, result.eligible ? "Pronóstico académico" : result.reason];
    });
    const resource = exportResource(id, `Qué podría pasar · ${VIEW_META[panel].title}`, columns, rows, scope, "Perspectiva estadística académica");
    Object.assign(resource.metadata, {
      horizonte_meses: state.outlookHorizons[panel],
      naturaleza_datos: "Ejercicio académico; series operativas sintéticas (semilla 38500)",
      rango_de_referencia: "Mayor error absoluto retrospectivo; sin cobertura estadística garantizada",
    });
    return resource;
  }

  function renderPronosticos() {
    const results = D.dim_indicador.map((indicator) => computeForecast(indicator, state.mes, state.celula, state.forecastHorizon, state.forecastMethod));
    const selected = results.find((result) => result.indicator.id_indicador === state.forecastIndicator);
    forecastSnapshot = { results, selected };
    const indicator = selected.indicator;
    const terminal = selected.future[selected.future.length - 1];
    const targetLabel = forecastMonth(state.mes + state.forecastHorizon);
    document.getElementById("forecast-stats").innerHTML = `
      <div class="forecast-stat"><span>Último valor reportado · ${esc(indicator.id_indicador)}</span><strong>${esc(fmtValueWithUnit(selected.last?.value, indicator.unidad))}</strong><small>${esc(selected.scope)} · ${selected.last ? `Rep. M${selected.last.month}` : "Sin reporte"}</small></div>
      <div class="forecast-stat projected"><span>Pronóstico · ${esc(targetLabel)}</span><strong>${esc(fmtValueWithUnit(terminal?.value, indicator.unidad))}</strong><small>${esc(selected.scope)} · ${selected.eligible ? "Estimación académica" : "Sin pronóstico disponible"}</small></div>
      <div class="forecast-stat"><span>Error del corte reservado</span><strong>${esc(formatForecastError(selected.holdoutError, indicator))}</strong><small>${esc(selected.scope)} · ${selected.eligible ? `Prueba retrospectiva a ${state.forecastHorizon} mes(es), corte M${state.mes}` : "No evaluable con esta serie"}</small></div>
      <div class="forecast-stat"><span>Método del pronóstico</span><strong>${selected.eligible ? esc(FORECAST_METHODS[selected.method]) : "Sin ajuste"}</strong><small>${esc(selected.scope)} · ${selected.eligible ? `Ajuste con ${Math.min(6, selected.history.length)} reportes; selección en 3 cortes y una prueba reservada` : esc(selected.reason)}</small></div>`;
    document.getElementById("forecast-chart-title").textContent = `${indicator.id_indicador} · ${indicator.nombre}`;
    document.getElementById("forecast-explanation").textContent = selected.eligible
      ? `${state.forecastMethod === "auto" ? "Método elegido por menor MAE en los 3 cortes de selección." : "Método fijado por el usuario."} Referencia del catálogo: ${fmtValueWithUnit(selected.reference, indicator.unidad)} en M${selected.referenceMonth}; no es una meta mensual para ${targetLabel}. El rango sombreado es una referencia de error, sin probabilidad de cobertura. Un error cero en esta muestra no implica certeza.`
      : `${selected.reason} Se muestra el histórico disponible. No se rellenan meses ni se genera una proyección sin evidencia suficiente.`;

    const months = Array.from({ length: state.mes + (selected.eligible ? state.forecastHorizon : 0) }, (_, index) => index + 1);
    const observedMap = new Map(selected.observed.map((point) => [point.month, point.value]));
    const futureMap = new Map(selected.future.map((point) => [point.month, point]));
    const tickMonths = new Set(window.innerWidth < 600
      ? [1, Math.ceil(state.mes / 2), state.mes, months.length]
      : [1, ...months.filter((month) => month % 3 === 0), state.mes, months.length]);
    const anchorOr = (month, key) => month === state.mes && selected.eligible ? selected.last.value : futureMap.get(month)?.[key] ?? null;
    destroyChart("chart-forecast");
    const canvas = document.getElementById("chart-forecast");
    canvas.dataset.indicator = indicator.id_indicador;
    charts["chart-forecast"] = new Chart(canvas, {
      type: "line",
      data: {
        labels: months.map(forecastMonth),
        datasets: [
          { label: "Reportado", data: months.map((month) => observedMap.get(month) ?? null), borderColor: COLORS.neutral, pointRadius: 3, borderWidth: 2, spanGaps: false },
          { label: "Pronóstico académico", data: months.map((month) => anchorOr(month, "value")), borderColor: COLORS.brand, borderDash: [6, 4], pointRadius: 4, borderWidth: 2 },
          { label: "Límite inferior de referencia", data: months.map((month) => anchorOr(month, "lower")), borderWidth: 0, pointRadius: 0, backgroundColor: "transparent" },
          { label: "Rango de referencia", data: months.map((month) => anchorOr(month, "upper")), borderWidth: 0, pointRadius: 0, backgroundColor: "rgba(139, 201, 189, 0.12)", fill: "-1" },
          { label: `Referencia M${selected.referenceMonth} (sin meta mensual)`, data: months.map((month) => selected.eligible && month >= state.mes ? selected.reference : null), borderColor: COLORS.warn, borderDash: [2, 4], pointRadius: 0, borderWidth: 1 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 12, filter: (item, data) => item.datasetIndex !== 2 && data.datasets[item.datasetIndex].data.some((value) => value !== null) } },
          tooltip: { callbacks: { label: (context) => `${context.dataset.label}: ${fmtValueWithUnit(context.parsed.y, indicator.unidad)}` } },
        },
        scales: { x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 0, callback(value) { const month = Number(value) + 1; return tickMonths.has(month) ? `M${month}` : null; } } }, y: { display: selected.observed.length > 0 && indicator.unidad !== "sí/no", ticks: { callback: (value) => fmtValueWithUnit(value, indicator.unidad) } } },
      },
    });

    document.getElementById("forecast-count").textContent = `${results.filter((result) => result.eligible).length} de ${results.length} con pronóstico`;
    document.getElementById("forecast-target-heading").textContent = `Pronóstico M${state.mes + state.forecastHorizon}`;
    const table = document.querySelector("#tbl-forecasts tbody");
    table.innerHTML = results.map((result) => {
      const lastForecast = result.future[result.future.length - 1];
      return `<tr class="clickable" tabindex="0" data-forecast="${esc(result.indicator.id_indicador)}" data-selected="${result === selected}" aria-label="Ver pronóstico: ${esc(result.indicator.id_indicador)} · ${esc(result.indicator.nombre)}">
        <td><span class="code-cell">${esc(result.indicator.id_indicador)}</span><br>${esc(result.indicator.nombre)}</td>
        <td>${esc(result.scope)}<small>${result.last ? `Rep. M${result.last.month}` : "Sin reporte"}</small></td>
        <td class="num">${result.observed.length}<small>${result.history.length} consecutivos</small></td>
        <td class="num">${esc(fmtValueWithUnit(result.last?.value, result.indicator.unidad))}</td>
        <td class="num">${esc(fmtValueWithUnit(lastForecast?.value, result.indicator.unidad))}</td>
        <td>${lastForecast ? `${esc(fmtValueWithUnit(lastForecast.lower, result.indicator.unidad))} a ${esc(fmtValueWithUnit(lastForecast.upper, result.indicator.unidad))}` : "—"}</td>
        <td>${result.eligible ? `<span class="badge badge-brand">${esc(FORECAST_METHODS[result.method])}</span>` : `<span class="badge badge-neutral">Sin pronóstico</span><small>${esc(result.reason)}</small>`}</td>
        <td class="num">${esc(formatForecastError(result.holdoutError, result.indicator))}</td>
        <td>${esc(fmtValueWithUnit(result.reference, result.indicator.unidad))}<small>Referencia M${result.referenceMonth}</small></td>
      </tr>`;
    }).join("");
    table.querySelectorAll("tr").forEach((row) => row.addEventListener("click", () => {
      state.forecastIndicator = row.dataset.forecast;
      document.getElementById("filter-forecast-indicator").value = state.forecastIndicator;
      renderPronosticos();
      refreshCardScopes();
      renderActiveChips();
      document.querySelector(`#tbl-forecasts [data-forecast="${CSS.escape(state.forecastIndicator)}"]`).focus({ preventScroll: true });
    }));

    document.getElementById("forecast-validation-summary").textContent = selected.eligible
      ? `MAE de selección: último valor ${formatForecastError(selected.scores.naive, indicator)}; tendencia lineal ${formatForecastError(selected.scores.linear, indicator)}. Error de la prueba reservada: elegido ${formatForecastError(selected.holdoutError, indicator)}; último valor ${formatForecastError(Math.abs(selected.validation[3].actual - selected.validation[3].naive), indicator)}. El MAE de selección no es una evaluación independiente del método elegido.`
      : selected.reason;
    document.querySelector("#tbl-forecast-validation tbody").innerHTML = selected.validation.map((row) => `<tr>
      <td class="code-cell">${esc(forecastMonth(row.month))}</td><td>${esc(forecastMonth(row.origin))}<br><span class="badge-muted">${row.trainMonths.length} reportes</span></td>
      <td class="num">${esc(fmtValueWithUnit(row.actual, indicator.unidad))}</td><td class="num">${esc(fmtValueWithUnit(row.naive, indicator.unidad))}</td><td class="num">${esc(fmtValueWithUnit(row.linear, indicator.unidad))}</td>
      <td class="num">${esc(formatForecastError(Math.abs(row.actual - row[selected.method]), indicator))}</td><td><span class="badge ${row.role === "Prueba reservada" ? "badge-brand" : "badge-neutral"}">${row.role}</span></td>
    </tr>`).join("");
  }

  function snapshotForecastExport(id, title, scope) {
    if (!forecastSnapshot) return null;
    const { results, selected } = forecastSnapshot;
    let columns;
    let rows;
    if (id === "tbl-forecasts") {
      columns = ["id_indicador", "indicador", "alcance_indicador", "reportes_disponibles", "reportes_consecutivos", "mes_ultimo_reporte", "ultimo_valor", "mes_pronosticado", "valor_pronosticado", "rango_inferior_ref", "rango_superior_ref", "unidad", "metodo", "mae_seleccion_ultimo_valor", "mae_seleccion_lineal", "error_prueba_reservada", "unidad_error", "referencia_catalogo", "mes_referencia", "disponibilidad"];
      rows = results.map((result) => {
        const future = result.future[result.future.length - 1];
        return [result.indicator.id_indicador, result.indicator.nombre, result.scope, result.observed.length, result.history.length, result.last?.month ?? null, result.last?.value ?? null, result.cut + result.horizon, future?.value ?? null, future?.lower ?? null, future?.upper ?? null, result.indicator.unidad, result.method ? FORECAST_METHODS[result.method] : "Sin ajuste", result.scores?.naive ?? null, result.scores?.linear ?? null, result.holdoutError, result.indicator.unidad === "%" ? "p.p." : result.indicator.unidad, result.reference, result.referenceMonth, result.eligible ? "Pronóstico académico" : result.reason];
      });
    } else if (id === "tbl-forecast-validation") {
      columns = ["id_indicador", "mes_pronosticado", "entrenamiento_hasta", "meses_utilizados", "reportado", "pronostico_ultimo_valor", "pronostico_lineal", "metodo_elegido", "error_absoluto_elegido", "unidad", "uso_del_corte"];
      rows = selected.validation.map((row) => [selected.indicator.id_indicador, row.month, row.origin, row.trainMonths.join(", "), row.actual, row.naive, row.linear, FORECAST_METHODS[selected.method], Math.abs(row.actual - row[selected.method]), selected.indicator.unidad, row.role]);
    } else {
      columns = ["id_indicador", "mes", "periodo", "tipo_dato", "valor_reportado", "valor_pronosticado", "rango_inferior_ref", "rango_superior_ref", "unidad", "metodo"];
      const observed = new Map(selected.observed.map((point) => [point.month, point.value]));
      const future = new Map(selected.future.map((point) => [point.month, point]));
      rows = Array.from({ length: selected.cut + (selected.eligible ? selected.horizon : 0) }, (_, index) => {
        const month = index + 1;
        const value = future.get(month);
        return [selected.indicator.id_indicador, month, fechaByMes.get(month)?.etiqueta || "", value ? "Pronóstico académico" : observed.has(month) ? "Reportado en serie académica" : "Sin reporte", observed.get(month) ?? null, value?.value ?? null, value?.lower ?? null, value?.upper ?? null, selected.indicator.unidad, selected.method ? FORECAST_METHODS[selected.method] : "Sin ajuste"];
      });
    }
    const resource = exportResource(id, title, columns, rows, scope, id === "tbl-forecast-validation" ? "Evaluación retrospectiva académica" : "Histórico y pronóstico académico");
    Object.assign(resource.metadata, {
      naturaleza_datos: "Ejercicio académico; series operativas sintéticas (semilla 38500)",
      horizonte_meses: state.forecastHorizon,
      ventana_maxima_reportes: 6,
      cortes_seleccion_metodo: 3,
      cortes_prueba_reservada: 1,
      rango_de_referencia: "Más/menos el mayor error absoluto retrospectivo; sin cobertura estadística garantizada",
    });
    if (id !== "tbl-forecasts") resource.metadata.disponibilidad_pronostico = selected.eligible ? "Pronóstico académico" : selected.reason;
    return resource;
  }

  function getFilteredKpiResults() {
    return D.dim_indicador
      .filter((ind) => state.dominio === "Todos" || ind.dominio === state.dominio)
      .filter((ind) => state.isoTask === null || ind.id_tarea === state.isoTask)
      .map((ind) => computeKpiAt(ind, state.mes, state.celula));
  }

  function syncMesControls(newMes) {
    state.mes = Math.max(1, Math.min(12, Number(newMes)));
    document.getElementById("filter-mes").value = String(state.mes);
    document.getElementById("filter-mes-range").value = String(state.mes);
    renderAll();
  }

  function syncPressed(selector, dataKey, activeVal) {
    document.querySelectorAll(selector).forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset[dataKey] === activeVal));
    });
  }

  function initControls() {
    const selMes = document.getElementById("filter-mes");
    const rangeMes = document.getElementById("filter-mes-range");
    for (let m = 1; m <= 12; m++) {
      const f = fechaByMes.get(m);
      const opt = document.createElement("option");
      opt.value = String(m);
      opt.textContent = `Mes ${m} · ${f ? f.etiqueta : ""}`;
      if (m === state.mes) opt.selected = true;
      selMes.appendChild(opt);
    }

    selMes.addEventListener("change", () => syncMesControls(selMes.value));
    rangeMes.addEventListener("input", () => syncMesControls(rangeMes.value));
    document.getElementById("btn-mes-prev").addEventListener("click", () => { if (state.mes > 1) syncMesControls(state.mes - 1); });
    document.getElementById("btn-mes-next").addEventListener("click", () => { if (state.mes < 12) syncMesControls(state.mes + 1); });

    const selCel = document.getElementById("filter-celula");
    const optAll = document.createElement("option");
    optAll.value = "TODAS";
    optAll.textContent = "Todas las células (12)";
    selCel.appendChild(optAll);
    for (const c of D.dim_celula) {
      if (c.id_celula === "OPE") continue;
      const opt = document.createElement("option");
      opt.value = c.id_celula;
      opt.textContent = `${c.id_celula} · ${c.linea}`;
      selCel.appendChild(opt);
    }
    selCel.addEventListener("change", () => {
      state.celula = selCel.value;
      renderAll();
    });

    document.querySelectorAll("#filter-dominio button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dominio = btn.dataset.domain;
        syncPressed("#filter-dominio button", "domain", state.dominio);
        renderAll();
      });
    });

    document.getElementById("btn-reset-filters").addEventListener("click", resetAllFilters);
    document.getElementById("btn-ficha-metodologia").addEventListener("click", openMethodologyModal);
    document.getElementById("btn-go-simulador").addEventListener("click", () => switchTab("panel-decisiones"));

    const forecastIndicator = document.getElementById("filter-forecast-indicator");
    forecastIndicator.innerHTML = D.dim_indicador.map((indicator) => `<option value="${esc(indicator.id_indicador)}">${esc(indicator.id_indicador)} · ${esc(indicator.nombre)}</option>`).join("");
    forecastIndicator.value = state.forecastIndicator;
    [["filter-forecast-indicator", "forecastIndicator"], ["filter-forecast-horizon", "forecastHorizon"], ["filter-forecast-method", "forecastMethod"]].forEach(([id, key]) => {
      document.getElementById(id).addEventListener("change", (event) => {
        state[key] = key === "forecastHorizon" ? Number(event.target.value) : event.target.value;
        if (state.tab === "panel-pronosticos") {
          renderPronosticos();
          refreshCardScopes();
        }
        renderActiveChips();
      });
    });

    Object.keys(STRATEGIC_OUTLOOK_DOMAINS).forEach((panel) => {
      const group = document.createElement("div");
      group.className = "control-group";
      const id = `outlook-horizon-${panel.replace("panel-", "")}`;
      group.innerHTML = `<label for="${id}">Horizonte de perspectiva</label><select id="${id}" data-outlook-horizon="${panel}"><option value="1">Próximo mes</option><option value="2">Próximos 2 meses</option><option value="3" selected>Próximos 3 meses</option></select><small class="control-note">Solo cambia las proyecciones de esta vista.</small>`;
      group.querySelector("select").addEventListener("change", (event) => {
        state.outlookHorizons[panel] = Number(event.target.value);
        renderStrategicOutlook(panel);
        refreshCardScopes();
        renderActiveChips();
      });
      document.getElementById(VIEW_META[panel].ctxId).appendChild(group);
    });

    // Cajón móvil con devolución de foco y cierre por teclado.
    const sidebar = document.getElementById("app-sidebar");
    const btnToggle = document.getElementById("btn-toggle-sidebar");
    const mobileQuery = window.matchMedia("(max-width: 900px)");
    let drawerReturnFocus = btnToggle;
    const setSidebar = (open, restoreFocus = true) => {
      const active = open && mobileQuery.matches;
      if (active) drawerReturnFocus = document.activeElement;
      sidebar.classList.toggle("open", active);
      sidebar.inert = mobileQuery.matches && !active;
      document.querySelector(".workspace").inert = active;
      document.getElementById("sidebar-backdrop").hidden = !active;
      btnToggle.setAttribute("aria-expanded", String(active));
      if (active) {
        sidebar.setAttribute("role", "dialog");
        sidebar.setAttribute("aria-modal", "true");
        document.getElementById("btn-close-sidebar").focus();
      } else {
        sidebar.removeAttribute("role");
        sidebar.removeAttribute("aria-modal");
        if (restoreFocus && mobileQuery.matches) drawerReturnFocus.focus();
      }
    };
    btnToggle.addEventListener("click", () => setSidebar(!sidebar.classList.contains("open")));
    ["btn-close-sidebar", "sidebar-backdrop"].forEach((id) => document.getElementById(id).addEventListener("click", () => setSidebar(false)));
    mobileQuery.addEventListener("change", () => setSidebar(false, false));
    setSidebar(false, false);
    const tableResize = new ResizeObserver((entries) => entries.forEach(({ target }) => updateTableOverflow(target)));
    document.querySelectorAll(".table-wrapper").forEach((wrapper) => {
      const note = document.createElement("p");
      note.className = "table-scroll-note";
      note.textContent = "Desplaza la tabla para consultar todas las columnas →";
      wrapper.after(note);
      tableResize.observe(wrapper);
    });
    document.addEventListener("keydown", (e) => {
      if (!sidebar.classList.contains("open") || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") { e.preventDefault(); setSidebar(false); }
      if (e.key === "Tab") {
        const focusable = [...sidebar.querySelectorAll("button:not(:disabled), select, input, [tabindex='0']")].filter((el) => el.getClientRects().length);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // Una sola parada de tabulación; flechas, Inicio y Fin recorren las vistas.

    // Vertical tabs navigation
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab) => {
      tab.tabIndex = tab.dataset.panel === state.tab ? 0 : -1;
      tab.setAttribute("aria-controls", tab.dataset.panel);
      tab.addEventListener("click", () => {
        switchTab(tab.dataset.panel);
        setSidebar(false);
      });
      tab.addEventListener("keydown", (e) => {
        const i = tabs.indexOf(tab);
        let next = null;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          next.focus();
          switchTab(next.dataset.panel);
        }
      });
    });

    document.querySelectorAll("#filter-estado-kpi button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.estadoKpi = btn.dataset.state;
        syncPressed("#filter-estado-kpi button", "state", state.estadoKpi);
        renderResumen();
        renderActiveChips();
      });
    });

    document.querySelectorAll("#filter-proyecto-estado button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.proyectoEstado = btn.dataset.pstate;
        syncPressed("#filter-proyecto-estado button", "pstate", state.proyectoEstado);
        renderTiTables();
        renderActiveChips();
      });
    });

    document.querySelectorAll("#filter-cobit-quick button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cobitQuick = btn.dataset.cfilter;
        syncPressed("#filter-cobit-quick button", "cfilter", state.cobitQuick);
        renderCobitTable();
        renderActiveChips();
      });
    });

    const selDamaArea = document.getElementById("filter-dama-area");
    const optDAll = document.createElement("option");
    optDAll.value = "Todas";
    optDAll.textContent = "Todas las áreas (11)";
    selDamaArea.appendChild(optDAll);
    for (const a of D.dmma.areas) {
      const opt = document.createElement("option");
      opt.value = a.area;
      opt.textContent = `${a.area} (${fmtNum(a.actual, 2)})`;
      selDamaArea.appendChild(opt);
    }
    selDamaArea.addEventListener("change", () => {
      state.damaArea = selDamaArea.value;
      renderDatosTables();
      renderActiveChips();
    });

    document.getElementById("search-dama").addEventListener("input", (e) => {
      state.damaSearch = e.target.value.trim().toLowerCase();
      renderDatosTables();
      renderActiveChips();
    });

    document.querySelectorAll("#filter-dama-ola button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.damaOla = btn.dataset.ola;
        syncPressed("#filter-dama-ola button", "ola", state.damaOla);
        renderDatosTables();
        renderActiveChips();
      });
    });

    document.querySelectorAll("#filter-ia-riesgo button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.iaFilter = btn.dataset.iarisk;
        syncPressed("#filter-ia-riesgo button", "iarisk", state.iaFilter);
        renderIaTable();
        renderActiveChips();
      });
    });

    document.getElementById("filter-dec-foco").addEventListener("change", (e) => {
      state.decFoco = e.target.value;
      renderDecisionesTable();
      renderActiveChips();
    });

    ["sim-iso27001", "sim-adelantar-p28", "sim-choque-mttr", "sim-dama-ola"].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener("input", renderSimulador);
      el.addEventListener("change", renderSimulador);
    });
    document.getElementById("btn-sim-reset").addEventListener("click", () => {
      document.getElementById("sim-iso27001").checked = true;
      document.getElementById("sim-adelantar-p28").checked = false;
      document.getElementById("sim-choque-mttr").checked = false;
      document.getElementById("sim-dama-ola").value = "0";
      renderSimulador();
    });

    const decInd = document.getElementById("dec-indicador");
    decInd.innerHTML = `<option value="—">General / Transversal</option>` +
      D.dim_indicador.map((i) => `<option value="${esc(i.id_indicador)}">${esc(i.id_indicador)} · ${esc(i.nombre)}</option>`).join("");
    const decProy = document.getElementById("dec-proyecto");
    decProy.innerHTML = `<option value="—">Sin proyecto específico</option>` +
      D.dim_proyecto.map((p) => `<option value="${esc(p.id_proyecto)}">${esc(p.id_proyecto)} · ${esc(p.nombre)}</option>`).join("");

    document.getElementById("form-decision").addEventListener("submit", handleAddDecision);
    document.getElementById("btn-export-csv").addEventListener("click", exportDecisionsCsv);
    document.getElementById("btn-clear-custom-dec").addEventListener("click", () => {
      state.customDecisions = [];
      saveCustomDecisions();
      renderDecisionesTable();
    });

    const dlg = document.getElementById("detail-dialog");
    document.addEventListener("keydown", (e) => {
      const row = e.target.closest("tr.clickable");
      if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); row.click(); }
    });
    const rowObserver = new MutationObserver(() => {
      document.querySelectorAll("tr.clickable:not([tabindex])").forEach((row) => {
        row.tabIndex = 0;
        row.setAttribute("aria-label", `Abrir detalle: ${row.cells[0].textContent} · ${row.cells[1].textContent}`);
      });
    });
    rowObserver.observe(document.querySelector(".app-main"), { childList: true, subtree: true });
    dlg.addEventListener("close", () => {
      destroyDialogCharts();
      dlg.returnValue = "";
    });
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let downOut = false;
      dlg.addEventListener("pointerdown", (e) => { downOut = outside(e); });
      dlg.addEventListener("pointerup", (e) => { if (downOut && outside(e)) dlg.close(); });
    }
  }

  function switchTab(panelId) {
    state.tab = panelId;
    document.querySelectorAll('[role="tab"]').forEach((t) => {
      t.setAttribute("aria-selected", String(t.dataset.panel === panelId));
      t.tabIndex = t.dataset.panel === panelId ? 0 : -1;
      t.setAttribute("aria-controls", t.dataset.panel);
    });
    document.querySelectorAll('[role="tabpanel"]').forEach((p) => {
      p.hidden = p.id !== panelId;
    });
    // Show ONLY the contextual filter group that actually affects this view
    const meta = VIEW_META[panelId];
    document.querySelectorAll(".contextual-filters").forEach((el) => {
      el.hidden = el.id !== meta.ctxId;
    });
    document.getElementById("view-title").textContent = meta.title;
    renderActivePanel();
    renderActiveChips();
  }

  function resetAllFilters() {
    state.mes = 12;
    state.dominio = "Todos";
    state.celula = "TODAS";
    state.estadoKpi = "Todos";
    state.isoTask = null;
    state.proyectoEstado = "Todos";
    state.cobitDomain = null;
    state.cobitQuick = "Todos";
    state.damaArea = "Todas";
    state.damaOla = "Todas";
    state.damaSearch = "";
    state.iaFilter = "Todos";
    state.decFoco = "Todos";
    state.forecastIndicator = "KPI-05";
    state.forecastHorizon = 3;
    state.forecastMethod = "auto";
    Object.keys(state.outlookHorizons).forEach((panel) => { state.outlookHorizons[panel] = 3; });

    document.getElementById("filter-mes").value = "12";
    document.getElementById("filter-mes-range").value = "12";
    document.getElementById("filter-celula").value = "TODAS";
    document.getElementById("filter-dama-area").value = "Todas";
    document.getElementById("search-dama").value = "";
    document.getElementById("filter-dec-foco").value = "Todos";
    document.getElementById("filter-forecast-indicator").value = state.forecastIndicator;
    document.getElementById("filter-forecast-horizon").value = String(state.forecastHorizon);
    document.getElementById("filter-forecast-method").value = state.forecastMethod;
    document.querySelectorAll("[data-outlook-horizon]").forEach((select) => { select.value = "3"; });
    syncPressed("#filter-dominio button", "domain", "Todos");
    syncPressed("#filter-estado-kpi button", "state", "Todos");
    syncPressed("#filter-proyecto-estado button", "pstate", "Todos");
    syncPressed("#filter-cobit-quick button", "cfilter", "Todos");
    syncPressed("#filter-dama-ola button", "ola", "Todas");
    syncPressed("#filter-ia-riesgo button", "iarisk", "Todos");
    renderAll();
  }

  function renderActiveChips() {
    const chips = [];
    const summary = state.tab === "panel-resumen";
    const ti = state.tab === "panel-ti";
    const datos = state.tab === "panel-datos";
    if (state.mes !== 12) chips.push({ label: `Mes ${state.mes}`, clear: () => syncMesControls(12) });
    if (state.celula !== "TODAS") chips.push({ label: `Célula ${state.celula}`, clear: () => { state.celula = "TODAS"; document.getElementById("filter-celula").value = "TODAS"; renderAll(); } });
    if (summary && state.dominio !== "Todos") chips.push({ label: `Dominio: ${state.dominio}`, clear: () => { state.dominio = "Todos"; syncPressed("#filter-dominio button", "domain", "Todos"); renderAll(); } });
    if (summary && state.isoTask !== null) {
      const t = tareaById.get(state.isoTask);
      chips.push({ label: `Tarea: ${t ? t.tarea : state.isoTask}`, clear: () => { state.isoTask = null; renderAll(); } });
    }
    if (summary && state.estadoKpi !== "Todos") chips.push({ label: `KPI: ${state.estadoKpi}`, clear: () => { state.estadoKpi = "Todos"; syncPressed("#filter-estado-kpi button", "state", "Todos"); renderResumen(); renderActiveChips(); } });
    if (ti && state.proyectoEstado !== "Todos") chips.push({ label: `Proy: ${state.proyectoEstado}`, clear: () => { state.proyectoEstado = "Todos"; syncPressed("#filter-proyecto-estado button", "pstate", "Todos"); renderTiTables(); renderActiveChips(); } });
    if (ti && state.cobitDomain) chips.push({ label: `COBIT: ${state.cobitDomain}`, clear: () => { state.cobitDomain = null; renderCobitTable(); renderActiveChips(); } });
    if (ti && state.cobitQuick !== "Todos") chips.push({ label: `COBIT: ${state.cobitQuick === "Alto" ? "Riesgo alto" : "Sin responsable"}`, clear: () => { state.cobitQuick = "Todos"; syncPressed("#filter-cobit-quick button", "cfilter", "Todos"); renderCobitTable(); renderActiveChips(); } });
    if (datos && state.damaArea !== "Todas") chips.push({ label: `DAMA: ${state.damaArea}`, clear: () => { state.damaArea = "Todas"; document.getElementById("filter-dama-area").value = "Todas"; renderDatosTables(); renderActiveChips(); } });
    if (datos && state.damaOla !== "Todas") chips.push({ label: `Ola: ${state.damaOla}`, clear: () => { state.damaOla = "Todas"; syncPressed("#filter-dama-ola button", "ola", "Todas"); renderDatosTables(); renderActiveChips(); } });
    if (datos && state.damaSearch) chips.push({ label: `Búsqueda: ${state.damaSearch}`, clear: () => { state.damaSearch = ""; document.getElementById("search-dama").value = ""; renderDatosTables(); renderActiveChips(); } });
    if (state.tab === "panel-ia" && state.iaFilter !== "Todos") chips.push({ label: `IA: ${state.iaFilter}`, clear: () => { state.iaFilter = "Todos"; syncPressed("#filter-ia-riesgo button", "iarisk", "Todos"); renderIaTable(); renderActiveChips(); } });
    if (state.tab === "panel-decisiones" && state.decFoco !== "Todos") chips.push({ label: `Foco: ${state.decFoco}`, clear: () => { state.decFoco = "Todos"; document.getElementById("filter-dec-foco").value = "Todos"; renderDecisionesTable(); renderActiveChips(); } });
    if (Object.hasOwn(state.outlookHorizons, state.tab) && state.outlookHorizons[state.tab] !== 3) chips.push({ label: `Perspectiva: ${state.outlookHorizons[state.tab]} mes(es)`, clear: () => { state.outlookHorizons[state.tab] = 3; document.querySelector(`[data-outlook-horizon="${state.tab}"]`).value = "3"; renderStrategicOutlook(state.tab); refreshCardScopes(); renderActiveChips(); } });
    if (state.tab === "panel-pronosticos") {
      [["forecastIndicator", "KPI-05", "filter-forecast-indicator", "Indicador"], ["forecastHorizon", 3, "filter-forecast-horizon", "Horizonte"], ["forecastMethod", "auto", "filter-forecast-method", "Método"]].forEach(([key, initial, id, label]) => {
        if (state[key] !== initial) chips.push({ label: `${label}: ${key === "forecastMethod" ? FORECAST_METHODS[state[key]] : state[key]}`, clear: () => { state[key] = initial; document.getElementById(id).value = String(initial); renderAll(); } });
      });
    }

    const container = document.getElementById("active-chips");
    container.innerHTML = "";
    for (const c of chips) {
      const span = document.createElement("span");
      span.className = "filter-chip";
      span.innerHTML = `${esc(c.label)} <button type="button" aria-label="Quitar ${esc(c.label)}">×</button>`;
      span.querySelector("button").addEventListener("click", c.clear);
      container.appendChild(span);
    }
    document.getElementById("btn-reset-filters").hidden = chips.length === 0;
    document.getElementById("active-filters").hidden = chips.length === 0;
  }

  function renderHeader() {
    const f = fechaByMes.get(state.mes);
    const etiq = f ? f.etiqueta : "";
    document.getElementById("hdr-corte-label").textContent = `M${state.mes} · ${etiq}`;
    document.getElementById("month-position").textContent = `${state.mes} / 12`;
    const range = document.getElementById("filter-mes-range");
    range.style.setProperty("--range-progress", `${((state.mes - 1) / 11) * 100}%`);
    range.setAttribute("aria-valuetext", `Mes ${state.mes} de 12, ${etiq}`);
    document.getElementById("btn-mes-prev").disabled = state.mes === 1;
    document.getElementById("btn-mes-next").disabled = state.mes === 12;
    document.getElementById("month-start").textContent = `M1 · ${fechaByMes.get(1)?.etiqueta || ""}`;
    document.getElementById("month-end").textContent = `M12 · ${fechaByMes.get(12)?.etiqueta || ""}`;
    document.getElementById("view-title").textContent = VIEW_META[state.tab].title;
    document.getElementById("celula-scope-note").textContent = state.celula === "TODAS"
      ? "Mostrando promedio/suma de las 12 células."
      : `Filtrando KPIs de célula, vulnerabilidades, sistemas de IA, bitácora y pronósticos de célula para ${state.celula}.`;
    renderActiveChips();
  }

  function renderAll() {
    renderHeader();
    renderActivePanel();
  }

  function renderActivePanel() {
    if (state.tab === "panel-resumen") renderResumen();
    else if (state.tab === "panel-ti") renderTi();
    else if (state.tab === "panel-datos") renderDatos();
    else if (state.tab === "panel-ia") renderIa();
    else if (state.tab === "panel-decisiones") renderDecisiones();
    else if (state.tab === "panel-pronosticos") renderPronosticos();
    if (state.tab !== "panel-resumen" && state.tab !== "panel-pronosticos") renderStrategicOutlook(state.tab);
    refreshCardScopes();
  }

  // ======================================================================
  // PANEL 1: RESUMEN EJECUTIVO
  // ======================================================================
  function renderResumen() {
    const allRes = getFilteredKpiResults();
    const bueno = allRes.filter((r) => r.estado === "Bueno").length;
    const inter = allRes.filter((r) => r.estado === "Intermedio").length;
    const bajo = allRes.filter((r) => r.estado === "Bajo").length;
    const noev = allRes.filter((r) => r.estado === "No evaluado").length;

    const kpi01 = computeKpiAt(indById.get("KPI-01"), state.mes, "TODAS");
    const kpi05 = computeKpiAt(indById.get("KPI-05"), state.mes, state.celula);
    const kpi08 = computeKpiAt(indById.get("KPI-08"), state.mes, state.celula);
    const proyMes = D.fact_proyecto_mes.filter((p) => p.mes === state.mes);
    const term = proyMes.filter((p) => p.estado === "Terminado").length;
    const atras = proyMes.filter((p) => p.estado === "Atrasado").length;

    const cardsEl = document.getElementById("resumen-cards");
    cardsEl.innerHTML = `
      <button type="button" class="kpi-card ${bajo >= 4 ? "accent-bad" : "accent-warn"}" data-action="filter-bajo" aria-pressed="${state.estadoKpi === "Bajo"}">
        <div class="kpi-card-top">
          <span class="kpi-card-label">Indicadores en Bueno</span>
          <span class="kpi-scope-tag">${state.dominio}</span>
        </div>
        <span class="kpi-card-value">${bueno} <small>/ ${allRes.length}</small></span>
        <span class="kpi-card-sub">${inter} intermedios · ${bajo} bajos · ${noev} sin evaluar<br>Ver indicadores en Bajo →</span>
      </button>
      <button type="button" class="kpi-card accent-navy" data-action="go-ti">
        <div class="kpi-card-top">
          <span class="kpi-card-label">Ejecución del PETI (KPI-01)</span>
          <span class="kpi-scope-tag">Operación</span>
        </div>
        <span class="kpi-card-value">${fmtNum(kpi01.valor, 1)} %</span>
        <span class="kpi-card-sub">${term} de 25 terminados · ${atras} atrasado(s) al Mes ${state.mes}</span>
      </button>
      <button type="button" class="kpi-card ${kpi05.estado === "Bueno" ? "accent-ok" : "accent-bad"}" data-action="kpi05">
        <div class="kpi-card-top">
          <span class="kpi-card-label">MTTR crítico (KPI-05)</span>
          <span class="kpi-scope-tag">${state.celula === "TODAS" ? "12 células" : state.celula}</span>
        </div>
        <span class="kpi-card-value">${fmtValueWithUnit(kpi05.valor, "h")}</span>
        <span class="kpi-card-sub">Meta Año 1: 72 h · Clic para hoja de vida</span>
      </button>
      <button type="button" class="kpi-card accent-ok" data-action="kpi08">
        <div class="kpi-card-top">
          <span class="kpi-card-label">Inventario de IA (KPI-08)</span>
          <span class="kpi-scope-tag">${state.celula === "TODAS" ? "12 células" : state.celula}</span>
        </div>
        <span class="kpi-card-value">${fmtValueWithUnit(kpi08.valor, "%")}</span>
        <span class="kpi-card-sub">Meta Año 1: 90 % · Clic para hoja de vida</span>
      </button>
    `;
    cardsEl.querySelector('[data-action="filter-bajo"]').addEventListener("click", () => {
      state.estadoKpi = state.estadoKpi === "Bajo" ? "Todos" : "Bajo";
      syncPressed("#filter-estado-kpi button", "state", state.estadoKpi);
      renderResumen();
      renderActiveChips();
    });
    cardsEl.querySelector('[data-action="go-ti"]').addEventListener("click", () => switchTab("panel-ti"));
    cardsEl.querySelector('[data-action="kpi05"]').addEventListener("click", () => openKpiDialog("KPI-05"));
    cardsEl.querySelector('[data-action="kpi08"]').addEventListener("click", () => openKpiDialog("KPI-08"));

    const visibleRes = allRes.filter((r) => state.estadoKpi === "Todos" || r.estado === state.estadoKpi);
    const sorted = [...visibleRes].sort((a, b) => (a.cumplimiento ?? -1) - (b.cumplimiento ?? -1));

    destroyChart("chart-kpi-cumplimiento");
    charts["chart-kpi-cumplimiento"] = new Chart(document.getElementById("chart-kpi-cumplimiento"), {
      type: "bar",
      data: {
        labels: sorted.map((r) => `${r.ind.id_indicador} · ${r.ind.nombre}`),
        datasets: [{
          label: "Cumplimiento (%)",
          data: sorted.map((r) => r.cumplimiento ?? 0),
          backgroundColor: sorted.map((r) => colorForKpiState(r.estado)),
          borderRadius: 4,
          barThickness: 15,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) openKpiDialog(sorted[elements[0].index].ind.id_indicador);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const item = sorted[ctx.dataIndex];
                if (item.estado === "No evaluado") return "No evaluado al corte seleccionado";
                return `Cumplimiento: ${fmtNum(item.cumplimiento, 1)} % (${fmtValueWithUnit(item.valor, item.ind.unidad)} / Meta ${fmtValueWithUnit(item.meta, item.ind.unidad)})`;
              },
            },
          },
        },
        scales: {
          x: { min: 0, max: 105, ticks: { callback: (v) => `${fmtNum(v, 0)} %` } },
          y: { ticks: { font: { size: 11 } }, grid: { display: false } },
        },
      },
    });

    destroyChart("chart-marcos");
    charts["chart-marcos"] = new Chart(document.getElementById("chart-marcos"), {
      type: "bar",
      data: {
        labels: D.marcos_madurez.map((m) => m.marco),
        datasets: [
          { label: "Línea base (%)", data: D.marcos_madurez.map((m) => m.actual_pct), backgroundColor: COLORS.brand, borderRadius: 4 },
          { label: "Meta 24 meses (%)", data: D.marcos_madurez.map((m) => m.objetivo_pct), backgroundColor: COLORS.indigo, borderRadius: 4 },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) openFrameworkDialog(D.marcos_madurez[elements[0].index]);
        },
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const m = D.marcos_madurez[ctx.dataIndex];
                return ctx.datasetIndex === 0 ? `Actual: ${m.etiqueta_actual}` : `Objetivo: ${m.etiqueta_objetivo}`;
              },
            },
          },
        },
        scales: { x: { min: 0, max: 100, ticks: { callback: (v) => `${fmtNum(v, 0)} %` } }, y: { ticks: { font: { size: 11 } }, grid: { display: false } } },
      },
    });

    const tareas = D.dim_tarea;
    const allDomRes = D.dim_indicador
      .filter((ind) => state.dominio === "Todos" || ind.dominio === state.dominio)
      .map((ind) => computeKpiAt(ind, state.mes, state.celula));
    destroyChart("chart-iso-tareas");
    charts["chart-iso-tareas"] = new Chart(document.getElementById("chart-iso-tareas"), {
      type: "bar",
      data: {
        labels: tareas.map((t) => t.tarea.replace("Involucrar a las partes interesadas", "Involucrar")),
        datasets: [
          { label: "Bueno", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "Bueno").length), backgroundColor: COLORS.ok },
          { label: "Intermedio", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "Intermedio").length), backgroundColor: COLORS.warn },
          { label: "Bajo", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "Bajo").length), backgroundColor: COLORS.bad },
          { label: "No eval.", data: tareas.map((t) => allDomRes.filter((r) => r.ind.id_tarea === t.id_tarea && r.estado === "No evaluado").length), backgroundColor: COLORS.slateSoft },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const tid = tareas[elements[0].index].id_tarea;
            state.isoTask = state.isoTask === tid ? null : tid;
            renderResumen();
            renderActiveChips();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { stepSize: 1 } } },
      },
    });

    document.getElementById("lbl-kpi-count").textContent = `${visibleRes.length} de ${allRes.length}`;
    const tbody = document.querySelector("#tbl-resumen-kpis tbody");
    tbody.innerHTML = visibleRes.map((r) => `
      <tr class="clickable" data-kpi="${esc(r.ind.id_indicador)}">
        <td class="code-cell">${esc(r.ind.id_indicador)}</td>
        <td>${esc(r.ind.nombre)}</td>
        <td><span class="badge badge-neutral">${esc(r.ind.dominio)}</span></td>
        <td><span class="kpi-scope-tag">${r.isOp ? "Operación" : state.celula === "TODAS" ? "12 células" : esc(state.celula)}</span></td>
        <td class="num">${esc(fmtValueWithUnit(r.valor, r.ind.unidad))}</td>
        <td class="num">${esc(fmtValueWithUnit(r.meta, r.ind.unidad))}</td>
        <td class="num">${r.cumplimiento !== null ? `${fmtNum(r.cumplimiento, 1)} %` : "—"}</td>
        <td class="code-cell">${r.mesUltimo ? `Rep. M${r.mesUltimo}` : "Sin reporte"}</td>
        <td><span class="badge ${statusBadgeClass(r.estado)}">${esc(r.estado)}</span></td>
      </tr>
    `).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => openKpiDialog(tr.dataset.kpi));
    });

    // Actionable alerts filtered by active Dominio & Mes
    const alertsEl = document.getElementById("resumen-alertas");
    const alerts = [];
    if ((state.dominio === "Todos" || state.dominio === "TI") && kpi05.estado === "Bajo") {
      alerts.push({
        sev: "sev-bad",
        badge: "Crítico · TI",
        title: `MTTR crítico en ${fmtNum(kpi05.valor, 1)} h (meta: 72 h)`,
        desc: "Atraso en P2.2 y P2.3 mantiene el riesgo R03 en Alto. Priorizar automatización de seguridad en CI/CD.",
        action: () => openKpiDialog("KPI-05"),
        actionLabel: "Ver hoja de vida KPI-05",
      });
    }
    const kpi03 = computeKpiAt(indById.get("KPI-03"), state.mes, "TODAS");
    if ((state.dominio === "Todos" || state.dominio === "IA") && kpi03.valor === 0) {
      alerts.push({
        sev: "sev-bad",
        badge: "Inconsistencia PETI · IA",
        title: "KPI-03 en 0 casos de IA en producción (METI03 pide 1 al año 1)",
        desc: "P3.1 y P3.3 arrancan en mes 13. Requiere decisión del Comité en PETI v1.1.",
        action: () => switchTab("panel-ia"),
        actionLabel: "Ir a Gobierno de IA",
      });
    }
    if (state.dominio === "Todos" || state.dominio === "Datos") {
      alerts.push({
        sev: "sev-warn",
        badge: "Brecha · Datos",
        title: "Madurez DAMA-DMBOK2 en 0,83 / 5 (Gobierno 0,25 · Metadatos 0,00)",
        desc: "Adelantar P2.8 a fase 1 desbloquea 7 objetivos COBIT de riesgo alto y la regla de dependencia DAMA.",
        action: () => switchTab("panel-datos"),
        actionLabel: "Ir a Gobierno de Datos",
      });
    }
    const recentDecs = [...D.fact_decision, ...state.customDecisions]
      .filter((d) => d.mes <= state.mes && (state.celula === "TODAS" || d.celula === "OPE" || d.celula === state.celula))
      .slice(-2)
      .reverse();
    for (const dec of recentDecs) {
      alerts.push({
        sev: "sev-ok",
        badge: `${dec.instancia} · M${dec.mes}`,
        title: `${dec.celula} · ${dec.foco} (${dec.id_indicador || "—"})`,
        desc: dec.decision,
        action: () => switchTab("panel-decisiones"),
        actionLabel: "Ver bitácora",
      });
    }

    alertsEl.innerHTML = "";
    for (const a of alerts) {
      const div = document.createElement("div");
      div.className = `alert-item ${a.sev}`;
      div.innerHTML = `
        <div class="alert-head">
          <span class="alert-title">${esc(a.title)}</span>
          <span class="badge badge-neutral">${esc(a.badge)}</span>
        </div>
        <p class="alert-desc">${esc(a.desc)}</p>
        <div class="alert-foot">
          <span>Habilita decisión</span>
          <button type="button" class="link-btn">${esc(a.actionLabel)}</button>
        </div>
      `;
      div.querySelector(".link-btn").addEventListener("click", a.action);
      alertsEl.appendChild(div);
    }
    renderStrategicOutlook("panel-resumen");
    refreshCardScopes();
  }

  // ======================================================================
  // PANEL 2: GOBIERNO DE TI
  // ======================================================================
  function renderTi() {
    const proyMes = D.fact_proyecto_mes.filter((p) => p.mes === state.mes);
    const term = proyMes.filter((p) => p.estado === "Terminado").length;
    const atras = proyMes.filter((p) => p.estado === "Atrasado").length;
    const ejec = proyMes.filter((p) => p.estado === "En ejecución").length;

    const vulnFiltered = D.fact_vuln_agg.filter((v) => v.mes <= state.mes && (state.celula === "TODAS" || v.id_celula === state.celula));
    const totalVuln = vulnFiltered.reduce((s, v) => s + v.count, 0);
    const critVuln = vulnFiltered.filter((v) => v.severidad === "Crítica").reduce((s, v) => s + v.count, 0);
    const cobitAvg = D.cobit.reduce((s, c) => s + c.nivel_actual, 0) / D.cobit.length;

    document.getElementById("ti-cards").innerHTML = `
      <div class="kpi-card accent-navy">
        <div class="kpi-card-top"><span class="kpi-card-label">Portafolio PETI (M${state.mes})</span><span class="kpi-scope-tag">Operación</span></div>
        <span class="kpi-card-value">${term} / 25</span>
        <span class="kpi-card-sub">${ejec} en ejecución · ${atras} atrasado(s)</span>
      </div>
      <div class="kpi-card accent-warn">
        <div class="kpi-card-top"><span class="kpi-card-label">Capacidad COBIT 2019</span><span class="kpi-scope-tag">Base 16 nov</span></div>
        <span class="kpi-card-value">${fmtNum(cobitAvg, 2)} / 5</span>
        <span class="kpi-card-sub">11 objetivos riesgo alto · 24 sin responsable</span>
      </div>
      <div class="kpi-card accent-bad">
        <div class="kpi-card-top"><span class="kpi-card-label">Vulnerabilidades (M1–M${state.mes})</span><span class="kpi-scope-tag">${state.celula === "TODAS" ? "12 células" : state.celula}</span></div>
        <span class="kpi-card-value">${totalVuln.toLocaleString("es-CO")}</span>
        <span class="kpi-card-sub">${critVuln} críticas en el rango seleccionado</span>
      </div>
      <div class="kpi-card accent-ok">
        <div class="kpi-card-top"><span class="kpi-card-label">Autoevaluación EIS</span><span class="kpi-scope-tag">Base 16 nov</span></div>
        <span class="kpi-card-value">21 / 62 pts</span>
        <span class="kpi-card-sub">33,9 % · Nivel 1 Inicial · Meta mes 12: 36 pts</span>
      </div>
    `;

    const mesesLabels = [];
    const planAcum = [];
    const realAcum = [];
    for (let m = 1; m <= state.mes; m++) {
      mesesLabels.push(fechaByMes.get(m)?.etiqueta || `M${m}`);
      planAcum.push(D.dim_proyecto.filter((p) => p.mes_fin_plan <= m).length);
      realAcum.push(D.dim_proyecto.filter((p) => p.mes_fin_real !== null && p.mes_fin_real <= m).length);
    }
    destroyChart("chart-peti-curva");
    charts["chart-peti-curva"] = new Chart(document.getElementById("chart-peti-curva"), {
      type: "line",
      data: {
        labels: mesesLabels,
        datasets: [
          { label: "Terminados plan", data: planAcum, borderColor: COLORS.neutral, borderDash: [5, 5], tension: 0.2, pointRadius: 3 },
          { label: "Terminados real", data: realAcum, borderColor: COLORS.brand, backgroundColor: COLORS.brandSoft, fill: true, tension: 0.2, pointRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { min: 0, max: 25 }, x: { grid: { display: false } } },
      },
    });

    const doms = ["EDM", "APO", "BAI", "DSS", "MEA"];
    const domAct = doms.map((d) => {
      const items = D.cobit.filter((c) => c.dominio === d);
      return Math.round((items.reduce((s, x) => s + x.nivel_actual, 0) / items.length) * 100) / 100;
    });
    const domObj = doms.map((d) => {
      const items = D.cobit.filter((c) => c.dominio === d);
      return Math.round((items.reduce((s, x) => s + x.nivel_objetivo, 0) / items.length) * 100) / 100;
    });
    destroyChart("chart-cobit-dominios");
    charts["chart-cobit-dominios"] = new Chart(document.getElementById("chart-cobit-dominios"), {
      type: "bar",
      data: {
        labels: doms,
        datasets: [
          { label: "Nivel actual", data: domAct, backgroundColor: COLORS.brand, borderRadius: 4 },
          { label: "Objetivo mes 24", data: domObj, backgroundColor: COLORS.indigo, borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const d = doms[elements[0].index];
            state.cobitDomain = state.cobitDomain === d ? null : d;
            renderCobitTable();
            renderActiveChips();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { min: 0, max: 5 }, x: { grid: { display: false } } },
      },
    });

    const cells = D.dim_celula.filter((c) => c.id_celula !== "OPE");
    const mttrVals = cells.map((c) => {
      const r = computeKpiAt(indById.get("KPI-05"), state.mes, c.id_celula);
      return r.valor !== null ? Math.round(r.valor * 10) / 10 : 0;
    });
    destroyChart("chart-vuln-celula");
    charts["chart-vuln-celula"] = new Chart(document.getElementById("chart-vuln-celula"), {
      type: "bar",
      data: {
        labels: cells.map((c) => c.id_celula),
        datasets: [
          {
            label: "MTTR crítico (h)",
            data: mttrVals,
            backgroundColor: mttrVals.map((v, i) => {
              const cid = cells[i].id_celula;
              if (state.celula !== "TODAS" && state.celula !== cid) return COLORS.slateSoft;
              return v <= 72 ? COLORS.ok : v <= 150 ? COLORS.warn : COLORS.bad;
            }),
            borderRadius: 4,
          },
          { type: "line", label: "Meta Año 1 (72 h)", data: cells.map(() => 72), borderColor: COLORS.brand, borderDash: [4, 4], pointRadius: 0 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const cid = cells[elements[0].index].id_celula;
            state.celula = state.celula === cid ? "TODAS" : cid;
            document.getElementById("filter-celula").value = state.celula;
            renderAll();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { beginAtZero: true }, x: { grid: { display: false } } },
      },
    });

    const sevs = ["Crítica", "Alta", "Media", "Baja"];
    const sevColors = { "Crítica": COLORS.bad, "Alta": "#c59b7e", "Media": COLORS.warn, "Baja": "#71828e" };
    destroyChart("chart-vuln-mes");
    charts["chart-vuln-mes"] = new Chart(document.getElementById("chart-vuln-mes"), {
      type: "bar",
      data: {
        labels: mesesLabels,
        datasets: sevs.map((sv) => ({
          label: sv,
          backgroundColor: sevColors[sv],
          data: Array.from({ length: state.mes }, (_, idx) => {
            const m = idx + 1;
            return vulnFiltered.filter((v) => v.mes === m && v.severidad === sv).reduce((s, x) => s + x.count, 0);
          }),
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true } },
      },
    });

    renderTiTables();
    renderCobitTable();
  }

  function renderTiTables() {
    const proyMesMap = new Map(D.fact_proyecto_mes.filter((p) => p.mes === state.mes).map((p) => [p.id_proyecto, p]));
    const rows = D.dim_proyecto.map((p) => {
      const pm = proyMesMap.get(p.id_proyecto) || { avance_plan: 0, avance_real: 0, estado: "Pendiente" };
      return { ...p, ...pm };
    }).filter((p) => state.proyectoEstado === "Todos" || p.estado === state.proyectoEstado);

    document.getElementById("lbl-proy-count").textContent = `${rows.length} de 25`;
    const tbody = document.querySelector("#tbl-proyectos tbody");
    tbody.innerHTML = rows.map((p) => `
      <tr class="clickable" data-proy="${esc(p.id_proyecto)}">
        <td class="code-cell">${esc(p.id_proyecto)}</td>
        <td>${esc(p.nombre)}</td>
        <td>Fase ${p.fase}</td>
        <td>${esc(p.objetivo)}</td>
        <td>${esc(p.responsable)}</td>
        <td class="num">${fmtNum(p.avance_plan, 0)} %</td>
        <td class="num">${fmtNum(p.avance_real, 0)} %</td>
        <td><span class="badge ${statusBadgeClass(p.estado)}">${esc(p.estado)}</span></td>
      </tr>
    `).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => openProyectoDialog(tr.dataset.proy));
    });

    const rtbody = document.querySelector("#tbl-riesgos tbody");
    rtbody.innerHTML = D.dim_riesgo.map((r) => `
      <tr class="clickable" data-risk="${esc(r.id_riesgo)}">
        <td class="code-cell">${esc(r.id_riesgo)}</td>
        <td>${esc(r.riesgo)}</td>
        <td><span class="badge ${riskBadgeClass(r.nivel)}">${esc(r.nivel)}</span></td>
        <td><span class="badge ${riskBadgeClass(r.nivel_corte)}">${esc(r.nivel_corte)}</span></td>
        <td>${esc(r.proyectos)}</td>
      </tr>
    `).join("");
    rtbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const risk = D.dim_riesgo.find((x) => x.id_riesgo === tr.dataset.risk);
        if (!risk) return;
        openSimpleDialog(`Riesgo de TI · ${risk.id_riesgo}`, risk.riesgo, [
          ["Probabilidad / Impacto", `${risk.probabilidad} / ${risk.impacto}`],
          ["Nivel inicial PETI", risk.nivel],
          ["Nivel al corte", risk.nivel_corte],
          ["Proyectos vinculados", risk.proyectos],
        ], `<p><strong>Tratamiento:</strong> ${esc(risk.tratamiento)}</p><p><strong>Motivo del estado al corte:</strong> ${esc(risk.motivo_cambio)}</p>`);
      });
    });
  }

  function renderCobitTable() {
    let items = D.cobit;
    if (state.cobitDomain) items = items.filter((c) => c.dominio === state.cobitDomain);
    if (state.cobitQuick === "Alto") items = items.filter((c) => c.nivel_riesgo === "Alto");
    else if (state.cobitQuick === "SinResp") items = items.filter((c) => c.responsable === "No se sabe");

    document.getElementById("lbl-cobit-count").textContent = `${items.length} de 40`;
    const tbody = document.querySelector("#tbl-cobit tbody");
    tbody.innerHTML = items.map((c) => `
      <tr class="clickable" data-cobit="${esc(c.codigo)}">
        <td class="code-cell">${esc(c.codigo)}</td>
        <td>${esc(c.nombre)}</td>
        <td class="num"><span class="badge ${riskBadgeClass(c.nivel_riesgo)}">${c.riesgo}</span></td>
        <td class="num">${fmtNum(c.nivel_actual, 2)}</td>
        <td class="num">${fmtNum(c.nivel_objetivo, 2)}</td>
        <td>${esc(c.responsable)}</td>
      </tr>
    `).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const c = D.cobit.find((x) => x.codigo === tr.dataset.cobit);
        if (!c) return;
        openSimpleDialog(`COBIT 2019 · Dominio ${c.dominio}`, `${c.codigo} — ${c.nombre}`, [
          ["Importancia / Desempeño", `${c.importancia} / ${c.desempeno} (Riesgo: ${c.riesgo})`],
          ["Capacidad actual → Mes 24", `${fmtNum(c.nivel_actual, 2)} → ${fmtNum(c.nivel_objetivo, 2)}`],
          ["Formalizado / Auditado", `${c.formalidad} / ${c.auditado}`],
          ["Responsable actual", c.responsable],
        ], `<p><strong>Quién lo ejecuta:</strong> ${esc(c.quien_hace)}</p><p><strong>Observaciones:</strong> ${esc(c.observaciones)}</p>`);
      });
    });
  }

  // ======================================================================
  // PANEL 3: GOBIERNO DE DATOS
  // ======================================================================
  function renderDatos() {
    const dat01 = computeKpiAt(indById.get("DAT-01"), state.mes, "TODAS");
    const dat02 = computeKpiAt(indById.get("DAT-02"), state.mes, "TODAS");
    const dat03 = computeKpiAt(indById.get("DAT-03"), state.mes, "TODAS");
    const critAreas = D.dmma.areas.filter((a) => a.semaforo === "Crítico").length;

    document.getElementById("datos-cards").innerHTML = `
      <div class="kpi-card accent-bad">
        <div class="kpi-card-top"><span class="kpi-card-label">Madurez DAMA-DMBOK2</span><span class="kpi-scope-tag">Base 29 nov</span></div>
        <span class="kpi-card-value">${fmtNum(D.dmma.global_actual, 2)} → ${fmtNum(D.dmma.global_objetivo, 2)}</span>
        <span class="kpi-card-sub">Nivel 1 Inicial · Brecha ${fmtNum(D.dmma.brecha_global, 2)} (${critAreas} áreas Crítico)</span>
      </div>
      <button type="button" class="kpi-card ${statusBadgeClass(dat01.estado) === "badge-ok" ? "accent-ok" : "accent-warn"}" data-dkpi="DAT-01">
        <div class="kpi-card-top"><span class="kpi-card-label">Titulares en plazo (DAT-01)</span><span class="kpi-scope-tag">Mes ${state.mes}</span></div>
        <span class="kpi-card-value">${fmtValueWithUnit(dat01.valor, "%")}</span>
        <span class="kpi-card-sub">Ley 1581 · Meta Año 1: 95 % · Clic para detalle</span>
      </button>
      <button type="button" class="kpi-card ${dat02.valor === null ? "accent-navy" : "accent-bad"}" data-dkpi="DAT-02">
        <div class="kpi-card-top"><span class="kpi-card-label">Activos clasificados (DAT-02)</span><span class="kpi-scope-tag">${dat02.mesUltimo ? `Rep. M${dat02.mesUltimo}` : "Sin rep."}</span></div>
        <span class="kpi-card-value">${fmtValueWithUnit(dat02.valor, "%")}</span>
        <span class="kpi-card-sub">Trimestral (M3, M6, M9, M12) · Meta: 60 %</span>
      </button>
      <button type="button" class="kpi-card ${dat03.estado === "Bueno" ? "accent-ok" : "accent-navy"}" data-dkpi="DAT-03">
        <div class="kpi-card-top"><span class="kpi-card-label">Transferencias int. (DAT-03)</span><span class="kpi-scope-tag">${dat03.mesUltimo ? `Rep. M${dat03.mesUltimo}` : "Sin rep."}</span></div>
        <span class="kpi-card-value">${fmtValueWithUnit(dat03.valor, "%")}</span>
        <span class="kpi-card-sub">Trimestral desde M6 · Meta Año 1: 80 %</span>
      </button>
    `;
    document.querySelectorAll("#datos-cards [data-dkpi]").forEach((b) => {
      b.addEventListener("click", () => openKpiDialog(b.dataset.dkpi));
    });

    // Chart 1: Ley 1581 Titulares monthly
    const mesesLabels = Array.from({ length: state.mes }, (_, i) => fechaByMes.get(i + 1)?.etiqueta || `M${i + 1}`);
    const enPlazo = Array.from({ length: state.mes }, (_, i) => D.fact_solicitud_titular.filter((s) => s.mes === i + 1 && s.en_plazo === "Sí").length);
    const fueraPlazo = Array.from({ length: state.mes }, (_, i) => D.fact_solicitud_titular.filter((s) => s.mes === i + 1 && s.en_plazo !== "Sí").length);
    destroyChart("chart-titulares");
    charts["chart-titulares"] = new Chart(document.getElementById("chart-titulares"), {
      type: "bar",
      data: {
        labels: mesesLabels,
        datasets: [
          { label: "En plazo", data: enPlazo, backgroundColor: COLORS.ok, borderRadius: 3 },
          { label: "Fuera de plazo", data: fueraPlazo, backgroundColor: COLORS.bad, borderRadius: 3 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { stepSize: 2 } } },
      },
    });

    // Chart 2: Dynamic DAT-02 & DAT-03 evolution up to state.mes
    const sDat02 = computeKpiSeries(indById.get("DAT-02"), state.mes, "TODAS");
    const sDat03 = computeKpiSeries(indById.get("DAT-03"), state.mes, "TODAS");
    destroyChart("chart-datos-tendencia");
    charts["chart-datos-tendencia"] = new Chart(document.getElementById("chart-datos-tendencia"), {
      type: "line",
      data: {
        labels: mesesLabels,
        datasets: [
          { label: "DAT-02 Clasificados (%)", data: sDat02.values, borderColor: COLORS.warn, backgroundColor: "rgba(216, 180, 119, 0.10)", spanGaps: true, tension: 0.2, pointRadius: 4 },
          { label: "DAT-03 Transferencias (%)", data: sDat03.values, borderColor: COLORS.brand, backgroundColor: COLORS.brandSoft, spanGaps: true, tension: 0.2, pointRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { min: 0, max: 100, ticks: { callback: (v) => `${fmtNum(v, 0)} %` } }, x: { grid: { display: false } } },
      },
    });

    // Chart 3: Radar DAMA
    const areas = D.dmma.areas;
    destroyChart("chart-dama-radar");
    charts["chart-dama-radar"] = new Chart(document.getElementById("chart-dama-radar"), {
      type: "radar",
      data: {
        labels: areas.map((a) => a.area),
        datasets: [
          { label: "Madurez actual (0,83)", data: areas.map((a) => a.actual), borderColor: COLORS.bad, backgroundColor: "rgba(223, 150, 147, 0.10)", pointBackgroundColor: COLORS.bad, borderWidth: 2 },
          { label: "Objetivo 24m (2,63)", data: areas.map((a) => a.objetivo), borderColor: COLORS.brand, backgroundColor: COLORS.brandSoft, pointBackgroundColor: COLORS.brand, borderWidth: 2 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const area = areas[elements[0].index].area;
            state.damaArea = state.damaArea === area ? "Todas" : area;
            document.getElementById("filter-dama-area").value = state.damaArea;
            renderDatosTables();
            renderActiveChips();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: {
          r: {
            min: 0,
            max: 5,
            ticks: { stepSize: 1, backdropColor: "transparent", color: "#94a3b8", font: { size: 10 } },
            grid: { color: "rgba(148, 163, 184, 0.22)" },
            angleLines: { color: "rgba(148, 163, 184, 0.22)" },
            pointLabels: { color: "#cbd2d8", font: { size: 10.5 }, callback: radarAreaLabel },
          },
        },
      },
    });

    // Chart 4: Brechas horizontal
    const sortedAreas = [...areas].sort((a, b) => b.brecha - a.brecha);
    destroyChart("chart-dama-brechas");
    charts["chart-dama-brechas"] = new Chart(document.getElementById("chart-dama-brechas"), {
      type: "bar",
      data: {
        labels: sortedAreas.map((a) => a.area),
        datasets: [{
          label: "Brecha (Objetivo − Actual)",
          data: sortedAreas.map((a) => a.brecha),
          backgroundColor: sortedAreas.map((a) => {
            if (state.damaArea !== "Todas" && state.damaArea !== a.area) return COLORS.slateSoft;
            return a.semaforo === "Crítico" ? COLORS.bad : COLORS.warn;
          }),
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const area = sortedAreas[elements[0].index].area;
            state.damaArea = state.damaArea === area ? "Todas" : area;
            document.getElementById("filter-dama-area").value = state.damaArea;
            renderDatosTables();
            renderActiveChips();
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const a = sortedAreas[ctx.dataIndex];
                return `Brecha: ${fmtNum(a.brecha, 2)} (Actual ${fmtNum(a.actual, 2)} → Obj ${fmtNum(a.objetivo, 2)} · ${a.semaforo})`;
              },
            },
          },
        },
        scales: { x: { min: 0, max: 3 }, y: { ticks: { font: { size: 11 } }, grid: { display: false } } },
      },
    });

    renderDatosTables();
  }

  function renderDatosTables() {
    const ruta = D.dmma.iniciativas.filter((ini) => {
      if (state.damaArea !== "Todas" && ini.area !== state.damaArea) return false;
      if (state.damaOla !== "Todas" && !ini.horizonte.startsWith(state.damaOla)) return false;
      return true;
    });
    document.getElementById("lbl-dama-ruta-count").textContent = `${ruta.length} de 18`;
    const rtbody = document.querySelector("#tbl-dama-ruta tbody");
    rtbody.innerHTML = ruta.map((ini) => {
      const olaClass = ini.horizonte.startsWith("Q1") ? "badge-bad" : ini.horizonte.startsWith("Q2") ? "badge-warn" : "badge-brand";
      return `
        <tr class="clickable" data-inic="${esc(ini.id_criterio)}">
          <td class="code-cell">${esc(ini.id_criterio)}</td>
          <td>${esc(ini.area)}</td>
          <td>${esc(ini.iniciativa)}</td>
          <td class="num"><strong>${fmtNum(ini.prioridad, 2)}</strong></td>
          <td><span class="badge ${olaClass}">${esc(ini.horizonte.split(" (")[0])}</span></td>
          <td>${esc(ini.sponsor)}</td>
        </tr>
      `;
    }).join("");
    rtbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const ini = D.dmma.iniciativas.find((x) => x.id_criterio === tr.dataset.inic);
        if (!ini) return;
        openSimpleDialog(`Iniciativa DMMA · ${ini.id_criterio}`, ini.area, [
          ["Índice de prioridad", `${fmtNum(ini.prioridad, 2)} (Imp ${ini.impacto} × Brecha ${ini.brecha} / Esf ${ini.esfuerzo})`],
          ["Horizonte recomendado", ini.horizonte],
          ["Sponsor / Data Owner", ini.sponsor],
          ["Entregable clave", ini.entregable],
        ], `<p><strong>Acción de mejora:</strong> ${esc(ini.iniciativa)}</p>`);
      });
    });

    const q = state.damaSearch;
    const reactivos = D.dmma.reactivos.filter((r) => {
      if (state.damaArea !== "Todas" && r.area !== state.damaArea) return false;
      if (q && !`${r.id} ${r.area} ${r.dimension} ${r.pregunta} ${r.evidencia}`.toLowerCase().includes(q)) return false;
      return true;
    });
    document.getElementById("lbl-dama-react-count").textContent = `${reactivos.length} de 44`;
    const qtbody = document.querySelector("#tbl-dama-reactivos tbody");
    qtbody.innerHTML = reactivos.map((r) => `
      <tr class="clickable" data-react="${esc(r.id)}">
        <td class="code-cell">${esc(r.id)}</td>
        <td>${esc(r.area)}</td>
        <td class="num">${r.actual}</td>
        <td class="num">${r.objetivo}</td>
        <td class="num"><span class="badge ${r.brecha >= 2 ? "badge-bad" : r.brecha === 1 ? "badge-warn" : "badge-ok"}">${r.brecha}</span></td>
        <td>${esc(r.evidencia)}</td>
      </tr>
    `).join("");
    qtbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const r = D.dmma.reactivos.find((x) => x.id === tr.dataset.react);
        if (!r) return;
        openSimpleDialog(`Reactivo DMMA · ${r.id}`, `${r.area} (${r.dimension})`, [
          ["Eje DAMA", r.eje],
          ["Nivel Actual → Objetivo", `${r.actual} → ${r.objetivo} (Brecha ${r.brecha})`],
        ], `<p><strong>Pregunta diagnóstica:</strong> ${esc(r.pregunta)}</p><p><strong>Regla de auditoría:</strong> ${esc(r.criterio_auditor)}</p><p><strong>Evidencia verificada:</strong> ${esc(r.evidencia)}</p>`);
      });
    });
  }

  // ======================================================================
  // PANEL 4: GOBIERNO DE IA
  // ======================================================================
  function getActiveIaSystems() {
    return D.fact_sistema_ia.filter((s) => s.mes_identificado <= state.mes && (state.celula === "TODAS" || s.id_celula === state.celula));
  }

  function renderIa() {
    const sys = getActiveIaSystems();
    const ident = sys.length;
    const reg = sys.filter((s) => s.mes_registrado !== null && s.mes_registrado <= state.mes).length;
    const sup = sys.filter((s) => s.mes_registrado !== null && s.mes_registrado <= state.mes && s.supervision_humana === "Sí").length;
    const evalR = sys.filter((s) => s.mes_evaluacion_riesgo !== null && s.mes_evaluacion_riesgo <= state.mes).length;

    const kpi04 = computeKpiAt(indById.get("KPI-04"), state.mes, state.celula);
    const kpi08 = computeKpiAt(indById.get("KPI-08"), state.mes, state.celula);
    const ia01 = computeKpiAt(indById.get("IA-01"), state.mes, state.celula);
    const ia02 = computeKpiAt(indById.get("IA-02"), state.mes, state.celula);

    const scopeTag = state.celula === "TODAS" ? "12 células" : state.celula;
    document.getElementById("ia-cards").innerHTML = `
      <button type="button" class="kpi-card accent-ok" data-iakpi="KPI-08">
        <div class="kpi-card-top"><span class="kpi-card-label">Inventario IA (KPI-08)</span><span class="kpi-scope-tag">${scopeTag}</span></div>
        <span class="kpi-card-value">${fmtValueWithUnit(kpi08.valor, "%")}</span>
        <span class="kpi-card-sub">${reg} de ${ident} registrados al M${state.mes} · Meta: 90 %</span>
      </button>
      <button type="button" class="kpi-card accent-warn" data-iakpi="IA-01">
        <div class="kpi-card-top"><span class="kpi-card-label">Eval. de riesgo (IA-01)</span><span class="kpi-scope-tag">${scopeTag}</span></div>
        <span class="kpi-card-value">${fmtValueWithUnit(ia01.valor, "%")}</span>
        <span class="kpi-card-sub">${evalR} evaluados · ${Math.max(0, reg - evalR)} pendientes · Meta: 80 %</span>
      </button>
      <button type="button" class="kpi-card accent-ok" data-iakpi="IA-02">
        <div class="kpi-card-top"><span class="kpi-card-label">Supervisión humana (IA-02)</span><span class="kpi-scope-tag">${scopeTag}</span></div>
        <span class="kpi-card-value">${fmtValueWithUnit(ia02.valor, "%")}</span>
        <span class="kpi-card-sub">${sup} de ${reg} con control humano · Meta: 90 %</span>
      </button>
      <button type="button" class="kpi-card accent-warn" data-iakpi="KPI-04">
        <div class="kpi-card-top"><span class="kpi-card-label">Adopción de IA (KPI-04)</span><span class="kpi-scope-tag">${scopeTag}</span></div>
        <span class="kpi-card-value">${fmtValueWithUnit(kpi04.valor, "%")}</span>
        <span class="kpi-card-sub">Meta Año 1: 85 % · Meta Año 2: 95 %</span>
      </button>
    `;
    document.querySelectorAll("#ia-cards [data-iakpi]").forEach((b) => {
      b.addEventListener("click", () => openKpiDialog(b.dataset.iakpi));
    });

    destroyChart("chart-ia-embudo");
    charts["chart-ia-embudo"] = new Chart(document.getElementById("chart-ia-embudo"), {
      type: "bar",
      data: {
        labels: ["1. Identificados", "2. Registrados (KPI-08)", "3. Supervisión humana (IA-02)", "4. Evaluación riesgo (IA-01)"],
        datasets: [{ label: "Sistemas de IA", data: [ident, reg, sup, evalR], backgroundColor: [COLORS.brand, COLORS.indigo, COLORS.ok, COLORS.warn], borderRadius: 4 }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true }, y: { grid: { display: false } } },
      },
    });

    const risks = ["Alto", "Medio", "Bajo"];
    destroyChart("chart-ia-riesgo");
    charts["chart-ia-riesgo"] = new Chart(document.getElementById("chart-ia-riesgo"), {
      type: "bar",
      data: {
        labels: risks,
        datasets: [
          { label: "Usa datos personales (Sí)", data: risks.map((rk) => sys.filter((s) => s.nivel_riesgo === rk && s.usa_datos_personales === "Sí").length), backgroundColor: COLORS.bad, borderRadius: 4 },
          { label: "Sin datos personales (No)", data: risks.map((rk) => sys.filter((s) => s.nivel_riesgo === rk && s.usa_datos_personales !== "Sí").length), backgroundColor: COLORS.slateSoft, borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements.length) {
            const rk = risks[elements[0].index];
            state.iaFilter = rk === "Alto" ? "Alto" : "Todos";
            syncPressed("#filter-ia-riesgo button", "iarisk", state.iaFilter);
            renderIaTable();
            renderActiveChips();
          }
        },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { stepSize: 2 } } },
      },
    });

    const tipos = [...new Set(sys.map((s) => s.tipo))];
    destroyChart("chart-ia-tipo");
    charts["chart-ia-tipo"] = new Chart(document.getElementById("chart-ia-tipo"), {
      type: "doughnut",
      data: {
        labels: tipos,
        datasets: [{ data: tipos.map((t) => sys.filter((s) => s.tipo === t).length), backgroundColor: [COLORS.brand, COLORS.indigo, COLORS.ok, COLORS.warn, COLORS.bad, "#94a3b8"], borderColor: "#191e23", borderWidth: 3 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "right", labels: { boxWidth: 11, font: { size: 11 } } } },
      },
    });

    const altoConDatos = sys.filter((s) => s.nivel_riesgo === "Alto" && s.usa_datos_personales === "Sí").length;
    const sinEval = sys.filter((s) => s.mes_registrado !== null && s.mes_registrado <= state.mes && (s.mes_evaluacion_riesgo === null || s.mes_evaluacion_riesgo > state.mes)).length;
    document.getElementById("ia-hallazgos").innerHTML = `
      <div class="alert-item sev-bad">
        <div class="alert-head"><span class="alert-title">Inconsistencia en KPI-03 (METI03 vs. fase 3)</span><span class="badge badge-bad">PETI v1.1</span></div>
        <p class="alert-desc">METI03 fija 1 caso en producción al mes 12, pero P3.1 y P3.3 arrancan en mes 13.</p>
      </div>
      <div class="alert-item sev-warn">
        <div class="alert-head"><span class="alert-title">${sinEval} sistema(s) registrado(s) sin evaluación de riesgo</span><span class="badge badge-warn">ISO 42001</span></div>
        <p class="alert-desc">Pendientes de evaluación antes de pasar a producción bajo P1.2.</p>
      </div>
      <div class="alert-item sev-warn">
        <div class="alert-head"><span class="alert-title">${altoConDatos} sistema(s) de riesgo Alto con datos personales</span><span class="badge badge-warn">Ley 1581 + P1.4</span></div>
        <p class="alert-desc">Requieren permisos como código (P1.4) y registro de transferencias (P1.9).</p>
      </div>
    `;

    renderIaTable();
  }

  function renderIaTable() {
    let sys = getActiveIaSystems();
    if (state.iaFilter === "Alto") sys = sys.filter((s) => s.nivel_riesgo === "Alto");
    else if (state.iaFilter === "SinEval") sys = sys.filter((s) => s.mes_evaluacion_riesgo === null || s.mes_evaluacion_riesgo > state.mes);
    else if (state.iaFilter === "DatosPers") sys = sys.filter((s) => s.usa_datos_personales === "Sí");

    document.getElementById("lbl-ia-count").textContent = `${sys.length} sistemas`;
    const tbody = document.querySelector("#tbl-sistemas-ia tbody");
    tbody.innerHTML = sys.map((s) => {
      const regOk = s.mes_registrado !== null && s.mes_registrado <= state.mes;
      const evalOk = s.mes_evaluacion_riesgo !== null && s.mes_evaluacion_riesgo <= state.mes;
      const est = !regOk ? "Sin registrar" : !evalOk ? "Sin eval. riesgo" : "Gobernado";
      return `
        <tr class="clickable" data-iasys="${esc(s.id_sistema)}">
          <td class="code-cell">${esc(s.id_sistema)}</td>
          <td>${esc(s.id_celula)}</td>
          <td>${esc(s.tipo)}</td>
          <td>${esc(s.origen)}</td>
          <td><span class="badge ${riskBadgeClass(s.nivel_riesgo)}">${esc(s.nivel_riesgo)}</span></td>
          <td>${esc(s.usa_datos_personales)}</td>
          <td>${esc(s.supervision_humana)}</td>
          <td><span class="badge ${statusBadgeClass(est)}">${esc(est)}</span></td>
        </tr>
      `;
    }).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const s = D.fact_sistema_ia.find((x) => x.id_sistema === tr.dataset.iasys);
        if (!s) return;
        const regOk = s.mes_registrado !== null && s.mes_registrado <= state.mes;
        const evalOk = s.mes_evaluacion_riesgo !== null && s.mes_evaluacion_riesgo <= state.mes;
        openSimpleDialog(`Sistema de IA · ${s.id_sistema}`, `${s.tipo} (${s.id_celula})`, [
          ["Origen", s.origen],
          ["Nivel de riesgo", s.nivel_riesgo],
          ["Usa datos personales", s.usa_datos_personales],
          ["Supervisión humana", s.supervision_humana],
          ["Mes identificado / registrado", `M${s.mes_identificado} / ${s.mes_registrado ? `M${s.mes_registrado}` : "Pendiente"}`],
          ["Evaluación de riesgo", s.mes_evaluacion_riesgo ? `M${s.mes_evaluacion_riesgo}` : "Pendiente"],
        ], `<p><strong>Controles ISO/IEC 42001 al mes ${state.mes}:</strong> Inventario ${regOk ? "cumplido" : "pendiente"} · Evaluación de riesgo ${evalOk ? "cumplida" : "pendiente"} · Supervisión humana: ${esc(s.supervision_humana)}.</p>`, `${s.id_celula} · Corte M${state.mes}`);
      });
    });
  }

  // ======================================================================
  // PANEL 5: SIMULADOR Y BITÁCORA
  // ======================================================================
  function renderDecisiones() {
    renderSimulador();
    renderDecisionesTable();
  }

  function renderSimulador() {
    const isoOk = document.getElementById("sim-iso27001").checked;
    const p28 = document.getElementById("sim-adelantar-p28").checked;
    const choque = document.getElementById("sim-choque-mttr").checked;
    const ola = Number(document.getElementById("sim-dama-ola").value);

    const base = { dama: 0.83, cobit: 1.23, eis: 21, kpiBueno: 6, riesgosAltos: 2 };
    let dama = base.dama;
    let cobit = base.cobit;
    let eis = base.eis;
    let kpiBueno = base.kpiBueno;
    let riesgosAltos = base.riesgosAltos;

    if (!isoOk) {
      dama -= 0.02;
      cobit -= 0.10;
      eis -= 2;
      kpiBueno -= 1;
      riesgosAltos += 1;
    }
    if (p28) {
      eis += 9;
      cobit += 0.45;
      dama += 0.34;
    }
    if (choque) {
      kpiBueno += 2;
      riesgosAltos = Math.max(0, riesgosAltos - 2);
      cobit += 0.18;
      eis += 2;
    }

    const olaLabels = [
      "Línea base actual (0,83)",
      "Ola 1: + 6 Quick Wins (0–3 meses)",
      "Ola 2: + 7 Estructurales (4–9 meses)",
      "Ola 3: + 5 Transformación (Meta 24 m)",
    ];
    document.getElementById("sim-ola-label").textContent = olaLabels[ola];
    const olaRange = document.getElementById("sim-dama-ola");
    olaRange.style.setProperty("--range-progress", `${(ola / 3) * 100}%`);
    olaRange.setAttribute("aria-valuetext", olaLabels[ola]);
    if (ola === 1) { dama += 0.62; cobit += 0.25; eis += 3; kpiBueno += 1; }
    else if (ola === 2) { dama += 1.28; cobit += 0.72; eis += 8; kpiBueno += 3; }
    else if (ola === 3) { dama = isoOk ? 2.63 : 2.55; cobit = Math.min(2.48, cobit + 1.05); eis = Math.min(38, eis + 12); kpiBueno = Math.min(16, kpiBueno + 5); }

    dama = Math.min(2.63, Math.max(0, Math.round(dama * 100) / 100));
    cobit = Math.min(2.48, Math.max(0, Math.round(cobit * 100) / 100));
    eis = Math.min(38, Math.max(0, Math.round(eis)));
    kpiBueno = Math.min(18, Math.max(0, kpiBueno));

    simulatorExportRows = [
      ["DAMA-DMBOK2", base.dama, dama, "nivel / 5"],
      ["COBIT 2019", base.cobit, cobit, "nivel / 5"],
      ["EIS Gobierno TI", base.eis, eis, "puntos / 62"],
      ["KPIs en Bueno", base.kpiBueno, kpiBueno, "indicadores / 18"],
      ["Riesgos Altos", base.riesgosAltos, riesgosAltos, "riesgos"],
    ].map(([label, baseline, value, unit]) => [label, baseline, value, Math.round((value - baseline) * 100) / 100, unit]);

    const deltaHtml = (val, b, dec = 2, invert = false) => {
      const d = Math.round((val - b) * 100) / 100;
      if (d === 0) return `<span class="sim-delta zero">Sin cambio</span>`;
      const good = invert ? d < 0 : d > 0;
      return `<span class="sim-delta ${good ? "pos" : "neg"}">${d > 0 ? "+" : ""}${fmtNum(d, dec)} vs. base</span>`;
    };

    document.getElementById("sim-metrics").innerHTML = `
      <div class="sim-metric-box"><span>DAMA-DMBOK2</span><strong>${fmtNum(dama, 2)} / 5</strong>${deltaHtml(dama, base.dama, 2)}</div>
      <div class="sim-metric-box"><span>COBIT 2019</span><strong>${fmtNum(cobit, 2)} / 5</strong>${deltaHtml(cobit, base.cobit, 2)}</div>
      <div class="sim-metric-box"><span>EIS Gobierno TI</span><strong>${eis} / 62 pts</strong>${deltaHtml(eis, base.eis, 0)}</div>
      <div class="sim-metric-box"><span>KPIs en Bueno</span><strong>${kpiBueno} / 18</strong>${deltaHtml(kpiBueno, base.kpiBueno, 0)}</div>
      <div class="sim-metric-box"><span>Riesgos Altos</span><strong>${riesgosAltos}</strong>${deltaHtml(riesgosAltos, base.riesgosAltos, 0, true)}</div>
    `;
    const baselineLabels = [`${fmtNum(base.dama, 2)} / 5`, `${fmtNum(base.cobit, 2)} / 5`, `${base.eis} / 62 pts`, `${base.kpiBueno} / 18`, `${base.riesgosAltos}`];
    document.querySelectorAll(".sim-metric-box").forEach((box, i) => {
      const note = document.createElement("small");
      note.className = "sim-base";
      note.textContent = `Operación · Base: ${baselineLabels[i]}`;
      box.appendChild(note);
    });

    destroyChart("chart-simulador");
    charts["chart-simulador"] = new Chart(document.getElementById("chart-simulador"), {
      type: "bar",
      data: {
        labels: ["DAMA-DMBOK2 (%)", "COBIT 2019 (%)", "EIS Gobierno TI (%)", "KPIs en Bueno (%)"],
        datasets: [
          {
            label: "Estado actual (base)",
            data: [(base.dama / 5) * 100, (base.cobit / 5) * 100, (base.eis / 62) * 100, (base.kpiBueno / 18) * 100].map((x) => Math.round(x * 10) / 10),
            backgroundColor: COLORS.slateSoft,
            borderRadius: 4,
          },
          {
            label: "Escenario simulado",
            data: [(dama / 5) * 100, (cobit / 5) * 100, (eis / 62) * 100, (kpiBueno / 18) * 100].map((x) => Math.round(x * 10) / 10),
            backgroundColor: isoOk ? COLORS.brand : COLORS.bad,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { min: 0, max: 100, ticks: { callback: (v) => `${fmtNum(v, 0)} %` } }, x: { grid: { display: false } } },
      },
    });
  }

  function getVisibleDecisions() {
    return [...D.fact_decision, ...state.customDecisions]
      .filter((d) => d.mes <= state.mes || d.custom)
      .filter((d) => state.celula === "TODAS" || d.celula === "OPE" || d.celula === state.celula)
      .filter((d) => state.decFoco === "Todos" || d.foco === state.decFoco)
      .reverse();
  }

  function renderDecisionesTable() {
    const all = getVisibleDecisions();

    document.getElementById("btn-clear-custom-dec").hidden = state.customDecisions.length === 0;
    const tbody = document.querySelector("#tbl-decisiones tbody");
    tbody.innerHTML = all.map((d) => `
      <tr>
        <td class="code-cell">${esc(d.fecha)}</td>
        <td><span class="badge ${d.instancia === "Comité Directivo" ? "badge-brand" : "badge-neutral"}">${esc(d.instancia)}</span></td>
        <td>${esc(d.foco)}</td>
        <td>${esc(d.celula)}</td>
        <td><strong>${esc(d.decision)}</strong><br><span class="badge-muted">${esc(d.justificacion)}</span></td>
        <td>${esc(d.responsable)}</td>
        <td class="code-cell">${esc(d.id_indicador || "—")} / ${esc(d.id_proyecto || "—")}</td>
      </tr>
    `).join("");
  }

  function handleAddDecision(e) {
    e.preventDefault();
    const entry = {
      fecha: new Date().toISOString().slice(0, 10),
      ciclo: `M${state.mes}`,
      celula: state.celula === "TODAS" ? "OPE" : state.celula,
      foco: document.getElementById("dec-foco").value,
      justificacion: document.getElementById("dec-justificacion").value.trim(),
      decision: document.getElementById("dec-texto").value.trim(),
      responsable: document.getElementById("dec-responsable").value.trim(),
      instancia: document.getElementById("dec-instancia").value,
      mes: state.mes,
      id_indicador: document.getElementById("dec-indicador").value,
      id_proyecto: document.getElementById("dec-proyecto").value,
      custom: true,
    };
    state.customDecisions.push(entry);
    saveCustomDecisions();
    e.target.reset();
    renderDecisionesTable();
    document.getElementById("decision-feedback").textContent = "Decisión registrada en este navegador. Puede incluirse en el CSV.";
  }

  function exportDecisionsCsv() {
    const all = [...D.fact_decision, ...state.customDecisions];
    const headers = ["fecha", "instancia", "foco", "celula", "responsable", "id_indicador", "id_proyecto", "justificacion", "decision"];
    const resource = exportResource("bitacora-completa", "Bitácora completa", headers, all.map((row) => headers.map((key) => row[key] ?? "")), "Operación y 12 células · Bitácora completa (sin filtros)", "Registro completo");
    resource.metadata.filtros_aplicados = "Ninguno · No aplica Mes, Célula ni Foco";
    downloadResource(resource, ",");
    document.getElementById("decision-feedback").textContent = `CSV preparado: bitácora completa (${all.length} decisiones).`;
  }

  // ======================================================================
  // MODALES NATIVOS <DIALOG>
  // ======================================================================
  function openSimpleDialog(kicker, title, kvPairs, extraHtml, scope = "Operación · Base fija") {
    destroyDialogCharts();
    document.getElementById("dialog-kicker").textContent = kicker;
    document.getElementById("dialog-title").textContent = title;
    const kvHtml = kvPairs.map(([k, v]) => `<div class="kv-item"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join("");
    document.getElementById("dialog-body").innerHTML = `<p class="dialog-scope">${esc(scope)}</p><div class="kv-grid">${kvHtml}</div>${extraHtml || ""}`;
    document.getElementById("detail-dialog").showModal();
  }

  function openKpiDialog(idIndicador) {
    const ind = indById.get(idIndicador);
    if (!ind) return;
    destroyDialogCharts();
    const res = computeKpiAt(ind, state.mes, state.celula);
    const princ = principioBySec.get(ind.seccion_principio);
    const tarea = tareaById.get(ind.id_tarea);

    document.getElementById("dialog-kicker").textContent = `Hoja de vida · ${ind.id_indicador} · Dominio ${ind.dominio}`;
    document.getElementById("dialog-title").textContent = ind.nombre;

    document.getElementById("dialog-body").innerHTML = `
      <p class="dialog-scope">${esc(res.isOp ? "Operación" : state.celula === "TODAS" ? "12 células" : state.celula)} · Corte M${state.mes} · ${res.mesUltimo ? `Rep. M${res.mesUltimo}` : "Sin reporte"}</p>
      <div class="kv-grid">
        <div class="kv-item"><span>Valor al corte (M${state.mes})</span><strong>${esc(fmtValueWithUnit(res.valor, ind.unidad))}</strong></div>
        <div class="kv-item"><span>Meta Año 1 / Año 2</span><strong>${esc(fmtValueWithUnit(ind.meta_mes12, ind.unidad))} / ${esc(fmtValueWithUnit(ind.meta_mes24, ind.unidad))}</strong></div>
        <div class="kv-item"><span>Cumplimiento / Estado</span><strong>${res.cumplimiento !== null ? `${fmtNum(res.cumplimiento, 1)} %` : "—"} · ${esc(res.estado)}</strong></div>
        <div class="kv-item"><span>Responsable · Frecuencia</span><strong>${esc(ind.responsable)} · ${esc(ind.frecuencia)}</strong></div>
        <div class="kv-item"><span>Principio ISO/IEC 38500</span><strong>${esc(ind.seccion_principio)} ${esc(princ ? princ.nombre_es : "")}</strong></div>
        <div class="kv-item"><span>Tarea · Proyecto correctivo</span><strong>${esc(tarea ? tarea.tarea : "")} · ${esc(ind.proyecto_corrige)}</strong></div>
      </div>
      <p style="margin:0;font-size:0.82rem;color:var(--ink-muted)"><strong>Fórmula:</strong> ${esc(ind.formula)} · <strong>Línea base:</strong> ${esc(ind.linea_base)} · <strong>Origen:</strong> ${esc(ind.origen)}</p>
      <div>
        <h2 style="margin:0 0 0.4rem;font-size:0.88rem;color:var(--brand)">Evolución mensual (Mes 1 a Mes ${state.mes})</h2>
        <div class="dialog-chart-box"><canvas id="dlg-chart-trend" data-indicator="${esc(idIndicador)}"></canvas></div>
      </div>
      ${ind.nivel === "Célula" ? `
        <div>
          <h2 style="margin:0 0 0.4rem;font-size:0.88rem;color:var(--brand)">Desglose por célula al corte (clic en barra para filtrar)</h2>
          <div class="dialog-chart-box"><canvas id="dlg-chart-cells" data-indicator="${esc(idIndicador)}"></canvas></div>
        </div>
      ` : ""}
    `;

    const dlg = document.getElementById("detail-dialog");
    dlg.showModal();

    const series = computeKpiSeries(ind, state.mes, state.celula);
    dialogCharts.push(new Chart(document.getElementById("dlg-chart-trend"), {
      type: "line",
      data: {
        labels: series.labels,
        datasets: [
          { label: "Valor reportado", data: series.values, borderColor: COLORS.brand, backgroundColor: COLORS.brandSoft, fill: true, spanGaps: true, tension: 0.2 },
          { label: "Meta", data: series.metas, borderColor: COLORS.bad, borderDash: [5, 4], pointRadius: 0 },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } },
    }));

    if (ind.nivel === "Célula") {
      const cells = D.dim_celula.filter((c) => c.id_celula !== "OPE");
      const vals = cells.map((c) => {
        const cr = computeKpiAt(ind, state.mes, c.id_celula);
        return cr.valor !== null ? Math.round(cr.valor * 10) / 10 : 0;
      });
      dialogCharts.push(new Chart(document.getElementById("dlg-chart-cells"), {
        type: "bar",
        data: {
          labels: cells.map((c) => c.id_celula),
          datasets: [{
            label: ind.nombre,
            data: vals,
            backgroundColor: cells.map((c) => colorForKpiState(computeKpiAt(ind, state.mes, c.id_celula).estado)),
            borderRadius: 4,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onClick: (_, els) => {
            if (els.length) {
              state.celula = cells[els[0].index].id_celula;
              document.getElementById("filter-celula").value = state.celula;
              dlg.close();
              renderAll();
            }
          },
          plugins: { legend: { display: false } },
        },
      }));
    }
  }

  function openProyectoDialog(idProy) {
    const p = proyById.get(idProy);
    if (!p) return;
    destroyDialogCharts();
    const hist = D.fact_proyecto_mes.filter((x) => x.id_proyecto === idProy && x.mes <= state.mes);
    const decs = [...D.fact_decision, ...state.customDecisions].filter((d) => d.id_proyecto === idProy);

    document.getElementById("dialog-kicker").textContent = `Proyecto PETI · ${p.id_proyecto} · Fase ${p.fase}`;
    document.getElementById("dialog-title").textContent = p.nombre;
    document.getElementById("dialog-body").innerHTML = `
      <p class="dialog-scope">Operación · Corte M${state.mes}</p>
      <div class="kv-grid">
        <div class="kv-item"><span>Objetivo / Brecha</span><strong>${esc(p.objetivo)} · ${esc(p.brecha)}</strong></div>
        <div class="kv-item"><span>Indicador asociado</span><strong>${esc(p.id_indicador)}</strong></div>
        <div class="kv-item"><span>Responsable</span><strong>${esc(p.responsable)}</strong></div>
        <div class="kv-item"><span>Ventana planeada / fin real</span><strong>M${p.mes_inicio}–M${p.mes_fin_plan} / ${p.mes_fin_real ? `M${p.mes_fin_real}` : "Pendiente"}</strong></div>
      </div>
      <div class="dialog-chart-box"><canvas id="dlg-chart-proy"></canvas></div>
      ${decs.length ? `<p style="margin:0;font-size:0.81rem"><strong>Decisiones vinculadas (${decs.length}):</strong> ${decs.map((d) => `[${esc(d.fecha)}] ${esc(d.decision)}`).join(" | ")}</p>` : ""}
    `;
    document.getElementById("detail-dialog").showModal();

    dialogCharts.push(new Chart(document.getElementById("dlg-chart-proy"), {
      type: "line",
      data: {
        labels: hist.map((h) => fechaByMes.get(h.mes)?.etiqueta || `M${h.mes}`),
        datasets: [
          { label: "Avance planeado (%)", data: hist.map((h) => h.avance_plan), borderColor: COLORS.neutral, borderDash: [5, 4] },
          { label: "Avance real (%)", data: hist.map((h) => h.avance_real), borderColor: COLORS.brand, backgroundColor: COLORS.brandSoft, fill: true },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } }, plugins: { legend: { position: "bottom" } } },
    }));
  }

  function openFrameworkDialog(m) {
    openSimpleDialog(`Diagnóstico multimarco · ${m.fecha}`, m.marco, [
      ["Resultado actual", m.etiqueta_actual],
      ["Meta / proyección", m.etiqueta_objetivo],
      ["Escala original", m.escala],
      ["Ubicación en repositorio", m.fuente],
    ], `<p><strong>Hallazgo principal / punto más débil:</strong> ${esc(m.mas_debil)}</p>`);
  }

  function openMethodologyModal() {
    openSimpleDialog("Gobierno y Servicios de TI · USC", "Fuentes verificadas, alcance y límites del tablero", [
      ["Organización evaluada", D.meta.organizacion],
      ["Equipo evaluador", D.meta.equipo],
      ["Horizonte PETI", D.meta.horizonte],
      ["Fecha de generación", D.meta.fecha_generacion],
    ], `
      <p style="margin:0;font-size:0.83rem">${esc(D.meta.nota_datos)}</p>
      <p style="margin:0;font-size:0.83rem"><strong>Reglas de cálculo:</strong> cada indicador suma numeradores y denominadores antes de dividir (replicando <code>medidas.dax</code> y validado al 100 % contra <code>control_corte_mes12.csv</code>). Los indicadores etiquetados <em>Operación</em> conservan su valor global cuando se filtra por célula.</p>
      <p style="margin:0;font-size:0.83rem"><strong>Confidencialidad:</strong> los nombres comerciales de herramientas de la cuenta analizada (<code>PRV-001</code>) se omiten y se expresan por categoría genérica.</p>
    `);
  }

  window.addEventListener("DOMContentLoaded", () => {
    initControls();
    installExportActions();
    renderAll();
  });
})();
