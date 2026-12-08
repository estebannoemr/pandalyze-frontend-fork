import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import "./AuthPage.css";

/**
 * Pantalla de autenticación.
 *
 * Maneja cuatro modos en el mismo componente para no fragmentar la UX:
 *   - "login":    iniciar sesión
 *   - "register": crear cuenta nueva (alumno)
 *   - "forgot":   pedir email de recuperación
 *   - "reset":    setear nueva contraseña con un token recibido por mail
 *
 * Si la URL contiene ?token=..., entramos directamente en modo "reset".
 */
export default function AuthPage({ onCancel }) {
  const {
    login,
    register,
    forgotPassword,
    resetPassword,
    authError,
  } = useAuth();

  // Si llegan con ?token=... en la URL los enviamos directo a modo "reset".
  const initialMode = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("token")) return "reset";
    } catch (_) {}
    return "login";
  })();

  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [classCode, setClassCode] = useState("");
  const [resetToken, setResetToken] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("token") || "";
    } catch (_) {
      return "";
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const titleRef = useRef(null);

  // Al abrir la pantalla, el foco va al título para que el lector de
  // pantalla anuncie dónde está el usuario (y Tab siga desde ahí).
  useEffect(() => {
    if (titleRef.current) titleRef.current.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    // Limpio el query string después de leer el token para que no quede
    // visible en la barra de direcciones tras el reset.
    if (mode === "reset" && resetToken) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("token");
        window.history.replaceState({}, "", url.toString());
      } catch (_) {}
    }
  }, [mode, resetToken]);

  const switchMode = (m) => {
    setMode(m);
    setLocalError("");
    setInfoMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    setInfoMessage("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email.trim().toLowerCase(), password);
      } else if (mode === "register") {
        await register({
          email: email.trim().toLowerCase(),
          password,
          classCode: classCode.trim().toUpperCase(),
        });
      } else if (mode === "forgot") {
        const res = await forgotPassword(email);
        setInfoMessage(
          (res && res.message) ||
            "Si el email existe, te llegar\u00e1 un enlace en breve."
        );
      } else if (mode === "reset") {
        await resetPassword(resetToken.trim(), password);
        setInfoMessage(
          "Contrase\u00f1a actualizada. Ya pod\u00e9s iniciar sesi\u00f3n con la nueva."
        );
        setPassword("");
        setMode("login");
      }
    } catch (err) {
      setLocalError(err.message || "Error inesperado");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-page" aria-labelledby="auth-title">
      <div className="auth-card">
        <h2 className="auth-title" id="auth-title" tabIndex={-1} ref={titleRef}>
          {mode === "register"
            ? "Crear cuenta en Pandalyze"
            : mode === "forgot" || mode === "reset"
            ? "Recuperar contrase\u00f1a"
            : "Iniciar sesi\u00f3n en Pandalyze"}
        </h2>
        <p className="auth-subtitle" id="auth-subtitle">
          {mode === "forgot"
            ? "Te enviamos un enlace para que puedas restablecer tu contrase\u00f1a."
            : mode === "reset"
            ? "Ingres\u00e1 una nueva contrase\u00f1a para tu cuenta."
            : "Iniciá sesión para acceder a los desafíos y guardar tu progreso."}
        </p>

        {mode !== "forgot" && mode !== "reset" && (
          <div className="auth-tabs" role="group" aria-label="¿Qué querés hacer?">
            <button
              type="button"
              className={"auth-tab " + (mode === "login" ? "active" : "")}
              aria-pressed={mode === "login"}
              onClick={() => switchMode("login")}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              className={"auth-tab " + (mode === "register" ? "active" : "")}
              aria-pressed={mode === "register"}
              onClick={() => switchMode("register")}
            >
              Crear cuenta
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="auth-form"
          aria-labelledby="auth-title"
          aria-describedby="auth-subtitle"
          aria-busy={submitting}
        >
          {(mode === "login" ||
            mode === "register" ||
            mode === "forgot") && (
            <label>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </label>
          )}

          {mode === "reset" && (
            <label>
              {"Token de recuperaci\u00f3n"}
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder={"Peg\u00e1 el token recibido por mail"}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
          )}

          {(mode === "login" ||
            mode === "register" ||
            mode === "reset") && (
            <label>
              {mode === "reset" ? "Nueva contrase\u00f1a" : "Contraseña"}
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={
                  mode === "login"
                    ? "current-password"
                    : "new-password"
                }
                aria-describedby={mode !== "login" ? "auth-pass-hint" : undefined}
              />
              {mode !== "login" && (
                <span className="auth-hint" id="auth-pass-hint">
                  {"M\u00ednimo 6 caracteres."}
                </span>
              )}
            </label>
          )}

          {mode === "register" && (
            <label>
              Código de comisión <span className="auth-optional">(opcional)</span>
              <input
                type="text"
                maxLength={16}
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                placeholder="Si tu docente te dio uno"
                autoComplete="off"
              />
            </label>
          )}

          {/* Regiones vivas siempre montadas: el lector anuncia el mensaje
              apenas aparece, sin que el usuario tenga que buscarlo. */}
          <div role="alert">
            {(localError || authError) && (
              <div className="auth-error">{localError || authError}</div>
            )}
          </div>

          <div role="status">
            {infoMessage && <div className="auth-info">{infoMessage}</div>}
          </div>

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={submitting}
          >
            {submitting
              ? "Procesando..."
              : mode === "login"
              ? "Iniciar sesión"
              : mode === "register"
              ? "Crear cuenta"
              : mode === "forgot"
              ? "Enviarme el enlace"
              : "Cambiar contrase\u00f1a"}
          </button>

          {mode === "login" && (
            <button
              type="button"
              className="auth-link"
              onClick={() => switchMode("forgot")}
            >
              {"\u00bfOlvidaste tu contrase\u00f1a?"}
            </button>
          )}
          {(mode === "forgot" || mode === "reset") && (
            <button
              type="button"
              className="auth-link"
              onClick={() => switchMode("login")}
            >
              {"Volver a iniciar sesi\u00f3n"}
            </button>
          )}

          {typeof onCancel === "function" && (
            <button
              type="button"
              className="btn btn-outline-secondary auth-cancel"
              onClick={onCancel}
            >
              Seguir como invitado
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
