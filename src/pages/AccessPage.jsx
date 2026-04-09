import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { setSession } from "../lib/session";
import { getInitials } from "../lib/utils";
import { IconCheck, IconAlertCircle } from "../components/icons";

export default function AccessPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("idle");
  const [accessCode, setAccessCode] = useState("");
  const [message, setMessage] = useState("");
  const [resolved, setResolved] = useState(null);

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

  const resolveAccess = useCallback(
    async (rawCode) => {
      const code = extractAccessCode(rawCode);
      if (!code) {
        setStatus("error");
        setMessage("Ingresa un codigo valido.");
        return;
      }

      setStatus("loading");
      setMessage("");

      try {
        const result = await api("/acceso/resolve", {
          method: "POST",
          body: JSON.stringify({ code }),
        });

        const role = result?.role === "voluntario" ? "voluntario" : "cuidador";
        const profile = result?.profile || {};
        const fullName =
          (result?.name || `${profile.nombre || ""} ${profile.apellido_paterno || ""}`)
            .trim() || "Usuario";

        const sessionPayload = {
          role,
          id: result?.public_id || profile?.public_id || code,
          dbId: result?.db_id || profile?.id || null,
          name: fullName,
          initials: getInitials(fullName),
        };

        setSession(sessionPayload);

        if (role === "cuidador") {
          localStorage.setItem("mcmoments_profile", JSON.stringify(profile));
        } else {
          localStorage.removeItem("mcmoments_profile");
        }

        setResolved({
          role,
          fullName,
          profile,
          publicId: sessionPayload.id,
        });
        setStatus("welcome");
      } catch (error) {
        setStatus("error");
        setMessage(error?.message || "No se pudo validar el codigo.");
      }
    },
    [],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("d");

    if (!raw) {
      setStatus("idle");
      return;
    }

    const codeFromUrl = extractAccessCode(raw);
    setAccessCode(codeFromUrl);
    resolveAccess(codeFromUrl);
  }, [resolveAccess]);

  useEffect(() => {
    if (status !== "welcome" || !resolved?.role) {
      return undefined;
    }

    const destination = resolved.role === "voluntario" ? "/voluntario" : "/dashboard";
    const timer = setTimeout(() => {
      navigate(destination, { replace: true });
    }, 1700);

    return () => clearTimeout(timer);
  }, [navigate, resolved, status]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    await resolveAccess(accessCode);
  };

  const roomLine =
    resolved?.role === "cuidador" && resolved?.profile
      ? `Habitacion ${resolved.profile.habitacion || "-"} · Piso ${resolved.profile.piso || "-"}`
      : "";

  return (
    <div className="ac-screen">
      <div className="ac-card">
        <img src="/images/logo.jpeg" alt="McMoments" className="ac-logo"
          onError={e => { e.target.style.display = "none"; }} />

        {status === "loading" && (
          <>
            <div className="ac-spinner" />
            <p className="ac-text">Validando codigo de acceso...</p>
          </>
        )}

        {status === "welcome" && resolved && (
          <>
            <div className="ac-check-circle"><IconCheck /></div>
            <p className="ac-bienvenida">
              {resolved.role === "voluntario" ? "Acceso voluntario" : "Bienvenida a"}
            </p>
            <p className="ac-nombre">{resolved.fullName}</p>
            {roomLine ? <p className="ac-room">{roomLine}</p> : null}
            <p className="ac-room">ID publico: {resolved.publicId}</p>
            <p className="ac-redir">
              {resolved.role === "voluntario"
                ? "Entrando a tu panel..."
                : "Entrando a tu espacio..."}
            </p>
          </>
        )}

        {status !== "loading" && status !== "welcome" && (
          <>
            {status === "error" ? (
              <>
                <div className="ac-err-icon"><IconAlertCircle /></div>
                <p className="ac-err-title">Codigo invalido</p>
                <p className="ac-err-desc">
                  {message || "No pudimos validar el codigo de acceso."}
                </p>
              </>
            ) : (
              <>
                <p className="ac-err-title">Ingresar por codigo</p>
                <p className="ac-err-desc">
                  Si no puedes escanear el QR, escribe aqui tu token o tu ID publico.
                </p>
              </>
            )}

            <form className="ac-form" onSubmit={handleSubmit}>
              <label className="ac-label" htmlFor="access-code-input">
                Codigo de acceso
              </label>
              <input
                id="access-code-input"
                className="ac-input"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                placeholder="Ej: CGXXXXXXXXXXXXXX"
                autoComplete="off"
              />
              <button type="submit" className="ac-submit-btn">
                Validar codigo
              </button>
            </form>

            <div className="ac-actions">
              <button className="ac-home-btn" onClick={() => navigate("/")}>Ir al inicio</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
