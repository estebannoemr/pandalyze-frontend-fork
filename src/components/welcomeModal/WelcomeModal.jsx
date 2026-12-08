import React from "react";
import "./styles.css";
import { welcomeModalInfo } from "./welcomeModalInfo";
import useDialog from "../../accesibilidad/useDialog";

const WelcomeModal = ({ handleCloseInitialAlert }) => {
  const dialogRef = useDialog({ onClose: handleCloseInitialAlert });
  const total = welcomeModalInfo.length;

  return (
    <>
      <div
        className="modal show"
        tabIndex="-1"
        style={{ display: "block" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-modal-title"
        aria-describedby="welcome-modal-intro"
        ref={dialogRef}
      >
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title" id="welcome-modal-title">
                ¡Bienvenidos a Pandalyze!
              </h2>
              <button
                type="button"
                className="btn-close"
                aria-label="Cerrar tutorial"
                onClick={handleCloseInitialAlert}
              ></button>
            </div>
            <div className="modal-body">
              <p id="welcome-modal-intro">
                A continuación, un pequeño tutorial sobre algunos usos de la
                aplicación. Presione{" "}
                <span style={{ fontWeight: "600" }}>Omitir tutorial</span> si lo
                desea.
              </p>
              <div
                id="carouselExampleDark"
                className="carousel carousel-dark slide"
                role="region"
                aria-roledescription="carrusel"
                aria-label="Tutorial de Pandalyze"
              >
                <div className="carousel-indicators">
                  {welcomeModalInfo.map((item, index) => (
                    <button
                      key={index}
                      type="button"
                      data-bs-target="#carouselExampleDark"
                      data-bs-slide-to={index}
                      className={index === 0 ? "active" : undefined}
                      aria-current={index === 0 ? "true" : undefined}
                      aria-label={`Ir a la diapositiva ${index + 1} de ${total}`}
                    ></button>
                  ))}
                </div>
                <div className="carousel-inner">
                  {welcomeModalInfo.map((item, index) => (
                    <div
                      key={index}
                      className={`carousel-item ${
                        index === 0 ? "active" : ""
                      }`}
                      role="group"
                      aria-roledescription="diapositiva"
                      aria-label={`${index + 1} de ${total}`}
                    >
                      {/* El texto alternativo repite la descripción porque
                          el epígrafe se oculta en pantallas chicas. */}
                      <img
                        src={item.image}
                        className="d-block w-100"
                        alt={item.description}
                      />
                      <div
                        style={{ color: "black" }}
                        className="carousel-caption d-none d-md-block"
                        aria-hidden="true"
                      >
                        <p
                          dangerouslySetInnerHTML={{
                            __html: item.description.replace(
                              /(read_csv)/g,
                              "<strong>$1</strong>"
                            ),
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  className="carousel-control-prev"
                  type="button"
                  data-bs-target="#carouselExampleDark"
                  data-bs-slide="prev"
                >
                  <span
                    className="carousel-control-prev-icon"
                    aria-hidden="true"
                  ></span>
                  <span className="visually-hidden">Diapositiva anterior</span>
                </button>
                <button
                  className="carousel-control-next"
                  type="button"
                  data-bs-target="#carouselExampleDark"
                  data-bs-slide="next"
                >
                  <span
                    className="carousel-control-next-icon"
                    aria-hidden="true"
                  ></span>
                  <span className="visually-hidden">Diapositiva siguiente</span>
                </button>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                onClick={handleCloseInitialAlert}
                className="btn btn-primary"
              >
                Omitir tutorial
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default WelcomeModal;
