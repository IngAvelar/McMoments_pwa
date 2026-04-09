import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { getSession, clearSession } from "../../lib/session";
import { getInitials } from "../../lib/utils";
import { IconUser, IconCalendar } from "../../components/icons";
import CuidadorNav from "../../components/CuidadorNav";
import { useI18n } from "../../lib/i18n";

export default function PerfilPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const sess = getSession();
  const [notifOn, setNotifOn] = useState(true);
  const [lightOn, setLightOn] = useState(true);
  if (!sess || sess.role !== "cuidador") return <Navigate to="/" replace />;

  const profile = JSON.parse(localStorage.getItem("mcmoments_profile") || "null");
  const initials = sess.initials || getInitials(sess.name || "?");

  return (
    <div className="pf-screen">
      <header className="pf-header">
        <h1 className="pf-title">{t("common.profile")}</h1>
        <img src="/images/logo.jpeg" alt="McMoments" className="header-logo"
          onError={e => { e.target.style.display = "none"; }} />
      </header>

      <section className="pf-hero">
        <div className="pf-avatar">{initials}</div>
        <div className="pf-hero-info">
          <h2 className="pf-name">{sess.name}</h2>
          <span className="pf-badge">{t("profile.resident")}</span>
        </div>
        {profile?.habitacion && (
          <p className="pf-room">{t("profile.roomWithNumber", { room: profile.habitacion })}</p>
        )}
      </section>

      <div className="pf-content">
        {profile?.menor_nombre && (
          <div className="pf-section">
            <h3 className="pf-section-title">{t("profile.patientInCharge")}</h3>
            <div className="pf-card">
              <div className="pf-patient-hero">
                <div className="pf-patient-avatar">
                  {getInitials(profile.menor_nombre)}
                </div>
                <div className="pf-patient-info">
                  <span className="pf-patient-name">{profile.menor_nombre}</span>
                  <span className="pf-patient-rel">{t("profile.patient")} · {t("profile.patientAge", { age: profile.menor_edad || "??" })}</span>
                </div>
              </div>
              {profile.menor_hospital && (
                <>
                  <div className="pf-divider" />
                  <div className="pf-row">
                    <span className="pf-row-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2"/>
                        <line x1="12" y1="9" x2="12" y2="15"/><line x1="9" y1="12" x2="15" y2="12"/>
                      </svg>
                    </span>
                    <div className="pf-row-body">
                      <span className="pf-row-label">{t("profile.hospital")}</span>
                      <span className="pf-row-value">{profile.menor_hospital}</span>
                    </div>
                  </div>
                </>
              )}
              {profile.menor_diagnostico_general && (
                <>
                  <div className="pf-divider" />
                  <div className="pf-row">
                    <span className="pf-row-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                      </svg>
                    </span>
                    <div className="pf-row-body">
                      <span className="pf-row-label">{t("profile.diagnosis")}</span>
                      <span className="pf-row-value">{profile.menor_diagnostico_general}</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <div className="pf-section">
          <h3 className="pf-section-title">{t("profile.myData")}</h3>
          <div className="pf-card">
            <div className="pf-row">
              <span className="pf-row-icon"><IconUser /></span>
              <div className="pf-row-body">
                <span className="pf-row-label">{t("profile.fullName")}</span>
                <span className="pf-row-value">{sess.name}</span>
              </div>
            </div>
            {profile?.habitacion && (
              <>
                <div className="pf-divider" />
                <div className="pf-row">
                  <span className="pf-row-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="3"/>
                      <path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>
                    </svg>
                  </span>
                  <div className="pf-row-body">
                    <span className="pf-row-label">{t("profile.room")}</span>
                    <span className="pf-row-value">{t("profile.roomFloorValue", { room: profile.habitacion, floor: profile.piso })}</span>
                  </div>
                </div>
              </>
            )}
            {profile?.fecha_ingreso && (
              <>
                <div className="pf-divider" />
                <div className="pf-row">
                  <span className="pf-row-icon"><IconCalendar /></span>
                  <div className="pf-row-body">
                    <span className="pf-row-label">{t("profile.admissionDate")}</span>
                    <span className="pf-row-value">{profile.fecha_ingreso}</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {profile?.emergencia_nombre && (
          <div className="pf-section">
            <h3 className="pf-section-title">{t("profile.emergencyContact")}</h3>
            <div className="pf-card">
              <div className="pf-row">
                <span className="pf-row-icon"><IconUser /></span>
                <div className="pf-row-body">
                  <span className="pf-row-label">{t("profile.name")}</span>
                  <span className="pf-row-value">{profile.emergencia_nombre}</span>
                </div>
              </div>
              {profile.emergencia_telefono && (
                <>
                  <div className="pf-divider" />
                  <div className="pf-row">
                    <span className="pf-row-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.86 19.86 0 0 1 3.08 4.18 2 2 0 0 1 5.07 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                      </svg>
                    </span>
                    <div className="pf-row-body">
                      <span className="pf-row-label">{t("profile.phone")}</span>
                      <span className="pf-row-value">{profile.emergencia_telefono}</span>
                    </div>
                    <a href={`tel:${profile.emergencia_telefono}`} className="pf-call-btn">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.86 19.86 0 0 1 3.08 4.18 2 2 0 0 1 5.07 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L9.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                      </svg>
                    </a>
                  </div>
                </>
              )}
              {profile.emergencia_parentesco && (
                <>
                  <div className="pf-divider" />
                  <div className="pf-row">
                    <span className="pf-row-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                        <circle cx="9" cy="7" r="4"/>
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
                      </svg>
                    </span>
                    <div className="pf-row-body">
                      <span className="pf-row-label">{t("profile.relationship")}</span>
                      <span className="pf-row-value">{profile.emergencia_parentesco}</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <div className="pf-section">
          <h3 className="pf-section-title">{t("profile.preferences")}</h3>
          <div className="pf-card">
            <div className="pf-row pf-row-toggle">
              <span className="pf-row-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
              </span>
              <div className="pf-row-body">
                <span className="pf-row-label">{t("profile.notifications")}</span>
                <span className="pf-row-sublabel">{t("profile.urgentNoticesScreen")}</span>
              </div>
              <label className="pf-toggle" aria-label={t("profile.ariaEnableNotifications")}>
                <input type="checkbox" checked={notifOn} onChange={e => setNotifOn(e.target.checked)} />
                <span className="pf-toggle-slider"></span>
              </label>
            </div>
            <div className="pf-divider" />
            <div className="pf-row pf-row-toggle">
              <span className="pf-row-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5"/>
                  <line x1="12" y1="1" x2="12" y2="3"/>
                  <line x1="12" y1="21" x2="12" y2="23"/>
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                  <line x1="1" y1="12" x2="3" y2="12"/>
                  <line x1="21" y1="12" x2="23" y2="12"/>
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                </svg>
              </span>
              <div className="pf-row-body">
                <span className="pf-row-label">{t("profile.lightMode")}</span>
                <span className="pf-row-sublabel">{t("profile.lightUi")}</span>
              </div>
              <label className="pf-toggle" aria-label={t("profile.ariaLightMode")}>
                <input type="checkbox" checked={lightOn} onChange={e => setLightOn(e.target.checked)} />
                <span className="pf-toggle-slider"></span>
              </label>
            </div>
          </div>
        </div>

        <button className="pf-logout-btn" onClick={() => { clearSession(); navigate("/"); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          {t("common.closeSession")}
        </button>

        <p className="pf-version">{t("common.appName")} v1.0 · {t("admin.houseName")}</p>
      </div>

      <CuidadorNav active="perfil" />
    </div>
  );
}
