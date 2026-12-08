import React from "react";
import CodeMirror, { EditorView } from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import "./styles.css";
import { authFetch } from "../../auth/authFetch";
import BlocksService from "../blocksEditor/services/BlocksService";

// Conversor "Código Python a bloques" (solo docentes): DESACTIVADO.
// Queda fuera del alcance de la tesina y se reserva como posible mejora
// futura. No se borró nada: el modal (PythonToBlocksModal.jsx), el parser
// (services/pythonToBlocks.js) y el cableado en App.js siguen intactos.
// Para volver a mostrar el botón, cambiar este valor a true.
const PY2BLOCKS_HABILITADO = false;

// Nombre accesible del visor de código (CodeMirror no trae uno).
const CODE_A11Y = EditorView.contentAttributes.of({
  "aria-label": "Código Python generado a partir de los bloques (sólo lectura)",
});

const PythonEditor = ({
  frontendCode,
  backendCode,
  setBackendResponse,
  isLoading,
  isTeacher,
  onOpenPy2Blocks,
}) => {
  const API_URL = process.env.REACT_APP_API_URL;

  const handleSubmit = () => {
    const pythonCode = backendCode;
    // Adjuntamos los CSVs "inline" (descargados al cliente sin pasar por
    // /uploadCsv, típicamente del flujo de Desafíos) para que el backend
    // pueda resolver read_csv(csv_id) sin tocar la DB. Si no hay ninguno
    // (flujo libre con CSV subido manualmente) la dict queda vacía y el
    // backend cae al lookup tradicional.
    const inlineCsvs = BlocksService.getInlineCsvsForRun
      ? BlocksService.getInlineCsvsForRun()
      : {};
    authFetch(`${API_URL}/runPythonCode`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ code: pythonCode, inline_csvs: inlineCsvs }),
    })
      .then((response) => {
        if (!response.ok) {
          return response.text().then((errorMessage) => {
            throw new Error(errorMessage);
          });
        }
        return response.json();
      })
      .then((jsonData) => {
        let plots = [];
        if (Array.isArray(jsonData.plots)) {
          plots = jsonData.plots.map((plot) => {
            try {
              return JSON.parse(plot);
            } catch (error) {
              console.error("Error parsing plot JSON:", error);
              return null;
            }
          });
        }
        setBackendResponse({
          output: jsonData.output,
          plots: plots,
          type: jsonData.type, 
        });
      })
      .catch((error) => {
        let errorMessage;
        try {
          errorMessage = JSON.parse(error.message);
        } catch (e) {
          errorMessage = {
            personalized_error:
              "Debe esperar a que la aplicación esté lista para usar",
            original_error: error.message,
          };
        }
        console.warn("Error en el codigo:", errorMessage);
        setBackendResponse({
          codeExecutionError: true,
          personalizedError: errorMessage.personalized_error,
          originalError: errorMessage.original_error,
        });
      });
  };

  return (
    <>
      <section className="code-segment" aria-labelledby="python-editor-title">
        <h2 className="visually-hidden" id="python-editor-title">
          Código Python
        </h2>
        <div
          style={{
            display: "flex",
            gap: "8px",
            alignItems: "center",
            marginBottom: "16px",
          }}
        >
          {PY2BLOCKS_HABILITADO && isTeacher && (
            <button
              className="btn btn-outline-primary"
              onClick={onOpenPy2Blocks}
              title="Convertir código Python en bloques (solo docentes)"
            >
              Código Python a bloques
            </button>
          )}
          <button
            disabled={isLoading}
            className="btn btn-success run-code-button"
            onClick={handleSubmit}
            style={{ marginLeft: "auto" }}
          >
            Ejecutar código
          </button>
        </div>
        <CodeMirror
          value={frontendCode}
          height="50vh"
          margin-left="0.5vh"
          theme="light"
          readOnly={true}
          extensions={[python({ jsx: true }), CODE_A11Y]}
        />
      </section>
    </>
  );
};

export default PythonEditor;