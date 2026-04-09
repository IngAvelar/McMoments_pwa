import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import jsQR from "jsqr";
import { getSession } from "../lib/session";
import { useI18n } from "../lib/i18n";

export default function WelcomePage() {
  const navigate = useNavigate();
  const { t, lang, setLang, languages } = useI18n();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanCanvasRef = useRef(null);
  const scanTimerRef = useRef(null);
  const scanningRef = useRef(false);

  const [showScanner, setShowScanner] = useState(false);
  const [scannerError, setScannerError] = useState("");
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [isRequestingCamera, setIsRequestingCamera] = useState(false);

  useEffect(() => {
    const sess = getSession();
    if (sess) {
      if (sess.role === "cuidador") navigate("/dashboard", { replace: true });
      else if (sess.role === "admin") navigate("/admin", { replace: true });
      else if (sess.role === "voluntario") navigate("/voluntario", { replace: true });
    }
  }, [navigate]);

  const stopScanner = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    scanningRef.current = false;
    setCameraEnabled(false);
    setIsRequestingCamera(false);
  };

  const closeScanner = () => {
    stopScanner();
    setShowScanner(false);
  };

  const extractAccessCode = (rawValue) => {
    const text = String(rawValue || "").trim();
    if (!text) return "";

    if (text.startsWith("d=")) {
      return text.slice(2).trim();
    }

    try {
      const url = new URL(text);
      return (url.searchParams.get("d") || "").trim() || text;
    } catch {
      const dMatch = text.match(/[?&]d=([^&]+)/i);
      if (dMatch?.[1]) {
        try {
          return decodeURIComponent(dMatch[1]).trim();
        } catch {
          return dMatch[1].trim();
        }
      }
      return text;
    }
  };

  const goWithCode = (rawValue) => {
    const code = extractAccessCode(rawValue);
    if (!code) return;
    closeScanner();
    navigate(`/acceso?d=${encodeURIComponent(code)}`);
  };

  const goManualAccess = () => {
    closeScanner();
    navigate("/acceso");
  };

  const openScanner = () => {
    setScannerError("");
    setCameraEnabled(false);
    setShowScanner(true);
  };

  const startScanner = async () => {
    if (!showScanner || isRequestingCamera || streamRef.current) return;

    setScannerError("");
    setIsRequestingCamera(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setScannerError(
        "Tu navegador no permite acceder a la camara. Usa HTTPS o abre en un navegador mas reciente.",
      );
      setIsRequestingCamera(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
        },
        audio: false,
      });

      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        setScannerError("No se pudo inicializar la vista de la camara.");
        setIsRequestingCamera(false);
        return;
      }

      video.srcObject = stream;
      await video.play();
      setCameraEnabled(true);

      let detector = null;
      if ("BarcodeDetector" in window) {
        try {
          const formats =
            typeof window.BarcodeDetector.getSupportedFormats === "function"
              ? await window.BarcodeDetector.getSupportedFormats()
              : [];
          if (!formats.length || formats.includes("qr_code")) {
            detector = new window.BarcodeDetector({ formats: ["qr_code"] });
          }
        } catch {
          detector = null;
        }
      }

      scanCanvasRef.current = document.createElement("canvas");

      scanTimerRef.current = setInterval(async () => {
        const activeVideo = videoRef.current;
        if (scanningRef.current || !activeVideo) return;

        const width = activeVideo.videoWidth;
        const height = activeVideo.videoHeight;
        if (!width || !height) return;

        scanningRef.current = true;
        try {
          if (detector) {
            const results = await detector.detect(activeVideo);
            if (results?.length) {
              goWithCode(results[0].rawValue);
              return;
            }
          }

          const canvas = scanCanvasRef.current;
          const ctx = canvas?.getContext("2d", { willReadFrequently: true });
          if (!canvas || !ctx) return;

          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }

          ctx.drawImage(activeVideo, 0, 0, width, height);
          const frame = ctx.getImageData(0, 0, width, height);
          const detected = jsQR(frame.data, width, height, {
            inversionAttempts: "attemptBoth",
          });

          if (detected?.data) {
            goWithCode(detected.data);
          }
        } catch {
          // Ignore transient detector/frame errors between loops.
        } finally {
          scanningRef.current = false;
        }
      }, 260);
    } catch (error) {
      const name = error?.name || "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setScannerError(
          "Permiso de camara denegado. Habilitalo en tu navegador y vuelve a intentar.",
        );
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setScannerError("No encontramos una camara disponible en este dispositivo.");
      } else {
        setScannerError(
          "No se pudo abrir la camara. Revisa permisos del navegador e intenta de nuevo.",
        );
      }
    } finally {
      setIsRequestingCamera(false);
    }
  };

  useEffect(() => {
    if (!showScanner) {
      stopScanner();
    }
  }, [showScanner]);

  useEffect(() => () => stopScanner(), []);

  return (
    <div className="welcome-screen">
      <header className="welcome-header">
        <img src="/images/logo.jpeg" alt="McMoments" className="welcome-logo" />
        <div className="welcome-text">
          <span className="welcome-bienvenido">{t("welcome.welcomeTo")}</span>
          <span className="welcome-brand">McMoments</span>
        </div>
        <div className="dash-lang-btns" role="group" aria-label={t("language.label")}>
          {languages.map((item) => (
            <button
              key={item.code}
              type="button"
              className={`dash-lang-btn${lang === item.code ? " dash-lang-active" : ""}`}
              onClick={() => setLang(item.code)}
            >
              {item.code.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <div className="welcome-spacer" />

      <main className="welcome-qr-section">
        <img src="/images/qr-placeholder.svg" alt="Código QR" className="welcome-qr-code"
          onError={e => { e.target.style.display = "none"; }} />
        <p className="welcome-qr-label">{t("welcome.scanQr")}</p>
        <p className="welcome-qr-sublabel">{t("welcome.qrAccess")}</p>
      </main>

      <div className="welcome-spacer" />

      <footer className="welcome-footer">
        <button className="welcome-btn welcome-btn-capture" onClick={openScanner}>
          {t("welcome.captureQr")}
        </button>
        <button className="welcome-btn welcome-btn-manual" onClick={() => navigate("/login")}>
          {t("welcome.adminAccess")}
        </button>
      </footer>

      {showScanner && (
        <div className="scanner-overlay" onClick={closeScanner}>
          <div className="scanner-card" onClick={(e) => e.stopPropagation()}>
            <h2 className="scanner-title">{t("welcome.scanQr")}</h2>
            <div className="scanner-video-wrap">
              <video
                ref={videoRef}
                className="scanner-video"
                playsInline
                muted
                autoPlay
              />
              <div className="scanner-frame" />
            </div>

            {!cameraEnabled && (
              <button
                className="scanner-enable-btn"
                onClick={startScanner}
                disabled={isRequestingCamera}
              >
                {isRequestingCamera ? "Solicitando permiso..." : "Habilitar camara"}
              </button>
            )}

            {scannerError ? (
              <p className="scanner-error">{scannerError}</p>
            ) : (
              <p className="scanner-hint">
                {cameraEnabled
                  ? "Coloca el codigo dentro del recuadro para ingresar automaticamente."
                  : "Permite el acceso a tu camara para activar el escaneo automatico."}
              </p>
            )}
            <button
              className="scanner-manual-btn"
              onClick={goManualAccess}
            >
              {t("welcome.manualAccess")}
            </button>
            <button
              className="scanner-cancel-btn"
              onClick={closeScanner}
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
