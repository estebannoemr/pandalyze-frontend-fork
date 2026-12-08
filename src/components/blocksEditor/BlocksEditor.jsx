import React, { useEffect, useRef, useState } from "react";
import Blockly from "blockly";
import "./styles.css";
import { javascriptGenerator } from "blockly/javascript";
import { pythonGenerator } from "blockly/python";
import CsvUploader from "../csvUploader/CsvUploader";
import BlockInfoModal from "../blockInfoModal/BlockInfoModal";
import BlocksService from "./services/BlocksService";
import { toolbox } from "./constants/toolbox";
import { blocksInfo } from "../blockInfoModal/blocksInfo";
import ErrorAlert from "../alerts/errorAlert/ErrorAlert";
import SuccessAlert from "../alerts/successAlert/SuccessAlert";
import WarningAlert from "../alerts/warningAlert/WarningAlert";
import ExamplesDropdown from "../examplesDropdown/ExamplesDropdown";
import WorkspaceJsonUploader from "../workspaceJsonUploader/WorkspaceJsonUploader";
import { initMapViewerBlock } from './constants/blocks/maps/mapBlock';
import { NavigationController } from "@blockly/keyboard-navigation";

// Navegación con teclado de Blockly (plugin oficial, rama 0.5.x compatible
// con Blockly 10). Una sola instancia por página: init() registra los
// atajos de teclado globales de Blockly y no se puede llamar dos veces.
let navigationController = null;

// Navegación con teclado del editor de bloques: DESACTIVADA por ahora.
// No se borró nada: el plugin sigue instalado y la ayuda de atajos está
// abajo. Para volver a mostrar el botón "Navegar bloques con teclado" y
// habilitar Ctrl+Shift+K, cambiar este valor a true.
const NAVEGACION_TECLADO_HABILITADA = false;

// Atajos que se muestran en la ayuda "Atajos de teclado".
const ATAJOS_TECLADO = [
  ["Ctrl + Shift + K", "Activar o desactivar la navegación con teclado."],
  ["T", "Ir a la caja de bloques (categorías)."],
  ["W / S", "Ir al elemento anterior / siguiente."],
  ["A / D", "Salir / entrar. En la caja de bloques, D abre la categoría elegida."],
  ["Enter", "En la lista de bloques, agrega el bloque al área de trabajo. En el área, marca la posición actual."],
  ["I", "Conectar el bloque en la posición marcada."],
  ["X", "Desconectar el bloque."],
  ["Shift + W / A / S / D", "Mover el cursor libremente por el área de trabajo."],
  ["Ctrl + C / Ctrl + V / Ctrl + X", "Copiar, pegar o cortar el bloque."],
  ["Supr", "Borrar el bloque."],
  ["E o Escape", "Volver al área de trabajo."],
];

