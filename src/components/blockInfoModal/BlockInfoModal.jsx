import { useRef, useEffect, useState } from "react";
import "./styles.css";

const BlockInfoModal = ({ blockTitle, blockInfo, mouseClickPosition, href, onClose }) => {
  const modalRef = useRef(null);
  const [dynamicStyle, setDynamicStyle] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (modalRef.current) {
      const { offsetWidth, offsetHeight } = modalRef.current;

      setDynamicStyle({
        top: mouseClickPosition.y - offsetHeight / 2,   // arriba del click con margen
        left: mouseClickPosition.x - 70,   // centrado en X
        position: "absolute"
      });
    }
  }, [mouseClickPosition, blockTitle, blockInfo]);

  // Escape cierra la ayuda del bloque.
  useEffect(() => {
    if (!onClose) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    // No roba el foco del editor: se anuncia como región "viva" para que
    // el lector de pantalla lea la ayuda apenas aparece.
    <div
      ref={modalRef}
      className="thoughtBubbleStyle"
      style={dynamicStyle}
      role="region"
      aria-live="polite"
      aria-labelledby="block-info-title"
    >
      {onClose && (
        <button
          type="button"
          className="thoughtBubbleClose"
          onClick={onClose}
          aria-label="Cerrar ayuda del bloque"
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
      <h2 className="thoughtBubbleTitle" id="block-info-title">
        <span className="visually-hidden">Ayuda del bloque: </span>
        {blockTitle}
      </h2>
      <hr />
      <p>{blockInfo}</p>
      {href && (
        <div className="videoButtonContainer">
          <a href={href} target="_blank" rel="noopener noreferrer">
            Ver video
            <span className="visually-hidden"> (se abre en otra pestaña)</span>
          </a>
        </div>
      )}
      <div className="beforeStyle beforeAfterStyle" aria-hidden="true"></div>
      <div className="afterStyle beforeAfterStyle" aria-hidden="true"></div>
    </div>
  );
};

export default BlockInfoModal;
