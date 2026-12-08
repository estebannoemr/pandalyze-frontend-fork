import { useEffect, useRef } from "react";

// Selector de elementos que pueden recibir foco con Tab.
const FOCUSABLE = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

const visibles = (root) =>
  Array.from(root.querySelectorAll(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );

/**
 * Comportamiento accesible para diálogos (WAI-ARIA Dialog Pattern):
 *   - al abrir, mueve el foco adentro del diálogo;
 *   - Escape cierra (si se pasa onClose);
 *   - si `trapFocus` es true, Tab / Shift+Tab no salen del diálogo;
 *   - al cerrar, devuelve el foco al elemento que lo abrió.
 *
 * Devuelve un ref que hay que poner en el contenedor con role="dialog".
 */
export default function useDialog({
  onClose,
  trapFocus = true,
  initialFocus = true,
  active = true,
} = {}) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!active) return undefined;
    const node = ref.current;
    if (!node) return undefined;
    const previouslyFocused = document.activeElement;

    if (initialFocus) {
      // Primero el elemento marcado con data-autofocus; si no hay, el
      // propio diálogo (tabIndex=-1) para que el lector lea su título.
      const preferido = node.querySelector("[data-autofocus]");
      (preferido || node).focus({ preventScroll: true });
    }

    const onKeyDown = (e) => {
      if (e.key === "Escape" && onCloseRef.current) {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (!trapFocus || e.key !== "Tab") return;
      const items = visibles(node);
      if (items.length === 0) {
        e.preventDefault();
        node.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    node.addEventListener("keydown", onKeyDown);
    return () => {
      node.removeEventListener("keydown", onKeyDown);
      if (
        initialFocus &&
        previouslyFocused &&
        typeof previouslyFocused.focus === "function" &&
        document.contains(previouslyFocused)
      ) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [active, trapFocus, initialFocus]);

  return ref;
}
