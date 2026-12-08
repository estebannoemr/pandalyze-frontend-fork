import React, { useState } from "react";
import { useAuth } from "./AuthContext";
import useDialog from "../accesibilidad/useDialog";
import "./ProfileModal.css";

/**
 * Modal de edición de perfil para el usuario autenticado.
 *
 * Permite cambiar la contraseña (validando la actual) y, para alumnos,
 * sumarse a una comisión (o dejarla) mediante su código de inscripción.
 *
 * No expone el rol ni el email -> esas son responsabilidad del admin.
 */
export default function ProfileModal({ onClose }) {
  const { user, updateProfile } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [classCode, setClassCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const dialogRef = useDialog({ onClose, active: !!user });

  if (!user) return null;
  const isAlumno = user.role === "alumno";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    const patch = {};
    if (newPassword) {
      patch.new_password = newPassword;
      patch.current_password = currentPassword;
    }
    // Cambio explícito de class_code: solo si el usuario llenó el campo o
    // pidió desasociarse (tipeando "-" o vacío en intencion). Mantenemos
    // el comportamiento simple: si escribió algo, lo mandamos como string
    // (vacío = desasociar).
    if (isAlumno && classCode !== "") {
      patch.class_code = classCode === "-" ? "" : classCode.toUpperCase();
    }
    if (Object.keys(patch).length === 0) {
      setError("No hay cambios para aplicar.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await updateProfile(patch);
      const changed = (res && res.changed) || [];
      const className = (res && res.user && res.user.class_name) || "";
      const teacherName =
        (res && res.user && (res.user.teacher_name || res.user.teacher_email)) || "";
      if (changed.length === 0) {
        setInfo("Sin cambios.");
      } else {
        const messages = changed.map((c) => {
          if (c === "password") return "Actualizaste tu contraseña";
          if ((c === "class_code" || c === "class_id") && patch.class_code === "") {
            return "Te desasociaste de la comisión";
          }
          if (c === "class_code" || c === "class_id") {
            if (className && teacherName) {
              return `Cambiaste a la comisión ${className} de ${teacherName}`;
            }
            if (className) {
              return `Cambiaste a la comisión ${className}`;
            }
            return "Cambiaste de comisión";
          }
          if (c === "teacher_id") return "Actualizaste tu docente";
          return c;
        });
        setInfo(messages.join(". ") + ".");
      }
      // Limpio inputs sensibles después de guardar.
      setCurrentPassword("");
      setNewPassword("");
      setClassCode("");
    } catch (err) {
      setError(err.message || "Error inesperado.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // Click en el fondo = atajo de mouse; con teclado se cierra con Escape
    // (useDialog) o con los botones "Cerrar".
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className="profile-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose && onClose();
      }}
    >
      <div
        className="profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className="profile-modal-header">
          <h2 className="h3" id="profile-modal-title">Mi perfil</h2>
          <button
            type="button"
            className="profile-modal-close"
            onClick={onClose}
            aria-label="Cerrar Mi perfil"
          >
            <span aria-hidden="true">✖</span>
          </button>
        </div>

        <dl className="profile-modal-details">
        <div className="profile-modal-info-row">
          <dt className="profile-modal-label">Email</dt>
          <dd className="profile-modal-value">{user.email}</dd>
        </div>
        <div className="profile-modal-info-row">
          <dt className="profile-modal-label">Rol</dt>
          <dd className="profile-modal-value">{user.role}</dd>
        </div>
        {isAlumno && (
          <div className="profile-modal-info-row">
            <dt className="profile-modal-label">Docente actual</dt>
            <dd className="profile-modal-value">
              {user.teacher_name || user.teacher_email || "Sin docente"}
            </dd>
          </div>
        )}
        {isAlumno && (
          <div className="profile-modal-info-row">
            <dt className="profile-modal-label">Comisión actual</dt>
            <dd className="profile-modal-value">
              {user.class_name || "Sin comisión"}
            </dd>
          </div>
        )}
        </dl>

        <form
          onSubmit={handleSubmit}
          className="profile-modal-form"
          aria-busy={submitting}
        >
          <fieldset className="profile-modal-fieldset">
            <legend>Cambiar contraseña</legend>
            <label>
              Contraseña actual
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            <label>
              Nueva contraseña (mín. 6 caracteres)
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </label>
          </fieldset>

          {isAlumno && (
            <fieldset className="profile-modal-fieldset">
              <legend>Sumarme a una comisión</legend>
              <label>
                Código de comisión (escribí "-" para desasociarte)
                <input
                  type="text"
                  maxLength={16}
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  placeholder="6 caracteres alfanuméricos"
                  autoComplete="off"
                />
              </label>
            </fieldset>
          )}

          <div role="alert">
            {error && <div className="profile-modal-error">{error}</div>}
          </div>
          <div role="status">
            {info && <div className="profile-modal-info">{info}</div>}
          </div>

          <div className="profile-modal-actions">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={onClose}
            >
              Cerrar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
