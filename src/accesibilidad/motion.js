// true si el usuario pidió reducir animaciones en su sistema operativo.
export const prefersReducedMotion = () => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (_) {
    return false;
  }
};

// "smooth" salvo que el usuario haya pedido reducir el movimiento.
export const scrollBehavior = () => (prefersReducedMotion() ? "auto" : "smooth");
