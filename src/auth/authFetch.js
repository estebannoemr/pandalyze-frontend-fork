const TOKEN_KEY = "pandalyze_token";
const GUEST_ID_KEY = "pandalyze_guest_id";

// Interruptor: la sesión se cierra sola cuando se cierra la pestaña o el
// navegador, con un margen de gracia para no cerrarla por un cierre accidental.
//   true  -> mientras la aplicación está abierta se guarda cada pocos segundos
//            la hora de "última actividad". Al abrirla, si pasó más de
//            GRACIA_SEGUNDOS desde esa hora, el token guardado se descarta y se
//            pide iniciar sesión de nuevo. Si se cerró y se volvió a abrir
//            dentro del margen, la sesión sigue. Pensado para computadoras
//            compartidas, como las de una escuela.
//   false -> la sesión sigue abierta hasta que vence el token
//            (JWT_EXPIRES_HOURS), aunque se cierre y se vuelva a abrir.
// Si se cambia, hay que volver a compilar y desplegar el frontend.
const CERRAR_SESION_AL_SALIR = true;
// Cuánto tiempo puede estar cerrada la aplicación sin perder la sesión.
const GRACIA_SEGUNDOS = 60;
const LATIDO_KEY = "pandalyze_last_seen";
const LATIDO_CADA_MS = 10000;

function _marcarActividad() {
  try {
    localStorage.setItem(LATIDO_KEY, String(Date.now()));
  } catch (_) {}
}

(function controlarSesionAlAbrir() {
  if (!CERRAR_SESION_AL_SALIR || typeof window === "undefined") return;
  try {
    const ultima = Number(localStorage.getItem(LATIDO_KEY)) || 0;
    // Sin marca de actividad (sesiones de la versión anterior) también se cierra.
    if (!ultima || Date.now() - ultima > GRACIA_SEGUNDOS * 1000) {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch (_) {}
  _marcarActividad();
  // Mientras la aplicación esté abierta, la marca se mantiene al día. Al cerrar
  // la pestaña queda la última, de hace pocos segundos. "pagehide" y
  // "visibilitychange" cubren los casos en que el navegador frena los timers
  // de una pestaña en segundo plano.
  setInterval(_marcarActividad, LATIDO_CADA_MS);
  window.addEventListener("pagehide", _marcarActividad);
  document.addEventListener("visibilitychange", _marcarActividad);
})();

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch (_) {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (_) {}
}

export function clearStoredToken() {
  setStoredToken(null);
}

function _randomGuestId() {
  try {
    const bytes = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch (_) {
    return (
      "g" +
      Math.random().toString(36).slice(2) +
      Math.random().toString(36).slice(2)
    );
  }
}

export function getOrCreateGuestId() {
  try {
    let id = localStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = _randomGuestId();
      localStorage.setItem(GUEST_ID_KEY, id);
    }
    return id;
  } catch (_) {
    return _randomGuestId();
  }
}

export async function authFetch(url, options = {}) {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    if (!headers.has("Authorization")) {
      headers.set("Authorization", "Bearer " + token);
    }
  } else {
    if (!headers.has("X-Guest-Id")) {
      headers.set("X-Guest-Id", getOrCreateGuestId());
    }
  }

  const response = await fetch(url, { ...options, headers });

  if (token && (response.status === 401 || response.status === 422)) {
    clearStoredToken();
    window.dispatchEvent(new CustomEvent("pandalyze:auth-expired"));
  }
  return response;
}
