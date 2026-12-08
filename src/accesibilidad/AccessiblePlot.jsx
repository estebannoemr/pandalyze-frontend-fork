import React from "react";
import Plot from "react-plotly.js";

// Máximo de filas por tabla: evita tablas enormes con datasets grandes.
const MAX_FILAS = 200;

const texto = (t) =>
  typeof t === "string" ? t : t && typeof t.text === "string" ? t.text : "";

// Título de un gráfico de Plotly como texto plano ("" si no tiene).
export const tituloDeLayout = (layout) => texto(layout && layout.title);

const celda = (v) => {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : v.toLocaleString("es-AR", { maximumFractionDigits: 4 });
  return String(v);
};

// Convierte una traza de Plotly en { nombre, columnas, filas } o null si el
// tipo de gráfico no se puede representar como tabla simple.
function trazaATabla(traza, idx, layout) {
  const nombre = traza.name || `Serie ${idx + 1}`;
  const arr = (a) => (Array.isArray(a) ? a : null);

  const labels = arr(traza.labels);
  const values = arr(traza.values);
  if (labels && values) {
    return {
      nombre,
      columnas: ["Categoría", "Valor"],
      filas: labels.map((l, i) => [l, values[i]]),
    };
  }

  const lat = arr(traza.lat);
  const lon = arr(traza.lon);
  if (lat && lon) {
    const txt = arr(traza.text);
    return {
      nombre,
      columnas: txt ? ["Latitud", "Longitud", "Detalle"] : ["Latitud", "Longitud"],
      filas: lat.map((la, i) => (txt ? [la, lon[i], txt[i]] : [la, lon[i]])),
    };
  }

  const x = arr(traza.x);
  const y = arr(traza.y);
  if (!x && !y) return null;
  const tituloX = texto(layout && layout.xaxis && layout.xaxis.title) || "X";
  const tituloY = texto(layout && layout.yaxis && layout.yaxis.title) || "Y";
  if (x && y) {
    return {
      nombre,
      columnas: [tituloX, tituloY],
      filas: x.map((vx, i) => [vx, y[i]]),
    };
  }
  // Histogramas u otros gráficos de una sola variable.
  const unico = x || y;
  return {
    nombre,
    columnas: [x ? tituloX : tituloY],
    filas: unico.map((v) => [v]),
  };
}

/**
 * Envoltorio accesible de react-plotly.js.
 *
 * Los gráficos de Plotly son imágenes SVG que los lectores de pantalla no
 * pueden recorrer. Este componente:
 *   - los agrupa en un <figure> con un título (figcaption);
 *   - agrega, debajo, una tabla desplegable con los mismos datos, para
 *     quien no ve el gráfico o prefiere leer los números.
 *
 * Acepta las mismas props que <Plot> más `titulo` (opcional).
 */
export default function AccessiblePlot({ titulo, ...plotProps }) {
  const data = Array.isArray(plotProps.data) ? plotProps.data : [];
  const layout = plotProps.layout || {};
  const caption = titulo || texto(layout.title) || "Gráfico";
  const tablas = data
    .map((t, i) => trazaATabla(t || {}, i, layout))
    .filter(Boolean);

  return (
    <figure className="a11y-plot">
      <figcaption className="visually-hidden">{caption}</figcaption>
      <Plot {...plotProps} />
      <details className="a11y-plot-data">
        <summary>Ver los datos del gráfico en una tabla</summary>
        {tablas.length === 0 ? (
          <p>Este tipo de gráfico no tiene una versión en tabla.</p>
        ) : (
          tablas.map((t, i) => (
            <div className="a11y-plot-table-wrap" key={i}>
              <table className="table table-sm table-striped a11y-plot-table">
                <caption>
                  {caption}
                  {tablas.length > 1 ? ` — ${t.nombre}` : ""}
                  {t.filas.length > MAX_FILAS
                    ? ` (primeras ${MAX_FILAS} de ${t.filas.length} filas)`
                    : ""}
                </caption>
                <thead>
                  <tr>
                    {t.columnas.map((c) => (
                      <th scope="col" key={c}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {t.filas.slice(0, MAX_FILAS).map((fila, fi) => (
                    <tr key={fi}>
                      {fila.map((v, ci) => (
                        <td key={ci}>{celda(v)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
      </details>
    </figure>
  );
}
