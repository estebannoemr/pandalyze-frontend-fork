// Navegación por teclado para un role="tablist" (WAI-ARIA Tabs Pattern):
// flechas izquierda/derecha, Inicio y Fin mueven el foco y activan la
// pestaña. Se usa como onKeyDown del contenedor del tablist.
export function handleTabListKeyDown(e) {
  const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const tabs = Array.from(
    e.currentTarget.querySelectorAll('[role="tab"]:not([disabled])')
  );
  const current = tabs.indexOf(document.activeElement);
  if (current === -1 || tabs.length === 0) return;
  e.preventDefault();
  let next = current;
  if (e.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
  if (e.key === "ArrowRight") next = (current + 1) % tabs.length;
  if (e.key === "Home") next = 0;
  if (e.key === "End") next = tabs.length - 1;
  tabs[next].focus();
  tabs[next].click();
}
