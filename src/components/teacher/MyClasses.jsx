import React, { useEffect, useMemo, useState } from "react";
import { getChallenges } from "../challenges/challengesApi";
import {
  listClasses,
  createClass,
  updateClass,
  deleteClass,
} from "./classesApi";
import "./MyClasses.css";

const DIFFICULTY_LABELS = {
  basico: "Básico",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
};
const DIFFICULTY_ORDER = { basico: 0, intermedio: 1, avanzado: 2 };

// Editor in-place de una clase. Mostramos el código copiable, el nombre
// editable y el picker de desafíos con un "seleccionar todo" por
// dificultad y uno general. La edición se persiste con PATCH.
function ClassCard({ klass, allChallenges, onUpdated, onDeleted }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(klass.name);
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(klass.selected_challenge_ids || [])
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setName(klass.name);
    setSelectedIds(new Set(klass.selected_challenge_ids || []));
  }, [klass.id, klass.name, klass.selected_challenge_ids]);

  const grouped = useMemo(() => {
    const acc = { basico: [], intermedio: [], avanzado: [] };
    allChallenges.forEach((c) => {
      if (acc[c.difficulty]) acc[c.difficulty].push(c);
      else acc.basico.push(c);
    });
    return acc;
  }, [allChallenges]);

  const toggleId = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(allChallenges.map((c) => c.id)));
  const selectNone = () => setSelectedIds(new Set());
  const selectByDifficulty = (diff, on) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      grouped[diff].forEach((c) => {
        if (on) next.add(c.id);
        else next.delete(c.id);
      });
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: name.trim(),
        selected_challenge_ids: Array.from(selectedIds),
      };
      const r = await updateClass(window.__pandalyzeApi, klass.id, payload);
      onUpdated(r.class);
      setEditing(false);
    } catch (e) {
      setError(e.message || "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  };

  const regenerate = async () => {
    if (
      !window.confirm(
        "¿Regenerar el código? Los alumnos que aún no se asociaron deberán usar el nuevo código."
      )
    )
      return;
    setSaving(true);
    setError("");
    try {
      const r = await updateClass(window.__pandalyzeApi, klass.id, {
        regenerate_code: true,
      });
      onUpdated(r.class);
    } catch (e) {
      setError(e.message || "No se pudo regenerar el código.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (
      !window.confirm(
        `¿Borrar la comisión "${klass.name}"? Los alumnos quedarán sin comisión pero conservan sus resultados.`
      )
    )
      return;
    try {
      await deleteClass(window.__pandalyzeApi, klass.id);
      onDeleted(klass.id);
    } catch (e) {
      setError(e.message || "No se pudo borrar.");
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(klass.class_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_) {}
  };

  const totalSelected = selectedIds.size;
  const totalChallenges = allChallenges.length;

  return (
    <div className="myclasses-card">
      <div className="myclasses-card-head">
        {editing ? (
          <input
            className="form-control myclasses-name-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder="Nombre de la comisión"
            aria-label="Nombre de la comisión"
          />
        ) : (
          <h3 className="myclasses-card-title">{klass.name}</h3>
        )}
        <div className="myclasses-code-block">
          <span className="myclasses-code-label">Código de inscripción:</span>
          {/* El click en el código sigue copiando (atajo de mouse); para
              teclado y lector de pantalla está el botón "Copiar". */}
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
          <code className="myclasses-code-value" onClick={copyCode} title="Copiar">
            {klass.class_code}
          </code>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={copyCode}
            aria-label={copied ? "Código copiado" : `Copiar código ${klass.class_code}`}
          >
            {copied ? "¡Copiado!" : "Copiar"}
          </button>
          <span className="visually-hidden" role="status">
            {copied ? "Código copiado al portapapeles." : ""}
          </span>
        </div>
      </div>

      <div className="myclasses-meta">
        <span>
          Alumnos: <b>{klass.students_count ?? 0}</b>
        </span>
        <span>
          Desafíos seleccionados:{" "}
          <b>
            {(klass.selected_challenge_ids || []).length} / {totalChallenges}
          </b>
        </span>
      </div>

      {editing ? (
        <>
          <div
            className="myclasses-bulk-actions"
            role="group"
            aria-label={`Selección rápida de desafíos para ${klass.name}`}
          >
            <button className="btn btn-sm btn-outline-primary" onClick={selectAll}>
              Seleccionar todos ({allChallenges.length})
            </button>
            <button className="btn btn-sm btn-outline-secondary" onClick={selectNone}>
              Deseleccionar todos
            </button>
            {["basico", "intermedio", "avanzado"].map((d) => (
              <span key={d} className="myclasses-bulk-group">
                <button
                  type="button"
                  className={`btn btn-sm difficulty-${d}`}
                  onClick={() => selectByDifficulty(d, true)}
                  aria-label={`Agregar todos los ${DIFFICULTY_LABELS[d]}`}
                >
                  + {DIFFICULTY_LABELS[d]}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-dark"
                  onClick={() => selectByDifficulty(d, false)}
                  title={`Quitar todos los ${DIFFICULTY_LABELS[d]}`}
                  aria-label={`Quitar todos los ${DIFFICULTY_LABELS[d]}`}
                >
                  <span aria-hidden="true">−</span>
                </button>
              </span>
            ))}
          </div>

          <div className="myclasses-challenge-grid">
            {["basico", "intermedio", "avanzado"].map((d) =>
              grouped[d].length > 0 ? (
                <fieldset key={d} className="myclasses-difficulty-group">
                  <legend className={`myclasses-difficulty-title difficulty-${d}`}>
                    {DIFFICULTY_LABELS[d]}
                  </legend>
                  {grouped[d].map((c) => (
                    <label key={c.id} className="myclasses-challenge-row">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(c.id)}
                        onChange={() => toggleId(c.id)}
                      />
                      <span className="myclasses-challenge-title">
                        {c.title}
                      </span>
                      <span className="myclasses-challenge-points">
                        {c.points} pts
                      </span>
                      {c.time_limit_seconds > 0 && (
                        <span className="myclasses-challenge-timer" title="Contrarreloj">
                          <span aria-hidden="true">⏱</span>
                          <span className="visually-hidden">(contrarreloj)</span>
                        </span>
                      )}
                    </label>
                  ))}
                </fieldset>
              ) : null
            )}
          </div>

          <div className="myclasses-card-footer">
            <span className="myclasses-summary" role="status">
              {totalSelected} de {totalChallenges} desafíos seleccionados
            </span>
            <div className="myclasses-card-actions">
              <button
                className="btn btn-success btn-sm"
                onClick={save}
                disabled={saving || name.trim().length === 0}
              >
                {saving ? "Guardando…" : "Guardar cambios"}
              </button>
              <button
                className="btn btn-outline-secondary btn-sm"
                onClick={() => {
                  setEditing(false);
                  setName(klass.name);
                  setSelectedIds(new Set(klass.selected_challenge_ids || []));
                  setError("");
                }}
                disabled={saving}
              >
                Cancelar
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="myclasses-card-actions">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => setEditing(true)}
            aria-label={`Editar comisión ${klass.name}`}
          >
            Editar
          </button>
          <button
            type="button"
            className="btn btn-outline-warning btn-sm"
            onClick={regenerate}
            aria-label={`Regenerar código de ${klass.name}`}
          >
            Regenerar código
          </button>
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={remove}
            aria-label={`Borrar comisión ${klass.name}`}
          >
            Borrar
          </button>
        </div>
      )}

      <div role="alert">
        {error && <div className="myclasses-error">{error}</div>}
      </div>
    </div>
  );
}

// Form de creación: nombre + desafíos preseleccionados (default: todos).
function CreateClassForm({ allChallenges, onCreated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [selectAll, setSelectAll] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const payload = selectAll
        ? { name: name.trim(), select_all: true }
        : { name: name.trim(), selected_challenge_ids: [] };
      const r = await createClass(window.__pandalyzeApi, payload);
      onCreated(r.class);
      setName("");
      setSelectAll(true);
      setOpen(false);
    } catch (err) {
      setError(err.message || "No se pudo crear la comisión.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        <span aria-hidden="true">➕ </span>Crear nueva comisión
      </button>
    );
  }

  return (
    <form
      className="myclasses-create-form"
      onSubmit={submit}
      aria-labelledby="myclasses-create-title"
    >
      <h3 className="h4" id="myclasses-create-title">Nueva comisión</h3>
      <label className="myclasses-create-label">
        Nombre
        <input
          className="form-control"
          value={name}
          onChange={(e) => setName(e.target.value)}
          // El formulario aparece porque el usuario apretó "Crear nueva
          // comisión": llevar el foco al primer campo es lo esperado.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          maxLength={120}
          placeholder="Ej: Programación 2026 - Comisión A"
        />
      </label>
      <label className="myclasses-create-checkbox">
        <input
          type="checkbox"
          checked={selectAll}
          onChange={(e) => setSelectAll(e.target.checked)}
        />
        Incluir todos los desafíos disponibles ({allChallenges.length})
      </label>
      {!selectAll && (
        <div className="myclasses-create-hint">
          Vas a poder elegir los desafíos específicos después de crearla,
          desde el botón "Editar".
        </div>
      )}
      <div className="myclasses-card-actions">
        <button
          className="btn btn-success btn-sm"
          type="submit"
          disabled={saving || !name.trim()}
        >
          {saving ? "Creando…" : "Crear comisión"}
        </button>
        <button
          className="btn btn-outline-secondary btn-sm"
          type="button"
          onClick={() => {
            setOpen(false);
            setName("");
            setError("");
          }}
          disabled={saving}
        >
          Cancelar
        </button>
      </div>
      <div role="alert">
        {error && <div className="myclasses-error">{error}</div>}
      </div>
    </form>
  );
}

// Para filtrar sin que importen mayúsculas ni tildes ("Comisión" == "comision").
const normalizar = (txt) =>
  String(txt || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export default function MyClasses({ apiUrl }) {
  // Truco para que ClassCard pueda usar la apiUrl sin recibirla como prop
  // (evitamos re-renders por cambio de identidad de la prop).
  window.__pandalyzeApi = apiUrl;

  const [classes, setClasses] = useState([]);
  const [allChallenges, setAllChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState("");

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const [{ classes: list }, ch] = await Promise.all([
        listClasses(apiUrl),
        getChallenges(apiUrl),
      ]);
      // Ordenamos los desafíos por dificultad y por ID para que el picker
      // tenga un orden estable.
      const sortedCh = [...(ch || [])].sort((a, b) => {
        const d = DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty];
        if (d !== 0) return d;
        return a.id - b.id;
      });
      setAllChallenges(sortedCh);
      setClasses(list || []);
    } catch (e) {
      setError(e.message || "No se pudieron cargar las comisiones.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiUrl]);

  const handleCreated = (newClass) => {
    setClasses((prev) => [newClass, ...prev]);
  };
  const handleUpdated = (updated) => {
    setClasses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };
  const handleDeleted = (id) => {
    setClasses((prev) => prev.filter((c) => c.id !== id));
  };

  // Comisiones que coinciden con el filtro (por nombre o código de inscripción).
  const classesFiltradas = useMemo(() => {
    const q = normalizar(filtro);
    if (!q) return classes;
    return classes.filter(
      (c) => normalizar(c.name).includes(q) || normalizar(c.class_code).includes(q)
    );
  }, [classes, filtro]);

  return (
    <div className="myclasses-section">
      <div className="myclasses-header">
        <h2>Mis comisiones</h2>
        <button className="btn btn-outline-primary btn-sm" onClick={refresh}>
          Actualizar
        </button>
      </div>

      <p className="myclasses-intro">
        Cada comisión tiene su propio código de inscripción y su propia lista
        de desafíos. Compartí el código con tus alumnos: lo ingresan al
        registrarse o desde "Mi perfil" y, a partir de ese momento, ven solo
        los desafíos que elegiste para esa comisión.
      </p>

      <CreateClassForm
        allChallenges={allChallenges}
        onCreated={handleCreated}
      />

      <div role="status">{loading && <p>Cargando comisiones…</p>}</div>
      <div role="alert">
        {error && <div className="myclasses-error">{error}</div>}
      </div>

      {!loading && !error && classes.length === 0 && (
        <p className="myclasses-empty">
          Todavía no tenés comisiones. Creá la primera con el botón "Crear
          nueva comisión" y compartí su código con tus alumnos.
        </p>
      )}

      {!loading && !error && classes.length > 1 && (
        <div className="myclasses-filter">
          <input
            type="search"
            className="form-control form-control-sm"
            aria-label="Filtrar comisiones por nombre o código"
            placeholder="Filtrar comisiones por nombre o código…"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          />
          <span className="myclasses-filter-count" role="status">
            Mostrando {classesFiltradas.length} de {classes.length}
          </span>
        </div>
      )}

      {!loading && !error && classes.length > 0 && classesFiltradas.length === 0 && (
        <p className="myclasses-empty">
          Ninguna comisión coincide con "{filtro}".
        </p>
      )}

      <div className="myclasses-list">
        {classesFiltradas.map((klass) => (
          <ClassCard
            key={klass.id}
            klass={klass}
            allChallenges={allChallenges}
            onUpdated={handleUpdated}
            onDeleted={handleDeleted}
          />
        ))}
      </div>
    </div>
  );
}
