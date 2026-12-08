import { useEffect, useState, useCallback } from "react";
import "./App.css";
import BlocksEditor from "./components/blocksEditor/BlocksEditor";
import PythonEditor from "./components/pythonEditor/PythonEditor";
import WelcomeModal from "./components/welcomeModal/WelcomeModal";
import OutputConsole from "./components/outputConsole/OutputConsole";
import ChallengesSection from "./components/challenges/ChallengesSection";
import ChallengeModal from "./components/challenges/ChallengeModal";
import TeacherDashboard from "./components/teacher/TeacherDashboard";
import AdminDashboard from "./components/admin/AdminDashboard";
import StatsDashboard from "./components/stats/StatsDashboard";
import {
  loadChallengeCsvClientSide,
} from "./components/challenges/challengesCsvUploader";
import { useAuth } from "./auth/AuthContext";
import AuthPage from "./auth/AuthPage";
import ProfileModal from "./auth/ProfileModal";
import PythonToBlocksModal from "./components/blocksEditor/PythonToBlocksModal";
import Blockly from "blockly";
import { handleTabListKeyDown } from "./accesibilidad/tabs";

function App() {
  const API_URL = process.env.REACT_APP_API_URL;

  const { user, isAuthenticated, bootstrapping, logout } = useAuth();

  const [frontendCode, setFrontendCode] = useState("");
  const [backendCode, setBackendCode] = useState("");
  const [backendResponse, setBackendResponse] = useState({});
  // Para usuarios autenticados: key por id. Para invitados: key genérica.
  const tutorialSeenKey = user ? `tutorial_seen_${user.id}` : "tutorial_seen_guest";
  const [showInitialInstructionsAlert, setShowInitialInstructionsAlert] =
    useState(false);

  // Mostrar tutorial automáticamente solo si nunca lo vio (por usuario o como invitado).
  // Se ejecuta cuando cambia tutorialSeenKey, es decir al cargar o al autenticarse.
  useEffect(() => {
    if (bootstrapping) return;
    try {
      if (!localStorage.getItem(tutorialSeenKey)) {
        setShowInitialInstructionsAlert(true);
      }
    } catch (_) {
      setShowInitialInstructionsAlert(true);
    }
  }, [tutorialSeenKey, bootstrapping]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("editor");

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showPy2Blocks, setShowPy2Blocks] = useState(false);

  const [activeChallenge, setActiveChallenge] = useState(null);
  const [challengeCsvStatus, setChallengeCsvStatus] = useState("idle");
  const [challengeCsvError, setChallengeCsvError] = useState("");

  const [completedIds, setCompletedIds] = useState([]);
  const [totalPoints, setTotalPoints] = useState(0);

  const fetchHealthCheck = async () => {
    try {
      const response = await fetch(API_URL + "/healthCheck", { timeout: 5000 });
      if (response.ok) {
        console.log("Health Check successful");
      } else {
        console.error("Health Check failed");
      }
    } catch (error) {
      console.error("Error during Health Check:", error);
    }
  };

  useEffect(() => {
    fetchHealthCheck();
    const intervalId = setInterval(fetchHealthCheck, 180000);
    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setCompletedIds([]);
      setTotalPoints(0);
      setActiveChallenge(null);
      setActiveTab((prev) =>
        prev === "challenges" ||
        prev === "teacher" ||
        prev === "admin" ||
        prev === "stats"
          ? "editor"
          : prev
      );
      return;
    }
    // Recién autenticado: si el usuario venía de la pantalla de login
    // (activeTab === "auth"), lo enviamos a un tab sensato según su rol.
    // Sin esto, el panel "auth" deja de renderizarse al pasar isAuthenticated
    // a true y la pantalla queda en blanco hasta que el usuario clickea un tab.
    setActiveTab((prev) => {
      if (prev !== "auth") return prev;
      if (user && user.role === "admin") return "admin";
      if (user && user.role === "docente") return "teacher";
      return "challenges";
    });
  }, [isAuthenticated, user]);

  const updateCode = (frontendCode, backendCode) => {
    setFrontendCode(frontendCode);
    setBackendCode(backendCode);
  };

  const handleCloseInitialAlert = () => {
    setShowInitialInstructionsAlert(false);
    if (tutorialSeenKey) {
      try { localStorage.setItem(tutorialSeenKey, "1"); } catch (_) {}
    }
  };
  const handleOpenInitialAlert = () => setShowInitialInstructionsAlert(true);

  const handleStartChallenge = useCallback(
    async (challenge) => {
      if (!challenge) return;

      setActiveChallenge(challenge);
      setChallengeCsvStatus("loading");
      setChallengeCsvError("");
      // Consola limpia: no debe quedar la salida de un desafío anterior.
      setBackendResponse({});
      setActiveTab("editor");

      // Timing oculto: registramos el momento exacto en que el alumno
      // hizo click en "Comenzar". Se persiste en localStorage para que
      // sobreviva al cierre del modal (wall clock sigue corriendo).
      // Sólo se setea si no existe ya un start para este desafío,
      // así un reopen del modal no resetea el contador.
      try {
        const key = `challenge_start_${challenge.id}`;
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, new Date().toISOString());
        }
      } catch (_) {
        // localStorage puede fallar en modo privado; no es crítico.
      }

      try {
        // Flujo no-persist: descargamos el CSV al cliente y lo registramos
        // como inline en el BlocksService. /runPythonCode lo recibe en el
        // body de cada ejecución, sin escribir a la tabla csv_data.
        await loadChallengeCsvClientSide(API_URL, challenge);
        setChallengeCsvStatus("ready");
      } catch (e) {
        setChallengeCsvStatus("error");
        setChallengeCsvError((e && e.message) || "Error desconocido");
      }
    },
    [API_URL]
  );

  const handleCloseChallenge = () => {
    setActiveChallenge(null);
    setChallengeCsvStatus("idle");
    setChallengeCsvError("");
    // Al cerrar un desafío se limpia la consola para que su salida no
    // quede a la vista ni se confunda con la del próximo desafío.
    setBackendResponse({});
  };

  const handleMarkCompleted = (challengeId, pointsEarned = 0) => {
    setCompletedIds((prev) =>
      prev.includes(challengeId) ? prev : [...prev, challengeId]
    );
    if (pointsEarned > 0) {
      setTotalPoints((prev) => prev + pointsEarned);
    }
  };


  
  // Para evitar que desaparezca el editor cuando cambia de pestaña / inicia sesión / empieza un desafío.
  useEffect(() => {
    if (activeTab === "editor") {
      setTimeout(() => {
        try { Blockly.svgResize(Blockly.getMainWorkspace()); } catch (e) {}
      }, 200);
    }
  }, [activeTab]);



  if (bootstrapping) {
    return (
      <div className="app-bootstrapping" role="status" aria-live="polite">
        <p>Cargando...</p>
      </div>
    );
  }

  const isTeacher = user && user.role === "docente";
  const isAdmin = user && user.role === "admin";

  const showAuthOverlay = activeTab === "auth" && !isAuthenticated;

  // Props ARIA de cada pestaña (WAI-ARIA Tabs Pattern). Sólo la pestaña
  // seleccionada entra en el orden de Tab; entre pestañas se navega con
  // las flechas (ver handleTabListKeyDown). Si no hay ninguna seleccionada
  // (pantalla de login), "Editor" queda alcanzable.
  const TAB_IDS = ["editor", "challenges", "teacher", "admin", "stats"];
  const hayTabSeleccionada = TAB_IDS.includes(activeTab);
  const tabProps = (id) => ({
    role: "tab",
    id: `tab-${id}`,
    "aria-selected": activeTab === id,
    "aria-controls": `panel-${id}`,
    tabIndex: activeTab === id || (!hayTabSeleccionada && id === "editor") ? 0 : -1,
    className: "app-tab " + (activeTab === id ? "active" : ""),
  });
  const panelProps = (id) => ({
    role: "tabpanel",
    id: `panel-${id}`,
    "aria-labelledby": `tab-${id}`,
  });

  return (
    <div className="app-container">
      <a className="skip-link" href="#contenido-principal">
        Saltar al contenido principal
      </a>
      {showInitialInstructionsAlert && (
        <WelcomeModal handleCloseInitialAlert={handleCloseInitialAlert} />
      )}

      <header className="app-entire-title">
        <button
          className="btn btn-primary tutorial-button"
          onClick={handleOpenInitialAlert}
          aria-haspopup="dialog"
        >
          Ver tutorial
        </button>
        <h1 className="title-container">
          <span className="title">Pandalyze: </span>
          <span className="subtitle">
            aprender Ciencia de Datos con programación en bloques
          </span>
        </h1>
        <div className="app-user-box" role="group" aria-label="Cuenta">
          {isAuthenticated ? (
            <>
              <span className="app-user-email">{user && user.email}</span>
              <span className="app-user-role">
                <span className="visually-hidden">Rol: </span>
                {isAdmin ? "Admin" : isTeacher ? "Docente" : "Alumno"}
              </span>
              <button
                className="btn btn-outline-primary btn-sm"
                onClick={() => setShowProfileModal(true)}
                aria-haspopup="dialog"
              >
                Mi perfil
              </button>
              <button
                className="btn btn-outline-secondary btn-sm"
                onClick={logout}
              >
                Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <span className="app-user-role">
                <span className="visually-hidden">Rol: </span>
                Invitado
              </span>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setActiveTab("auth")}
              >
                Iniciar sesión
              </button>
            </>
          )}
        </div>
      </header>

      <nav aria-label="Secciones de Pandalyze">
      {/* El foco lo reciben las pestañas; el tablist sólo delega las flechas. */}
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
      <div
        className="app-tabs"
        role="tablist"
        aria-label="Secciones"
        onKeyDown={handleTabListKeyDown}
      >
        <button {...tabProps("editor")} onClick={() => setActiveTab("editor")}>
          Editor
        </button>
        <button
          {...tabProps("challenges")}
          onClick={() => {
            if (!isAuthenticated) {
              setActiveTab("auth");
              return;
            }
            setActiveTab("challenges");
          }}
          title={!isAuthenticated ? "Iniciá sesión para acceder" : undefined}
        >
          Desafíos
          {!isAuthenticated && (
            <span className="app-tab-lock">
              <span aria-hidden="true">🔒</span>
              <span className="visually-hidden"> (requiere iniciar sesión)</span>
            </span>
          )}
          {isAuthenticated && !isTeacher && !isAdmin && completedIds.length > 0 && (
            <span className="app-tab-badge">
              {completedIds.length}
              <span className="visually-hidden"> completados</span>
            </span>
          )}
        </button>
        {isTeacher && (
          <button
            {...tabProps("teacher")}
            onClick={() => setActiveTab("teacher")}
          >
            Mis comisiones
          </button>
        )}
        {isAdmin && (
          <button
            {...tabProps("admin")}
            onClick={() => setActiveTab("admin")}
          >
            Admin
          </button>
        )}
        {(isTeacher || isAdmin) && (
          <button
            {...tabProps("stats")}
            onClick={() => setActiveTab("stats")}
          >
            Estadísticas
          </button>
        )}
      </div>
      </nav>

      <main id="contenido-principal" tabIndex={-1}>
      <div
        {...panelProps("editor")}
        className={
          "app-tab-panel " + (activeTab === "editor" ? "active" : "inactive")
        }
        hidden={activeTab !== "editor"}
      >
        <div className="editors-flex-container">
          <BlocksEditor
            updateCode={updateCode}
            isLoading={isLoading}
            setIsLoading={setIsLoading}
          />
          <PythonEditor
            isLoading={isLoading}
            frontendCode={frontendCode}
            backendCode={backendCode}
            setBackendResponse={setBackendResponse}
            isTeacher={isTeacher}
            onOpenPy2Blocks={() => setShowPy2Blocks(true)}
          />
        </div>
        <OutputConsole backendResponse={backendResponse} />
      </div>

      {activeTab === "challenges" && isAuthenticated && (
        <div {...panelProps("challenges")} className="app-tab-panel active">
          <ChallengesSection
            apiUrl={API_URL}
            activeChallenge={activeChallenge}
            onStartChallenge={handleStartChallenge}
            completedIds={completedIds}
            setCompletedIds={setCompletedIds}
            totalPoints={totalPoints}
            setTotalPoints={setTotalPoints}
          />
        </div>
      )}

      {activeTab === "teacher" && isTeacher && (
        <div {...panelProps("teacher")} className="app-tab-panel active">
          <TeacherDashboard apiUrl={API_URL} />
        </div>
      )}

      {activeTab === "admin" && isAdmin && (
        <div {...panelProps("admin")} className="app-tab-panel active">
          <AdminDashboard apiUrl={API_URL} />
        </div>
      )}

      {activeTab === "stats" && (isTeacher || isAdmin) && (
        <div {...panelProps("stats")} className="app-tab-panel active">
          <StatsDashboard apiUrl={API_URL} isAdmin={isAdmin} />
        </div>
      )}

      {showAuthOverlay && (
        <div className="app-tab-panel active">
          <AuthPage onCancel={() => setActiveTab("editor")} />
        </div>
      )}
      </main>

      {showProfileModal && (
        <ProfileModal onClose={() => setShowProfileModal(false)} />
      )}

      {showPy2Blocks && isTeacher && (
        <PythonToBlocksModal onClose={() => setShowPy2Blocks(false)} />
      )}

      {activeChallenge && (
        <ChallengeModal
          apiUrl={API_URL}
          challenge={activeChallenge}
          backendResponse={backendResponse}
          backendCode={backendCode}
          csvStatus={challengeCsvStatus}
          csvError={challengeCsvError}
          onClose={handleCloseChallenge}
          onMarkCompleted={handleMarkCompleted}
          isStaff={isTeacher || isAdmin}
        />
      )}
    </div>
  );
}

export default App;
