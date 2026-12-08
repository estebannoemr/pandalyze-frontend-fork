import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  validateChallenge,
  getChallengeSolution,
} from "./challengesApi";
import { authFetch } from "../../auth/authFetch";
import { formatText } from "./formatText";

const DIFFICULTY_LABELS = {
  basico: "Básico",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
};

// Helpers de timing oculto. start_time se fija cuando el alumno hace click
// en "Comenzar" (en App.js). active_seconds se acumula a cada unmount del
// modal, así si el alumno cierra y vuelve a abrir el contador no se pierde.
const readStartTime = (challengeId) => {
  try {
    return localStorage.getItem(`challenge_start_${challengeId}`) || null;
  } catch (_) {
    return null;
  }
};

const readActiveSeconds = (challengeId) => {
  try {
    const raw = localStorage.getItem(`challenge_active_${challengeId}`);
    const n = parseInt(raw || "0", 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch (_) {
    return 0;
  }
};

const writeActiveSeconds = (challengeId, value) => {
  try {
    localStorage.setItem(
      `challenge_active_${challengeId}`,
      String(Math.max(0, Math.floor(value)))
    );
  } catch (_) {
    // localStorage puede no estar disponible; no bloquea la experiencia.
  }
};

const clearTimingStorage = (challengeId) => {
  try {
    localStorage.removeItem(`challenge_start_${challengeId}`);
    localStorage.removeItem(`challenge_active_${challengeId}`);
  } catch (_) {
    // ignore
  }
};

// Modal flotante que acompaña al usuario mientras resuelve un desafío.
// No tapa el editor: se posiciona en la esquina inferior derecha y es
// minimizable para no obstaculizar el área de bloques.
const ChallengeModal = ({
  apiUrl,
  challenge,
  backendResponse,
  backendCode, // código Python generado por los bloques del alumno
  csvStatus, // "loading" | "ready" | "error"
  csvError,
  onClose,
  onMarkCompleted,
  isStaff = false, // docente/admin: ve la solución de referencia sin condiciones
}) => {
  const [attempts, setAttempts] = useState(0);
  const [phase, setPhase] = useState("idle"); // idle | validating | passed | failed
  const [showHint, setShowHint] = useState(false);
  const [showTheory, setShowTheory] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [solutionCode, setSolutionCode] = useState("");
  const [result, setResult] = useState(null);
  const [lastVerifiedOutput, setLastVerifiedOutput] = useState(null);
  const [minimized, setMinimized] = useState(false);

  // Foco: al abrir el desafío el foco va al panel (el botón "Comenzar"
  // desaparece al cambiar de pestaña); al minimizar/expandir, al botón
  // que reemplaza al que se acaba de usar.
  const panelRef = useRef(null);
  const minimizeBtnRef = useRef(null);
  const expandBtnRef = useRef(null);
  const montadoRef = useRef(false);
  useEffect(() => {
    if (!montadoRef.current) {
      montadoRef.current = true;
      if (panelRef.current) panelRef.current.focus({ preventScroll: true });
      return;
    }
    const destino = minimized ? expandBtnRef.current : minimizeBtnRef.current;
    if (destino) destino.focus();
  }, [minimized]);

  // Countdown visible para desafíos contrarreloj. Sólo se activa si el
  // desafío trae ``time_limit_seconds``. El reloj arranca en cuanto el
  // CSV está listo y se detiene al aprobar / cerrar / agotarse.
  const timeLimit = challenge?.time_limit_seconds || 0;
  const [secondsLeft, setSecondsLeft] = useState(timeLimit);
  const [timeUp, setTimeUp] = useState(false);

  // Tracking de tiempo activo: cada vez que el modal se monta para un
  // desafío guardamos el instante para acumular al desmontarse.
  const sessionStartRef = useRef(null);
  const challengeIdRef = useRef(challenge?.id || null);

  // Resetear estado cuando cambia el desafío
  useEffect(() => {
    setAttempts(0);
    setPhase("idle");
    setShowHint(false);
    setShowTheory(false);
    setShowSolution(false);
    setSolutionCode("");
    setResult(null);
    setLastVerifiedOutput(null);
    setSecondsLeft(challenge?.time_limit_seconds || 0);
    setTimeUp(false);
  }, [challenge?.id]);

  // Countdown: arranca cuando el CSV está listo y el desafío tiene tope.
  // Se detiene al aprobar, al rendirse (showSolution) o al agotarse.
  useEffect(() => {
    if (!timeLimit) return;
    if (csvStatus !== "ready") return;
    if (phase === "passed" || timeUp || showSolution) return;
    if (secondsLeft <= 0) {
      setTimeUp(true);
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(id);
          setTimeUp(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timeLimit, csvStatus, phase, showSolution, timeUp, secondsLeft]);

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  };

  const timerClass = (() => {
    if (!timeLimit) return "";
    if (timeUp) return "challenge-timer expired";
    if (secondsLeft <= 10) return "challenge-timer danger";
    if (secondsLeft / timeLimit < 0.3) return "challenge-timer warning";
    return "challenge-timer";
  })();

  // Avisos de tiempo para lectores de pantalla: el reloj visible no se
  // anuncia cada segundo (sería invasivo), sólo en estos momentos.
  const textoAvisoTiempo = !timeLimit
    ? ""
    : timeUp
    ? "Se acabó el tiempo."
    : secondsLeft !== timeLimit && [60, 30, 10].includes(secondsLeft)
    ? `Quedan ${secondsLeft} segundos.`
    : "";
  const avisoTiempo = (
    <span className="visually-hidden" aria-live="assertive" aria-atomic="true">
      {textoAvisoTiempo}
    </span>
  );

  // Acumular active_seconds al desmontar/cambiar de desafío.
  useEffect(() => {
    const cid = challenge?.id;
    challengeIdRef.current = cid;
    sessionStartRef.current = Date.now();
    return () => {
      if (cid == null || sessionStartRef.current == null) return;
      const elapsed = Math.max(
        0,
        Math.floor((Date.now() - sessionStartRef.current) / 1000)
      );
      if (elapsed > 0) {
        writeActiveSeconds(cid, readActiveSeconds(cid) + elapsed);
      }
      sessionStartRef.current = null;
    };
  }, [challenge?.id]);

  // Output actualmente visible en la consola (para habilitar "Verificar")
  const currentOutput = useMemo(() => {
    if (!backendResponse) return null;
    if (backendResponse.codeExecutionError) return null;
    const raw = backendResponse.output;
    if (typeof raw !== "string") return null;
    return raw;
  }, [backendResponse]);

  const hasNewOutput =
    currentOutput !== null && currentOutput !== lastVerifiedOutput;

  const csvReady = csvStatus === "ready";
  const canVerify =
    csvReady && hasNewOutput && phase !== "validating" && !timeUp;
  const motivoNoVerificar = timeUp
    ? "Se acabó el tiempo."
    : !csvReady
    ? "Esperá a que cargue el dataset."
    : !hasNewOutput
    ? "Para verificar, ejecutá el código con \"Ejecutar código\"."
    : "";

  // Descarga autenticada del CSV (el endpoint requiere JWT).
  const handleDownloadCsv = useCallback(async () => {
    if (!challenge) return;
    try {
      const res = await authFetch(
        `${apiUrl}/challenges/${challenge.id}/download`
      );
      if (!res.ok) throw new Error("Error al descargar");
      const text = await res.text();
      // BOM + contenido para que Excel y otros programas lean UTF-8 con tildes
      const blob = new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = challenge.csv_filename || `challenge_${challenge.id}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Error descargando CSV del desafío:", e);
    }
  }, [apiUrl, challenge]);

  const handleVerify = async () => {
    if (!canVerify || !challenge) return;
    setPhase("validating");
    // Snapshot de timing al momento de verificar.
    const startTime = readStartTime(challenge.id);
    const storedActive = readActiveSeconds(challenge.id);
    const sessionElapsed =
      sessionStartRef.current != null
        ? Math.max(0, Math.floor((Date.now() - sessionStartRef.current) / 1000))
        : 0;
    const activeSeconds = storedActive + sessionElapsed;
    try {
      const response = await validateChallenge(
        apiUrl,
        challenge.id,
        currentOutput || "",
        { startTime, activeSeconds, userCode: backendCode || "" }
      );
      setResult(response);
      setLastVerifiedOutput(currentOutput);
      setAttempts((a) => a + 1);
      if (response.passed) {
        setPhase("passed");
        // Al aprobar, limpiamos los contadores: un futuro reintento
        // (si se permitiera) empezaría de cero.
        clearTimingStorage(challenge.id);
        sessionStartRef.current = null;
        // En vista previa (docente/admin) el intento no se registra ni
        // suma puntos, así que tampoco se marca como completado.
        if (!response.preview && typeof onMarkCompleted === "function") {
          onMarkCompleted(challenge.id, response.points_earned || 0, response.first_try);
        }
      } else {
        setPhase("failed");
      }
    } catch (e) {
      setResult({
        passed: false,
        message: "No pudimos verificar tu respuesta.",
        feedback:
          "Ocurrió un problema al comunicarnos con el servidor. Volvé a intentar en unos segundos.",
        suggestion: null,
      });
      setPhase("failed");
    }
  };

  const handleRevealSolution = async () => {
    if (!challenge) return;
    try {
      const response = await getChallengeSolution(apiUrl, challenge.id);
      setSolutionCode(response?.solution_description || "");
      setShowSolution(true);
    } catch (e) {
      setSolutionCode("No se pudo obtener la solución en este momento.");
      setShowSolution(true);
    }
  };

  if (!challenge) return null;

  // Si está minimizado sólo mostramos la cabecera
  if (minimized) {
    return (
      <div
        className="challenge-modal minimized"
        role="dialog"
        aria-modal="false"
        aria-labelledby="challenge-modal-title"
        ref={panelRef}
        tabIndex={-1}
      >
        <div className="challenge-modal-header">
          <h2 className="challenge-modal-title" id="challenge-modal-title">
            <span aria-hidden="true">🏆 </span>
            <span className="visually-hidden">Desafío en curso: </span>
            {challenge.title}
          </h2>
          {timeLimit > 0 && (
            <span className={timerClass} title="Tiempo restante" role="timer">
              <span aria-hidden="true">⏱ </span>
              <span className="visually-hidden">Tiempo restante: </span>
              {formatTime(secondsLeft)}
            </span>
          )}
          {avisoTiempo}
          <div className="challenge-modal-actions">
            <button
              type="button"
              ref={expandBtnRef}
              className="challenge-modal-icon-btn"
              onClick={() => setMinimized(false)}
              title="Expandir"
              aria-label="Expandir desafío"
              aria-expanded="false"
            >
              <span aria-hidden="true">🔼</span>
            </button>
            <button
              type="button"
              className="challenge-modal-icon-btn"
              onClick={onClose}
              title="Cerrar"
              aria-label="Cerrar desafío"
            >
              <span aria-hidden="true">✖</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="challenge-modal"
      role="dialog"
      aria-modal="false"
      aria-labelledby="challenge-modal-title"
      ref={panelRef}
      tabIndex={-1}
    >
      <div className="challenge-modal-header">
        <h2 className="challenge-modal-title" id="challenge-modal-title">
          <span aria-hidden="true">🏆 </span>
          <span className="visually-hidden">Desafío en curso: </span>
          {challenge.title}
        </h2>
        <div className="challenge-modal-header-badges">
          <span
            className={`challenge-difficulty-badge difficulty-${challenge.difficulty}`}
          >
            <span className="visually-hidden">Dificultad: </span>
            {DIFFICULTY_LABELS[challenge.difficulty] || challenge.difficulty}
          </span>
          {timeLimit > 0 && (
            <span className={timerClass} title="Tiempo restante" role="timer">
              <span aria-hidden="true">⏱ </span>
              <span className="visually-hidden">Tiempo restante: </span>
              {formatTime(secondsLeft)}
            </span>
          )}
          {avisoTiempo}
        </div>
        <div className="challenge-modal-actions">
          <button
            type="button"
            ref={minimizeBtnRef}
            className="challenge-modal-icon-btn"
            onClick={() => setMinimized(true)}
            title="Minimizar"
            aria-label="Minimizar desafío"
            aria-expanded="true"
          >
            <span aria-hidden="true">🔽</span>
          </button>
          <button
            type="button"
            className="challenge-modal-icon-btn"
            onClick={onClose}
            title="Cerrar"
            aria-label="Cerrar desafío"
          >
            <span aria-hidden="true">✖</span>
          </button>
        </div>
      </div>

      <div className="challenge-modal-body">
        {/* Banner de "tiempo agotado" para desafíos contrarreloj */}
        {timeLimit > 0 && timeUp && phase !== "passed" && (
          <div className="challenge-modal-result failed" role="alert">
            <div className="challenge-modal-result-title">
              ⏰ Se acabó el tiempo
            </div>
            <div>
              No alcanzaste a verificar dentro del límite de{" "}
              {formatTime(timeLimit)}. Podés cerrar el desafío e intentarlo de
              nuevo cuando quieras, o ver la solución de referencia.
            </div>
          </div>
        )}

        {/* Estado del CSV cargado (región viva: anuncia cuando termina de cargar) */}
        <div className="challenge-modal-section" role="status">
          {csvStatus === "loading" && (
            <div className="challenge-modal-dataset loading">
              ⏳ Cargando dataset <strong>{challenge.csv_filename}</strong>...
            </div>
          )}
          {csvStatus === "ready" && (
            <div className="challenge-modal-dataset">
              ✅ Dataset <strong>{challenge.csv_filename}</strong> cargado y
              disponible.
              Si querés trabajar con él en tu computadora, podés descargarlo haciendo click abajo.
              <div className="challenge-modal-dataset-actions">
                <button
                  className="challenge-modal-download-link"
                  onClick={handleDownloadCsv}
                  title="Descargar el CSV a tu computadora"
                  type="button"
                >
                  ⬇ Descargar CSV
                </button>
                {/* <span className="challenge-modal-dataset-hint">
                  El dataset se sirve desde Google Drive vía el servidor, y se
                  mantiene sólo en tu navegador - no queda guardado en la base.
                </span> */}
              </div>
            </div>
          )}
          {csvStatus === "error" && (
            <div className="challenge-modal-dataset error">
              ❌ No se pudo cargar el dataset.{" "}
              {csvError || "Intentá volver a comenzar el desafío."}
            </div>
          )}
        </div>

        {/* Descripción breve */}
        <div className="challenge-modal-section">
          <p style={{ margin: 0 }}>{formatText(challenge.description)}</p>
        </div>

        {/* Instrucciones */}
        <div className="challenge-modal-section">
          <strong>Instrucciones:</strong>
          <ol className="challenge-modal-instructions">
            {(challenge.instructions || []).map((step, idx) => (
              <li key={idx}>{formatText(step)}</li>
            ))}
          </ol>
        </div>

        {/* Pista */}
        {challenge.hint && (
          <details
            className="challenge-modal-collapsible"
            open={showHint}
            onToggle={(e) => setShowHint(e.target.open)}
          >
            <summary>💡 Pista</summary>
            <p>{formatText(challenge.hint)}</p>
          </details>
        )}

        {/* Teoría */}
        {challenge.theory_url && (
          <details
            className="challenge-modal-collapsible"
            open={showTheory}
            onToggle={(e) => setShowTheory(e.target.open)}
          >
            <summary>📚 Teoría</summary>
            <a
              className="challenge-modal-theory-link"
              href={challenge.theory_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir recurso externo <span aria-hidden="true">↗</span>
              <span className="visually-hidden"> (se abre en otra pestaña)</span>
            </a>
          </details>
        )}

        {/* Resultado: región viva siempre montada para que el lector
            de pantalla anuncie el veredicto de cada verificación. */}
        <div role="status" aria-live="polite">
        {result && (
          <div
            className={`challenge-modal-result ${
              result.passed ? "passed" : "failed"
            }`}
          >
            {/* El título distingue los cuatro resultados que devuelve el
                backend en ``tier``: perfect, correct, suspicious y wrong. */}
            <div className="challenge-modal-result-title">
              {result.passed
                ? `${
                    result.tier === "perfect"
                      ? "🎉 ¡Perfecto! Llegaste a la solución esperada."
                      : "✅ ¡Correcto!"
                  }${
                    result.points_earned ? ` +${result.points_earned} pts` : ""
                  }`
                : result.tier === "suspicious"
                ? "🤔 Acá hay algo raro"
                : "❌ Todavía no es correcto"}
            </div>
            {result.passed && result.tier === "correct" && (
              <div style={{ marginBottom: 6 }}>
                Llegaste por un camino distinto al de la solución de
                referencia. Si querés, comparalo con tu docente.
              </div>
            )}
            {!result.passed && result.tier === "suspicious" && (
              <div style={{ marginBottom: 6 }}>
                La salida coincide, pero tu código no trabaja sobre el
                dataset. Resolvelo con los bloques a partir del CSV.
              </div>
            )}
            {result.feedback && <div>{formatText(result.feedback)}</div>}
            {result.suggestion && !result.passed && (
              <div style={{ marginTop: 6, fontStyle: "italic" }}>
                💡 {formatText(result.suggestion)}
              </div>
            )}
            {result.first_try && result.passed && (
              <div style={{ marginTop: 6 }}>
                ⚡ ¡Lo lograste en el primer intento!
              </div>
            )}
            {result.preview && (
              <div style={{ marginTop: 6, fontStyle: "italic" }}>
                Vista previa de docente: este intento no se registra ni suma
                puntos o emblemas.
              </div>
            )}
          </div>
        )}
        </div>

        {/* Solución (alumno: tras 3 intentos fallidos o al rendirse; docente/admin: siempre) */}
        {(isStaff || attempts >= 3 || showSolution) && (
          <details
            className="challenge-modal-collapsible"
            open={showSolution}
            onToggle={(e) => {
              setShowSolution(e.target.open);
              if (e.target.open && isStaff && !solutionCode) handleRevealSolution();
            }}
          >
            <summary>
              {isStaff ? "🔎 Ver solución de referencia" : "🏳 Ver solución"}
            </summary>
            {!solutionCode ? (
              <p>
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={handleRevealSolution}
                >
                  Mostrar solución de referencia
                </button>
              </p>
            ) : (
              <pre>{solutionCode}</pre>
            )}
          </details>
        )}
      </div>

      <div className="challenge-modal-footer">
        <button
          type="button"
          className="btn btn-success"
          onClick={handleVerify}
          disabled={!canVerify}
          aria-describedby={motivoNoVerificar ? "challenge-verify-hint" : undefined}
        >
          <span aria-hidden="true">✔ </span>Verificar respuesta
        </button>
        {attempts >= 2 && phase !== "passed" && (
          <button
            type="button"
            className="btn btn-outline-warning"
            onClick={handleRevealSolution}
          >
            <span aria-hidden="true">🏳 </span>Rendirse
          </button>
        )}
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
          Cerrar
        </button>
        {/* Antes el motivo estaba sólo en un tooltip (title), que no se
            ve con teclado ni lo leen los lectores de pantalla. */}
        {motivoNoVerificar && (
          <p className="challenge-verify-hint" id="challenge-verify-hint">
            {motivoNoVerificar}
          </p>
        )}
      </div>
    </div>
  );
};

export default ChallengeModal;
