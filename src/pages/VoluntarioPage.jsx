import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { getSession, clearSession } from "../lib/session";
import { TOTAL_SECS, CIRCUMFERENCE, OX_KEY } from "../lib/constants";
import { formatMins } from "../lib/utils";
import { api } from "../api";

export default function VoluntarioPage() {
  const navigate = useNavigate();
  const sess = getSession();
  if (!sess || sess.role !== "voluntario") return <Navigate to="/login" replace />;

  const [vstate, setVstate] = useState("idle");
  const [currentReq, setCurrentReq] = useState(null);
  const [secsLeft, setSecsLeft] = useState(TOTAL_SECS);
  const [elapsed, setElapsed] = useState(0);
  const pollRef = useRef(null);
  const timerRef = useRef(null);
  const elapsedRef = useRef(null);
  const apiPollRef = useRef(null);

  const stopAll = useCallback(() => {
    clearInterval(pollRef.current);
    clearInterval(timerRef.current);
    clearInterval(elapsedRef.current);
    clearInterval(apiPollRef.current);
    pollRef.current = timerRef.current = elapsedRef.current = apiPollRef.current = null;
  }, []);

  const startPoll = useCallback(() => {
    if (pollRef.current) return;
    pollRef.current = setInterval(() => {
      const req = JSON.parse(localStorage.getItem(OX_KEY) || "null");
      if (req && req.status === "pending") {
        clearInterval(pollRef.current);
        clearInterval(apiPollRef.current);
        pollRef.current = apiPollRef.current = null;
        setCurrentReq(req);
        setVstate("request");
      }
    }, 1500);
    // Cross-device: also poll the API for pending relevos
    apiPollRef.current = setInterval(async () => {
      const local = JSON.parse(localStorage.getItem(OX_KEY) || "null");
      if (local && local.status === "pending") return;
      try {
        const data = await api("/relevos");
        const pending = Array.isArray(data) && data.find(r => r.estado === "pendiente");
        if (pending) {
          clearInterval(pollRef.current);
          clearInterval(apiPollRef.current);
          pollRef.current = apiPollRef.current = null;
          setCurrentReq({
            id: pending.id,
            backendId: pending.id,
            status: "pending",
            patientName: `Hab. ${pending.habitacion} · Piso ${pending.piso}`,
            patientInitials: `P${String(pending.piso)[0] || "?"}`,
            room: `Hab. ${pending.habitacion}`,
            floor: `Piso ${pending.piso}`,
            requestedAt: pending.solicitado_en,
          });
          setVstate("request");
        }
      } catch { /* no backend */ }
    }, 3000);
  }, []);

  const goIdle = useCallback(() => {
    stopAll();
    setCurrentReq(null);
    setSecsLeft(TOTAL_SECS);
    setElapsed(0);
    setVstate("idle");
    startPoll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopAll]);

  useEffect(() => {
    startPoll();
    return stopAll;
  }, [startPoll, stopAll]);

  useEffect(() => {
    if (vstate === "request" || vstate === "enroute") {
      const check = setInterval(() => {
        if (currentReq?.backendId) {
          api(`/relevos/${currentReq.backendId}`)
            .then((relevo) => {
              if (!relevo) return;
              const estado = relevo.estado;
              if (vstate === "request" && estado !== "pendiente") {
                goIdle();
                return;
              }
              if (vstate === "enroute" && (estado === "completado" || estado === "cancelado")) {
                goIdle();
              }
            })
            .catch(() => {
              goIdle();
            });
          return;
        }

        const req = JSON.parse(localStorage.getItem(OX_KEY) || "null");
        if (!req || (currentReq && req.id !== currentReq.id)) goIdle();
      }, 2000);
      return () => clearInterval(check);
    }
  }, [vstate, currentReq, goIdle]);

  const acceptRequest = () => {
    if (!currentReq) return;
    const vol = { name: sess.name || "Voluntario", initials: sess.initials || "V" };
    const updated = { ...currentReq, status: "enroute", acceptedAt: new Date().toISOString(), voluntario: vol };
    localStorage.setItem(OX_KEY, JSON.stringify(updated));
    setCurrentReq(updated);
    setElapsed(0);
    elapsedRef.current = setInterval(() => setElapsed(p => p + 1), 1000);
    setVstate("enroute");
    if (currentReq.backendId) {
      api(`/relevos/${currentReq.backendId}/accept`, {
        method: "PATCH",
        body: JSON.stringify({ voluntario_id: sess.dbId || sess.id || "vol-1" }),
      }).catch(() => {});
    }
  };

  const skipRequest = () => {
    setCurrentReq(null);
    setVstate("idle");
    startPoll();
  };

  const arrivedRequest = () => {
    if (!currentReq) return;
    const backendId = currentReq.backendId;
    const updated = { ...currentReq, status: "active", arrivedAt: new Date().toISOString() };
    localStorage.setItem(OX_KEY, JSON.stringify(updated));
    setCurrentReq(updated);
    if (backendId) {
      api(`/relevos/${backendId}/start`, {
        method: "PATCH",
      }).catch(() => {});
    }
    clearInterval(elapsedRef.current);
    setSecsLeft(TOTAL_SECS);
    timerRef.current = setInterval(() => {
      setSecsLeft(p => {
        if (p <= 1) { clearInterval(timerRef.current); finishRequest(backendId); return 0; }
        return p - 1;
      });
    }, 1000);
    setVstate("active");
  };

  const finishRequest = (backendId, syncBackend = true) => {
    if (backendId && syncBackend) {
      api(`/relevos/${backendId}/complete`, {
        method: "PATCH",
        body: JSON.stringify({ duracion_real_min: Math.round((TOTAL_SECS - secsLeft) / 60) || 25 }),
      }).catch(() => {});
    }
    localStorage.removeItem(OX_KEY);
    stopAll();
    setVstate("done");
  };

  const circumference = CIRCUMFERENCE;
  const progress = secsLeft / TOTAL_SECS;
  const dashoffset = circumference * (1 - progress);

  useEffect(() => {
    if (vstate === "active" && currentReq?.backendId) {
      const check = setInterval(() => {
        api(`/relevos/${currentReq.backendId}`)
          .then((relevo) => {
            if (!relevo) return;
            if (relevo.estado === "completado" || relevo.estado === "cancelado") {
              clearInterval(check);
              finishRequest(currentReq.backendId, false);
            }
          })
          .catch(() => {});
      }, 1500);
      return () => clearInterval(check);
    }
  }, [vstate, currentReq]);

  return (
    <div className="vol-screen">
      <header className="greeting">
        <div className="greeting-top">
          <div>
            <p className="greeting-sub">Voluntaria de relevo</p>
            <p className="greeting-text">Hola, <strong>{(sess.name || "").split(" ")[0]}</strong></p>
          </div>
          <img src="/images/logo.jpeg" alt="McMoments" className="header-logo"
            onError={e => { e.target.style.display = "none"; }} />
        </div>
      </header>

      <div className="status-card">
        <div className="status-card-header">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
          <span className="status-card-label">Estado de turno</span>
        </div>
        <div className="status-card-body">
          <p className="status-card-name">
            {vstate === "idle" ? "Disponible" : vstate === "active" ? "Relevo en curso" : "Ocupado/a"}
          </p>
          <p className="status-card-addr">Casa Ronald McDonald · Residencia Primavera</p>
        </div>
      </div>

      <main className="vol-main">
        {vstate === "idle" && (
          <div className="vol-state">
            <div className="vol-middle">
              <div className="vol-idle-ring">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="40" height="40">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
              </div>
              <h2 className="vol-state-title">Sin solicitudes activas</h2>
              <p className="vol-state-desc">Estás disponible. Se te notificará cuando alguien necesite un relevo.</p>
              <div className="vol-poll-row">
                <span className="vol-poll-dot" />
                <span className="vol-poll-text">Escuchando solicitudes…</span>
              </div>
            </div>
          </div>
        )}

        {vstate === "request" && currentReq && (
          <div className="vol-state">
            <div className="vol-content">
              <div className="vol-alert-banner">
                <span className="vol-alert-dot" />
                <span>Nueva solicitud de relevo</span>
              </div>
              <div className="vol-patient-card">
                <div className="vpc-avatar">{currentReq.patientInitials || "??"}</div>
                <div className="vpc-info">
                  <span className="vpc-name">{currentReq.patientName}</span>
                  <span className="vpc-room">{currentReq.room} · {currentReq.floor}</span>
                </div>
              </div>
              <p className="vol-time-since">Solicitud recibida hace un momento</p>
              <button className="vol-accept-btn" onClick={acceptRequest}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <circle cx="12" cy="12" r="10"/><polyline points="9 12 12 15 17 9"/>
                </svg>
                Aceptar · Voy en camino
              </button>
              <button className="vol-skip-btn" onClick={skipRequest}>No puedo atender ahora</button>
            </div>
          </div>
        )}

        {vstate === "enroute" && currentReq && (
          <div className="vol-state">
            <div className="vol-content">
              <div className="vol-enroute-info">
                <div className="vpc-avatar">{currentReq.patientInitials || "??"}</div>
                <div className="vpc-info">
                  <span className="vpc-name">{currentReq.patientName}</span>
                  <span className="vpc-room">{currentReq.room} · {currentReq.floor}</span>
                </div>
              </div>
              <div className="vol-walk-anim">
                <div className="vol-walk-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
                    <circle cx="12" cy="5" r="2"/>
                    <path d="M19 10c-1.5-1.5-3.5-2-5.5-2S9.5 8.5 8 10"/>
                    <path d="M10 10l-2 5 4 2 2-3 3 3 1-7"/>
                    <path d="M6 20l2-4"/><path d="M16 20l-2-3"/>
                  </svg>
                </div>
                <div className="vol-dots"><span /><span /><span /></div>
                <div className="vol-room-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                    <polyline points="9 22 9 12 15 12 15 22"/>
                  </svg>
                </div>
              </div>
              <h2 className="vol-state-title">Dirígete a la habitación</h2>
              <p className="vol-enroute-room">{currentReq.room} · {currentReq.floor}</p>
              <div className="vol-elapsed-badge">En camino · {formatMins(elapsed)}</div>
              <button className="vol-arrived-btn" onClick={arrivedRequest}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
                Ya llegué · Iniciar relevo
              </button>
            </div>
          </div>
        )}

        {vstate === "active" && currentReq && (
          <div className="vol-state">
            <div className="vol-content">
              <div className="vol-active-status">
                <span className="vol-active-dot" />
                <span>Relevo en curso</span>
              </div>
              <div className="vol-patient-card">
                <div className="vpc-avatar">{currentReq.patientInitials || "??"}</div>
                <div className="vpc-info">
                  <span className="vpc-name">{currentReq.patientName}</span>
                  <span className="vpc-room">{currentReq.room} · {currentReq.floor}</span>
                </div>
              </div>
              <div className="vol-timer-section">
                <p className="vol-timer-label">Tiempo restante del relevo</p>
                <div className="vol-timer-wrap">
                  <div className="vol-timer-inner">
                    <svg className="vol-timer-ring" viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="54" className="vol-ring-bg" />
                      <circle cx="60" cy="60" r="54" className="vol-ring-progress"
                        transform="rotate(-90,60,60)"
                        style={{ strokeDasharray: circumference, strokeDashoffset: dashoffset }} />
                    </svg>
                    <div className="vol-timer-overlay">
                      <span className="vol-timer-digits">{formatMins(secsLeft)}</span>
                      <span className="vol-timer-unit">restantes</span>
                    </div>
                  </div>
                </div>
              </div>
              <button className="vol-finish-btn" onClick={() => finishRequest(currentReq?.backendId)}>Finalizar relevo</button>
            </div>
          </div>
        )}

        {vstate === "done" && (
          <div className="vol-state">
            <div className="vol-middle">
              <div className="vol-done-circle">
                <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" width="44" height="44">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <h2 className="vol-state-title">Relevo completado</h2>
              <p className="vol-state-desc">Gracias por tu apoyo. El cuidador puede regresar.</p>
              <button className="vol-back-btn" onClick={goIdle}>Volver al inicio</button>
            </div>
          </div>
        )}
      </main>

      <nav className="bottom-nav">
        <button
          className={`nav-item${vstate === "idle" || vstate === "done" ? " active" : ""}`}
          onClick={() => {
            if (vstate === "request" || vstate === "enroute" || vstate === "active") return;
            goIdle();
          }}
        >
          <span className="nav-icon-circle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </span>
          <span className="nav-label">Inicio</span>
        </button>
        <button className={`nav-item nav-center-red${vstate === "request" || vstate === "enroute" || vstate === "active" ? " active" : ""}`}>
          <span className="nav-icon-relay">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
          </span>
          <span className="nav-label nav-label-relay">Relevos</span>
        </button>
        <button className="nav-item" onClick={() => { clearSession(); navigate("/"); }}>
          <span className="nav-icon-circle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </span>
          <span className="nav-label">Salir</span>
        </button>
      </nav>
    </div>
  );
}
