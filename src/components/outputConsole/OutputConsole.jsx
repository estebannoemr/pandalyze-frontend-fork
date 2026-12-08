import React, { useEffect, useState } from "react";
import AccessiblePlot, { tituloDeLayout } from "../../accesibilidad/AccessiblePlot";
import { scrollBehavior } from "../../accesibilidad/motion";
import "./OutputConsoleStyles.css";

// Texto que anuncia el lector de pantalla cuando termina una ejecución.
const resumenParaLector = (r) => {
  if (r.codeExecutionError) {
    return `La ejecución terminó con un error. ${r.personalizedError || ""}`;
  }
  if (r.type === "map") return "La ejecución terminó. Se generó un mapa.";
  const cantPlots = (r.plots || []).filter(Boolean).length;
  if (r.output && cantPlots > 0) {
    return `La ejecución terminó. Hay salida de texto y ${cantPlots} ${
      cantPlots === 1 ? "gráfico" : "gráficos"
    } en la consola.`;
  }
  if (cantPlots > 0) {
    return `La ejecución terminó. Se ${cantPlots === 1 ? "generó 1 gráfico" : `generaron ${cantPlots} gráficos`}.`;
  }
  if (r.output) return "La ejecución terminó. Hay salida de texto en la consola.";
  return "";
};

const OutputConsole = ({ backendResponse }) => {
  const [expandedConsole, setExpandedConsole] = useState(null);
  const [anuncio, setAnuncio] = useState("");

  useEffect(() => {
    if (backendResponse.output || backendResponse.plots || backendResponse.type === "map") {
      const element = document.querySelector(".console, .map-container");
      element?.scrollIntoView({ behavior: scrollBehavior() });
    } else {
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    }
    setAnuncio(resumenParaLector(backendResponse));
  }, [backendResponse]);

  // Escape sale de la vista a pantalla completa.
  useEffect(() => {
    if (!expandedConsole) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setExpandedConsole(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expandedConsole]);

  const toggleExpand = (id) => {
    setExpandedConsole(expandedConsole === id ? null : id);
  };

  const getConsoleStyle = (id) => {
    if (expandedConsole === id) {
      return {
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "#fff",
        zIndex: 9999,
        overflow: "auto",
        padding: "16px",
        maxHeight: "none",
      };
    }
    return {};
  };

  // Botón Expandir/Contraer: el nombre accesible empieza con el texto
  // visible (WCAG 2.5.3) y aclara qué panel se expande.
  const expandButton = (id, descripcion) => {
    const expandido = expandedConsole === id;
    return (
      <button
        type="button"
        className="btn btn-primary expand-btn"
        onClick={() => toggleExpand(id)}
        aria-expanded={expandido}
        aria-label={`${expandido ? "Contraer" : "Expandir"} ${descripcion}${
          expandido ? " (o presioná Escape)" : ""
        }`}
      >
        {expandido ? "Contraer" : "Expandir"}
      </button>
    );
  };

  // Salida de texto: tabIndex=0 para poder desplazarla con el teclado
  // (regla axe "scrollable-region-focusable").
  const salidaTexto = (texto, etiqueta) => (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <pre className="code-output" tabIndex={0} role="region" aria-label={etiqueta}>
      {texto}
    </pre>
  );

  const graficos = (plots) =>
    plots.map((plot, idx) =>
      plot ? (
        <AccessiblePlot
          key={idx}
          data={plot.data}
          layout={plot.layout}
          titulo={tituloDeLayout(plot.layout) || `Gráfico ${idx + 1}`}
        />
      ) : null
    );

  const blocks = [];

  if (backendResponse.codeExecutionError) {
    blocks.push({
      id: "error",
      type: "error",
      content: (
        <div key="error" className="console" style={getConsoleStyle("error")}>
          {expandButton("error", "mensaje de error")}
          {salidaTexto(backendResponse.personalizedError, "Mensaje de error")}
          {backendResponse.originalError && (
            <details>
              <summary>Ver información avanzada</summary>
              {salidaTexto(backendResponse.originalError, "Error original de Python")}
            </details>
          )}
        </div>
      ),
    });
  } else if (backendResponse.type === "map") {
    blocks.push({
      id: "map",
      type: "map",
      content: (
        <div key="map" className="map-container" style={getConsoleStyle("map")}>
          {expandButton("map", "mapa")}
          <iframe
            title="Mapa generado"
            srcDoc={backendResponse.output}
            className="map-iframe"
          />
        </div>
      ),
    });
  } else {
    // Output solo
    if (backendResponse.output && !backendResponse.plots?.length) {
      blocks.push({
        id: "output",
        type: "console",
        content: (
          <div
            key="output"
            className={`console ${backendResponse.codeEmptyWarning ? "console-warning" : ""}`}
            style={getConsoleStyle("output")}
          >
            {expandButton("output", "salida de texto")}
            {salidaTexto(backendResponse.output, "Salida del programa")}
          </div>
        ),
      });
    }

    // Plots solo
    if (!backendResponse.output && backendResponse.plots?.length) {
      blocks.push({
        id: "plots",
        type: "console",
        content: (
          <div key="plots" className="console" style={getConsoleStyle("plots")}>
            {expandButton("plots", "gráficos")}
            {graficos(backendResponse.plots)}
          </div>
        ),
      });
    }

    // Output + plots
    if (backendResponse.output && backendResponse.plots?.length) {
      blocks.push({
        id: "output",
        type: "console",
        content: (
          <div
            key="output-mixed"
            className={`console ${backendResponse.codeEmptyWarning ? "console-warning" : ""}`}
            style={getConsoleStyle("output")}
          >
            {expandButton("output", "salida de texto")}
            {salidaTexto(backendResponse.output, "Salida del programa")}
          </div>
        ),
      });
      blocks.push({
        id: "plots",
        type: "console",
        content: (
          <div key="plots-mixed" className="console" style={getConsoleStyle("plots")}>
            {expandButton("plots", "gráficos")}
            {graficos(backendResponse.plots)}
          </div>
        ),
      });
    }

    // Vacío
    if (!backendResponse.output && !backendResponse.plots?.length) {
      blocks.push({
        id: "empty",
        type: "console",
        content: (
          <div key="empty" className="console" style={getConsoleStyle("empty")}>
            {expandButton("empty", "consola")}
            <p className="console-empty-title">Consola</p>
            <p className="console-empty-hint">
              Acá aparece el resultado cuando presionás "Ejecutar código".
            </p>
          </div>
        ),
      });
    }
  }

  return (
    <section className="consoles-container" aria-labelledby="output-console-title">
      <h2 className="visually-hidden" id="output-console-title">
        Consola de salida
      </h2>
      {/* Región viva: anuncia el resultado de cada ejecución. */}
      <div className="visually-hidden" role="status" aria-live="polite">
        {anuncio}
      </div>
      {blocks.map((b) => b.content)}
    </section>
  );
};

export default OutputConsole;
