import React, { useState } from "react";
import examplesData from "./examples.json";
import BlocksService from "../blocksEditor/services/BlocksService";
import {readPdlzFile}  from "../workspaceJsonUploader/PandalyzeReader"
import ErrorAlert from "../alerts/errorAlert/ErrorAlert";
import SuccessAlert from "../alerts/successAlert/SuccessAlert";

const ExamplesDropdown = ({ loadingExampleRef, isLoading }) => {
  const [errorAlertText, setErrorAlertText] = useState("");
  const [successAlertText, setSuccessAlertText] = useState("");

  // Antes el resultado de la carga se ignoraba: si fallaba, no pasaba nada
  // y el usuario no sabía por qué.
  const mostrarMensaje = (setter, texto) => {
    setErrorAlertText("");
    setSuccessAlertText("");
    setter(texto);
    setTimeout(() => setter(""), 4000);
  };

  const handleDropdownItemClick = (exampleID) => {
    loadExampleBlocksIntoWorkspace(exampleID, examplesData[exampleID]);
  };

  const loadExampleBlocksIntoWorkspace = async (exampleID, selectedExample) => {
    if (selectedExample) {
      loadingExampleRef.current = exampleID;
      try {
        // leer y convertir el ejemplo seleccionado a File para poder leerlo.
        // type debe ser vacío por ser un .pdlz
        // Ruta absoluta (PUBLIC_URL) para no depender de la URL actual.
        const response = await fetch(
          `${process.env.PUBLIC_URL || ""}/${encodeURI(selectedExample.path)}`
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        const exampleWorkspace = await readPdlzFile( new File(
          [blob], 
          selectedExample.path.split("/").pop(), 
          {type: ""}
        ));

        // readPdlzFile y onWorkspaceLoad devuelven un string con el error.
        const error =
          typeof exampleWorkspace === "string"
            ? exampleWorkspace
            : BlocksService.onWorkspaceLoad(exampleWorkspace);

        if (error) {
          loadingExampleRef.current = undefined;
          mostrarMensaje(setErrorAlertText, error);
        } else {
          mostrarMensaje(
            setSuccessAlertText,
            `Ejemplo "${selectedExample.title}" cargado.`
          );
        }
      } catch (e) {
        loadingExampleRef.current = undefined;
        mostrarMensaje(
          setErrorAlertText,
          "No se pudo cargar el ejemplo. Intentá de nuevo."
        );
      }
    }
  };

  return (
    <div className="dropdown">
      <button
        className="btn btn-primary dropdown-toggle"
        type="button"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        disabled={isLoading}
      >
        Ejemplos
      </button>
      <ul className="dropdown-menu">
        {Object.entries(examplesData).map(([id, info]) => (
          <li key={id}>
            <button
              className="dropdown-item"
              type="button"
              onClick={() => handleDropdownItemClick(id)}
            >
              {info.title}
            </button>
          </li>
        ))}
      </ul>
      {errorAlertText && <ErrorAlert errorAlertText={errorAlertText} />}
      {successAlertText && <SuccessAlert successAlertText={successAlertText} />}
    </div>
  );
};

export default ExamplesDropdown;
