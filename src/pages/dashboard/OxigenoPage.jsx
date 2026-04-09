import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../../api";
import { getSession } from "../../lib/session";
import { OX_KEY, TOTAL_SECS, CIRCUMFERENCE } from "../../lib/constants";
import { getInitials, formatMins } from "../../lib/utils";
import CuidadorNav from "../../components/CuidadorNav";
import { useI18n } from "../../lib/i18n";

export default function OxigenoPage() {
  const { t } = useI18n();
  const sess = getSession();
  if (!sess || sess.role !== "cuidador") return <Navigate to="/" replace />;
  const cuidadorDbId = sess.dbId || sess.id || "cuid-1";

  const [oxState, setOxState] = useState("idle");
  const [secsLeft, setSecsLeft] = useState(TOTAL_SECS);
  const [currentVol, setCurrentVol] = useState(null);
  const [history, setHistory] = useState(() =>
    JSON.parse(localStorage.getItem("mcm_ox_history") || "[]")
  );

  const timerRef = useRef(null);
  const pollRef = useRef(null);
  const activeReqId = useRef(null);
  const canceledReqIdRef = useRef(null);

  const stopAll = useCallback(() => {
    clearInterval(timerRef.current);
    clearInterval(pollRef.current);
    timerRef.current = pollRef.current = null;
  }, []);

  const goIdle = useCallback(() => {
    stopAll();
    setSecsLeft(TOTAL_SECS);
    setCurrentVol(null);
    activeReqId.current = null;
    setOxState("idle");
  }, [stopAll]);

  const profile = JSON.parse(localStorage.getItem("mcmoments_profile") || "null");
  const patientName = sess.name || "Cuidadora";
  const patientInitials = sess.initials || getInitials(patientName);
  const room = profile?.habitacion
    ? t("dashboard.shortRoom", { room: profile.habitacion })
    : t("dashboard.shortRoomUnknown");
  const floor = profile?.piso
    ? t("dashboard.floorWithNumber", { floor: profile.piso })
    : t("dashboard.floorUnknown");

  const startTimer = () => {
    clearInterval(timerRef.current);
    setSecsLeft(TOTAL_SECS);
    timerRef.current = setInterval(() => {
      setSecsLeft(p => {
        if (p <= 1) { clearInterval(timerRef.current); completeRelevo(); return 0; }
        return p - 1;
      });
    }, 1000);
  };

  const completeRelevo = (syncBackend = false) => {
    const req = JSON.parse(localStorage.getItem(OX_KEY) || "null");
    if (syncBackend && req?.backendId) {
      const durationUsedMin = Math.max(1, Math.round((TOTAL_SECS - secsLeft) / 60));
      api(`/relevos/${req.backendId}/complete`, {
        method: "PATCH",
        body: JSON.stringify({ duracion_real_min: durationUsedMin || 25 }),
      }).catch(() => {});
    }
    if (req) {
      const entry = { date: new Date().toISOString(), voluntario: currentVol?.name || "—", initials: currentVol?.initials || "?", duration: 25 };
      setHistory(prev => {
        const newHist = [entry, ...prev].slice(0, 10);
        localStorage.setItem("mcm_ox_history", JSON.stringify(newHist));
        return newHist;
      });
    }
    localStorage.removeItem(OX_KEY);
    stopAll();
    setOxState("completed");
  };

  const requestOxigeno = async () => {
    const reqId = Date.now();
    activeReqId.current = reqId;
    canceledReqIdRef.current = null;
    const reqData = {
      id: reqId, status: "pending",
      patientName, patientInitials, room, floor,
      requestedAt: new Date().toISOString(),
    };
    localStorage.setItem(OX_KEY, JSON.stringify(reqData));
    setOxState("searching");

    api("/relevos", {
      method: "POST",
      body: JSON.stringify({ cuidador_id: cuidadorDbId, piso: profile?.piso || 2, habitacion: profile?.habitacion || "—", duracion_solicitada_min: 25 }),
    }).then(data => {
      if (data?.id) {
        if (canceledReqIdRef.current === reqId) {
          api(`/relevos/${data.id}/cancel`, { method: "PATCH" })
            .catch(() => api("/relevos/cancel-pending", {
              method: "PATCH",
              body: JSON.stringify({ cuidador_id: cuidadorDbId }),
            }))
            .catch(() => {});
          return;
        }
        const stored = JSON.parse(localStorage.getItem(OX_KEY) || "null");
        if (stored && stored.id === reqId) {
          localStorage.setItem(OX_KEY, JSON.stringify({ ...stored, backendId: data.id }));
        }
      }
    }).catch(() => {});

    pollRef.current = setInterval(() => {
      const req = JSON.parse(localStorage.getItem(OX_KEY) || "null");
      if (!req || req.id !== activeReqId.current) { goIdle(); return; }

      if (req.backendId) {
        api(`/relevos/${req.backendId}`).then((backendRelevo) => {
          if (!backendRelevo) return;
          const volName = backendRelevo.voluntario_nombre
            ? `${backendRelevo.voluntario_nombre} ${backendRelevo.voluntario_apellido_paterno || ""}`.trim()
            : "Voluntario asignado";
          const vol = {
            name: volName,
            initials: getInitials(volName || "Voluntario")
          };

          if (backendRelevo.estado === "aceptado") {
            const updated = { ...req, status: "enroute", voluntario: vol };
            localStorage.setItem(OX_KEY, JSON.stringify(updated));
            clearInterval(pollRef.current);
            setCurrentVol(vol);
            setOxState("enroute");
          }

          if (backendRelevo.estado === "en_curso") {
            const updated = { ...req, status: "active", voluntario: vol };
            localStorage.setItem(OX_KEY, JSON.stringify(updated));
            clearInterval(pollRef.current);
            setCurrentVol(vol);
            startTimer();
            setOxState("matched");
          }

          if (backendRelevo.estado === "completado" || backendRelevo.estado === "cancelado") {
            if (backendRelevo.estado === "cancelado") {
              localStorage.removeItem(OX_KEY);
              goIdle();
            } else {
              completeRelevo();
            }
          }
        }).catch(() => {});
      }

      if (req.status === "enroute" || req.status === "accepted") {
        clearInterval(pollRef.current);
        const vol = req.voluntario || { name: t("dashboard.confirmedVolunteer"), initials: "VO" };
        setCurrentVol(vol);
        setOxState("enroute");
      } else if (req.status === "active") {
        clearInterval(pollRef.current);
        const vol = req.voluntario || { name: t("dashboard.confirmedVolunteer"), initials: "VO" };
        setCurrentVol(vol);
        startTimer();
        setOxState("matched");
      }
    }, 1500);
  };

  const cancelRequest = () => {
    const req = JSON.parse(localStorage.getItem(OX_KEY) || "null");
    if (req?.id) {
      canceledReqIdRef.current = req.id;
    }
    if (req?.backendId) {
      api(`/relevos/${req.backendId}/cancel`, { method: "PATCH" }).catch(() => {});
    }
    api("/relevos/cancel-pending", {
      method: "PATCH",
      body: JSON.stringify({ cuidador_id: cuidadorDbId }),
    }).catch(() => {});
    localStorage.removeItem(OX_KEY);
    goIdle();
  };

  const cancelMatchedRequest = () => {
    completeRelevo(true);
  };

  useEffect(() => () => stopAll(), [stopAll]);

  useEffect(() => {
    if (oxState === "enroute") {
      pollRef.current = setInterval(() => {
        const req = JSON.parse(localStorage.getItem(OX_KEY) || "null");
        if (!req) { goIdle(); return; }

        if (req.backendId) {
          api(`/relevos/${req.backendId}`)
            .then((backendRelevo) => {
              if (!backendRelevo) return;

              if (backendRelevo.estado === "en_curso") {
                const volName = backendRelevo.voluntario_nombre
                  ? `${backendRelevo.voluntario_nombre} ${backendRelevo.voluntario_apellido_paterno || ""}`.trim()
                  : "Voluntario asignado";
                setCurrentVol({ name: volName, initials: getInitials(volName || "Voluntario") });
                clearInterval(pollRef.current);
                startTimer();
                setOxState("matched");
                return;
              }

              if (backendRelevo.estado === "cancelado") {
                localStorage.removeItem(OX_KEY);
                goIdle();
                return;
              }

              if (backendRelevo.estado === "completado") {
                completeRelevo();
              }
            })
            .catch(() => {});
          return;
        }

        if (req.status === "active") {
          clearInterval(pollRef.current);
          startTimer();
          setOxState("matched");
        }
      }, 1500);
      return () => clearInterval(pollRef.current);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oxState]);

  useEffect(() => {
    if (oxState === "matched") {
      pollRef.current = setInterval(() => {
        const req = JSON.parse(localStorage.getItem(OX_KEY) || "null");
        if (!req) {
          goIdle();
          return;
        }
        if (!req.backendId) return;

        api(`/relevos/${req.backendId}`)
          .then((backendRelevo) => {
            if (!backendRelevo) return;

            if (backendRelevo.estado === "completado") {
              clearInterval(pollRef.current);
              completeRelevo();
              return;
            }

            if (backendRelevo.estado === "cancelado") {
              clearInterval(pollRef.current);
              localStorage.removeItem(OX_KEY);
              goIdle();
            }
          })
          .catch(() => {});
      }, 1500);
      return () => clearInterval(pollRef.current);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oxState]);

  const circumference = CIRCUMFERENCE;
  const dashoffset = circumference * (1 - secsLeft / TOTAL_SECS);

  return (
    <div className="ox-screen">
      <header className="ox-header">
        <h1 className="ox-title">{t("common.oxygen")}</h1>
        <img src="/images/logo.jpeg" alt="McMoments" className="header-logo"
          onError={e => { e.target.style.display = "none"; }} />
      </header>

      {oxState === "idle" && (
        <div className="ox-state">
          <div className="ox-idle-hero">
            <div className="ox-outer-ring">
              <button className="ox-main-btn" onClick={requestOxigeno}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="40" height="40">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span className="ox-main-label">{t("dashboard.needBreath")}</span>
              </button>
            </div>
            <div className="ox-info-row">
              <span className="ox-info-pill">25 min</span>
              <span className="ox-info-pill">{room}</span>
            </div>
            <p className="ox-idle-desc">{t("dashboard.oxygenIdleDesc")}</p>
          </div>
          <div className="ox-history-section">
            <h3 className="ox-section-title">{t("dashboard.recentReliefs")}</h3>
            <div className="ox-history-card">
              {history.length === 0 && <p className="ox-history-empty">{t("dashboard.noReliefsYet")}</p>}
              {history.map((h, i) => {
                const d = new Date(h.date);
                const MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
                const dateStr = d.getDate() + ' ' + MONTHS[d.getMonth()];
                return (
                  <div key={i} className="ox-history-item">
                    <div className="ox-history-avatar">{h.initials || "?"}</div>
                    <div className="ox-history-body">
                      <span className="ox-history-vol">{h.voluntario}</span>
                      <span className="ox-history-date">{dateStr} · {h.duration} min</span>
                    </div>
                    <span className="ox-history-badge">✓</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {oxState === "searching" && (
        <div className="ox-state">
          <div className="ox-middle">
            <div className="ox-pulse-wrap">
              <div className="ox-pulse-ring ox-pr-1" /><div className="ox-pulse-ring ox-pr-2" /><div className="ox-pulse-ring ox-pr-3" />
              <div className="ox-pulse-core">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="30" height="30">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
              </div>
            </div>
            <h2 className="ox-state-title">{t("dashboard.searchingVolunteers")}</h2>
            <p className="ox-state-desc">{t("dashboard.searchingDesc")}</p>
            <button className="ox-cancel-btn" onClick={cancelRequest}>{t("dashboard.cancelRequest")}</button>
          </div>
        </div>
      )}

      {oxState === "no-vol" && (
        <div className="ox-state">
          <div className="ox-middle">
            <div className="ox-emoji-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="52" height="52">
                <circle cx="12" cy="12" r="10"/>
                <path d="M16 16s-1.5-2-4-2-4 2-4 2"/>
                <line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>
              </svg>
            </div>
            <h2 className="ox-state-title">{t("dashboard.noVolunteers")}</h2>
            <p className="ox-state-desc">{t("dashboard.noVolunteersDesc")}</p>
            <button className="ox-action-btn" onClick={goIdle}>{t("dashboard.understood")}</button>
          </div>
        </div>
      )}

      {oxState === "enroute" && currentVol && (
        <div className="ox-state">
          <div className="ox-middle">
            <div className="ox-vol-card">
              <div className="ox-vol-avatar">{currentVol.initials}</div>
              <div className="ox-vol-info">
                <h2 className="ox-vol-name">{currentVol.name}</h2>
                <p className="ox-vol-sub">{t("dashboard.confirmedVolunteer")}</p>
              </div>
              <div className="ox-vol-check">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
            </div>
            <div className="ox-enroute-hero">
              <div className="ox-walk-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="48" height="48">
                  <circle cx="12" cy="4" r="2"/>
                  <path d="M9 12l-2 7"/><path d="M15 12l2 7"/>
                  <path d="M9 12l3-4 3 4"/><path d="M9 17l-1.5 2H15l-1.5-2"/>
                </svg>
              </div>
              <div className="ox-enroute-dots"><span /><span /><span /></div>
              <div className="ox-room-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="44" height="44">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
              </div>
            </div>
            <h2 className="ox-state-title">{t("dashboard.volunteerOnWay")}</h2>
            <p className="ox-state-desc">{t("dashboard.enRouteDesc")}</p>
            <button className="ox-cancel-btn" onClick={cancelRequest}>{t("dashboard.cancelRequest")}</button>
          </div>
        </div>
      )}

      {oxState === "matched" && currentVol && (
        <div className="ox-state">
          <div className="ox-matched-content">
            <div className="ox-matched-status">
              <span className="ox-status-dot" />
              <span className="ox-status-text">{t("dashboard.confirmedRelief")}</span>
            </div>
            <div className="ox-vol-card">
              <div className="ox-vol-avatar">{currentVol.initials}</div>
              <div className="ox-vol-info">
                <h2 className="ox-vol-name">{currentVol.name} {t("dashboard.coming")}</h2>
                <p className="ox-vol-sub">{t("dashboard.volunteerRoom", { room })}</p>
              </div>
              <div className="ox-vol-check">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
            </div>
            <div className="ox-timer-section">
              <p className="ox-timer-section-label">{t("dashboard.restTime")}</p>
              <div className="ox-timer-wrap">
                <div className="ox-timer-inner">
                  <svg className="ox-timer-ring" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="54" className="ox-timer-bg" />
                    <circle cx="60" cy="60" r="54" className={`ox-timer-progress${secsLeft <= 300 ? " timer-warning" : ""}`}
                      transform="rotate(-90,60,60)"
                      style={{ strokeDasharray: circumference, strokeDashoffset: dashoffset }} />
                  </svg>
                  <div className="ox-timer-overlay">
                    <span className="ox-timer-digits">{formatMins(secsLeft)}</span>
                    <span className="ox-timer-label">{t("volunteer.remaining")}</span>
                  </div>
                </div>
              </div>
            </div>
            {secsLeft <= 300 && (
              <div className="ox-warning-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                <span>{t("dashboard.reliefEndsFiveMin")}</span>
              </div>
            )}
            <button className="ox-cancel-btn" onClick={cancelMatchedRequest}>{t("dashboard.finishRelief")}</button>
          </div>
        </div>
      )}

      {oxState === "completed" && (
        <div className="ox-state">
          <div className="ox-middle">
            <div className="ox-check-circle">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" width="44" height="44">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <h2 className="ox-state-title">{t("dashboard.reliefCompleted")} ✓</h2>
            <p className="ox-state-desc">{t("dashboard.thanksSelfcare")}</p>
            <div className="ox-completed-pills">
              <span className="ox-completed-pill">25 {t("common.minutesShort")}</span>
              {currentVol && <span className="ox-completed-pill">{currentVol.name}</span>}
            </div>
            <button className="ox-action-btn" onClick={goIdle}>{t("volunteer.goBack")}</button>
          </div>
        </div>
      )}

      <CuidadorNav active="oxigeno" />
    </div>
  );
}