const BlocksEditor = ({ updateCode, isLoading, setIsLoading }) => {
  const useFrontRef = useRef(true);
  const loadingExampleRef = useRef(undefined);
  const [openBlockInfoModal, setOpenBlockInfoModal] = useState(false);
  const [block, setBlock] = useState(null);
  const mouseTrackerRef = useRef({ x: null, y: null });
  const [mouseClickPosition, setMouseClickPosition] = useState({
    x: null,
    y: null,
  });
  const [errorAlertText, setErrorAlertText] = useState("");
  const [successAlertText, setSuccessAlertText] = useState("");
  const [warningAlertText, setWarningAlertText] = useState("");
  const [shouldLoadDefaultWorkspace, setShouldLoadDefaultWorkspace] = useState(undefined);
  const [tecladoActivo, setTecladoActivo] = useState(false);

  const handleMouseMove = (event) => {
    const mouseX = event.clientX;
    const mouseY = event.clientY;
    mouseTrackerRef.current = { x: mouseX, y: mouseY };
  };
  
  useEffect(() => {
    javascriptGenerator['show_map'] = initMapViewerBlock.javascript;
    pythonGenerator['show_map'] = initMapViewerBlock.python;

    const workspace = Blockly.inject("blocklyDiv", {
      toolbox: toolbox,
      // Sonidos e íconos de Blockly: los sirvo desde public/media (copiados de
      // node_modules/blockly/media) para no depender de un servidor externo.
      // Antes Blockly los pedía al link por defecto y, cuando no cargaban, tiraba
      // "NotSupportedError: Failed to load because no supported source was found".
      media: `${process.env.PUBLIC_URL || ""}/media/`,
      // Para volver a usar el link de Blockly: comentar la línea de arriba y
      // descomentar esta. Después se puede borrar la carpeta public/media.
      // media: "https://blockly-demo.appspot.com/static/media/",
      zoom: {
        controls: true,
      },
    });

    if (NAVEGACION_TECLADO_HABILITADA) {
      if (!navigationController) {
        navigationController = new NavigationController();
        navigationController.init();
      }
      navigationController.addWorkspace(workspace);
    }

    //TODO: falta hacer el remove del event en algun lado por ahí
    document.addEventListener("mousemove", handleMouseMove);

    BlocksService.initBlocks(useFrontRef, loadingExampleRef);

    workspace.registerButtonCallback(
      "createVariableCallbackKey",
      handleCreateVariableClick
    );

    workspace.registerToolboxCategoryCallback(
      "VariablesCategory",
      BlocksService.onRefreshFlyout.bind(BlocksService)
    );

    workspace.addChangeListener(function (event) {
      onBlocksChange(event);
      if (event.type === "click" && event.targetType === "block") {
        var clickedBlockId = event.blockId; // Recupero el ID del bloque sobre el que se hizo clic
        var clickedBlock = workspace.getBlockById(clickedBlockId); // Recupero más información sobre el bloque que se clickeó
        // A partir del type del bloque obtengo la información a mostrar en el modal
        const block = blocksInfo.find(
          (block) => block.blockType === clickedBlock.type
        );
        if (block) {
          setOpenBlockInfoModal((prev) => !prev);
          setBlock(block);

          const workspaceDiv = document.getElementById("blocklyDiv");
          const workspaceRect = workspaceDiv.getBoundingClientRect();

          const relativeX = mouseTrackerRef.current.x - workspaceRect.left;
          const relativeY = mouseTrackerRef.current.y - workspaceRect.top;

          // Seteo la posición del mouse para saber donde abrir el modal
          setMouseClickPosition({ x: relativeX, y: relativeY });
        }
      } else if (event.targetType !== "block") {
        setOpenBlockInfoModal(false);
      }
    });

    //TODO: Hace falta tener esto si tenemos los ejemplos?
    // setear la primera vez para que cargue el workspace predeterminado
    setShouldLoadDefaultWorkspace(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // efecto para cargar el workspace predeterminado una sóla vez.
  // TODO: hacerlo de una mejor manera, en donde corresponda, esperando que cargue
  // el csv default por completo y terminen de cargarse las variables de csv también.
  useEffect(() => {
    if (shouldLoadDefaultWorkspace && !isLoading) {
      BlocksService.loadDefaultWorkspace(false);
      setShouldLoadDefaultWorkspace(false);
    }
  }, [isLoading]);

  // Sincroniza el botón con el modo teclado (también se activa con
  // Ctrl+Shift+K) y lo apaga si el editor no está visible: los atajos de
  // Blockly son globales y, si no, una letra tipeada en otra pestaña
  // (Desafíos, Estadísticas) movería bloques del editor oculto.
  useEffect(() => {
    const sincronizar = () => {
      const ws = Blockly.getMainWorkspace();
      setTecladoActivo(!!(ws && ws.keyboardAccessibilityMode));
    };
    const apagarSiOculto = () => {
      const ws = Blockly.getMainWorkspace();
      const div = document.getElementById("blocklyDiv");
      if (ws && ws.keyboardAccessibilityMode && div && div.offsetParent === null) {
        navigationController.disable(ws);
        setTecladoActivo(false);
      }
    };
    document.addEventListener("keyup", sincronizar);
    document.addEventListener("keydown", apagarSiOculto, true);
    return () => {
      document.removeEventListener("keyup", sincronizar);
      document.removeEventListener("keydown", apagarSiOculto, true);
    };
  }, []);

  const toggleTeclado = () => {
    const ws = Blockly.getMainWorkspace();
    if (!ws || !navigationController) return;
    if (ws.keyboardAccessibilityMode) {
      navigationController.disable(ws);
    } else {
      navigationController.enable(ws);
    }
    setTecladoActivo(!!ws.keyboardAccessibilityMode);
  };

  // TODO: refactorizar los mensajes para no repetir código.
  const handleCreateVariableClick = () => {
    const result = BlocksService.onCreateVariableClick();

    if (result) {
      // cualquier mensaje de error no vacío
      setErrorAlertText(result);
      setTimeout(() => setErrorAlertText(""), 3000);
    } else {
      // resultado vacío → éxito
      setSuccessAlertText(
        "La variable se creó correctamente. Selecciónela desde el 'set/get'."
      );
      setTimeout(() => setSuccessAlertText(""), 3000);
      setErrorAlertText("");
      setWarningAlertText("");
    }
  };


  const onBlocksChange = (event) => {
    const workspace = Blockly.getMainWorkspace();

    useFrontRef.current = true;
    const frontendCode = pythonGenerator.workspaceToCode(workspace);

    useFrontRef.current = false;
    const backendCode = pythonGenerator.workspaceToCode(workspace);

    updateCode(frontendCode, backendCode);
  };

  return (
    <div className="blocks-editor-container">
      <h2 className="visually-hidden">Editor de bloques</h2>
      <div
        className="workspace-buttons-container"
        role="group"
        aria-label="Archivos y ejemplos del editor de bloques"
      >
        <CsvUploader isLoading={isLoading} setIsLoading={setIsLoading} />
        <ExamplesDropdown
          loadingExampleRef={loadingExampleRef}
          isLoading={isLoading}
        />
        <WorkspaceJsonUploader isLoading={isLoading} setIsLoading={setIsLoading} />
      </div>
      {NAVEGACION_TECLADO_HABILITADA && (
      <div className="keyboard-nav-bar">
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          aria-pressed={tecladoActivo}
          aria-describedby="keyboard-nav-help"
          onClick={toggleTeclado}
        >
          Navegar bloques con teclado
        </button>
        <span className="keyboard-nav-state" role="status">
          {tecladoActivo
            ? "Activado: presioná T para ir a la caja de bloques."
            : ""}
        </span>
        <details className="keyboard-nav-help" id="keyboard-nav-help">
          <summary>Atajos de teclado</summary>
          <dl className="keyboard-nav-list">
            {ATAJOS_TECLADO.map(([tecla, accion]) => (
              <div key={tecla} className="keyboard-nav-item">
                <dt>
                  <kbd>{tecla}</kbd>
                </dt>
                <dd>{accion}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
      )}
      <div
        id="blocklyDiv"
        role="region"
        aria-label="Área de trabajo de bloques. El código Python generado se muestra en el panel Código Python."
        style={{ height: "50vh", width: "99.5%" }}
      ></div>
      {openBlockInfoModal && (
        <BlockInfoModal
          {...block}
          mouseClickPosition={mouseClickPosition}
          onClose={() => setOpenBlockInfoModal(false)}
        />
      )}
      {errorAlertText && errorAlertText !== "" && (
        <ErrorAlert errorAlertText={errorAlertText} />
      )}
      {successAlertText && successAlertText !== "" && (
        <SuccessAlert successAlertText={successAlertText} />
      )}
      {warningAlertText && warningAlertText !== "" && (
        <WarningAlert warningAlertText={warningAlertText} />
      )}
    </div>
  );
};

export default BlocksEditor;
