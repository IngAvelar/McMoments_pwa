import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api } from "../../api";
import { getSession } from "../../lib/session";
import { DEFAULT_RULES } from "../../lib/constants";
import { IconBell } from "../../components/icons";
import CuidadorNav from "../../components/CuidadorNav";
import { useI18n } from "../../lib/i18n";

const IconHospitalCal = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2"/>
    <path d="M9 4V2M15 4V2"/>
    <line x1="12" y1="9" x2="12" y2="15"/>
    <line x1="9" y1="12" x2="15" y2="12"/>
  </svg>
);
const IconCoffee = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
    <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
    <line x1="6" y1="1" x2="6" y2="4"/>
    <line x1="10" y1="1" x2="10" y2="4"/>
    <line x1="14" y1="1" x2="14" y2="4"/>
  </svg>
);
const IconRuleUsers = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const IconRuleHouse = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);
const IconRuleNoSmoke = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="1" y1="1" x2="23" y2="23"/>
    <path d="M9 9v11a2 2 0 0 0 4 0v-7"/>
    <path d="M6.5 6.5C5.6 7.3 5 8.6 5 10c0 3 3 5 7 5 .34 0 .68-.02 1-.06"/>
  </svg>
);
const IconRuleClock = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
);
const IconDoc = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="2" width="16" height="20" rx="2"/>
    <line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="16" y2="11"/>
    <line x1="8" y1="15" x2="12" y2="15"/>
  </svg>
);
const IconCalTable = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 4h20v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4z"/>
    <path d="M8 4v4M16 4v4M2 10h20"/>
  </svg>
);

const RULE_ICONS_LIST = [<IconRuleClock />, <IconRuleUsers />, <IconRuleHouse />, <IconRuleNoSmoke />];

function localeFromLang(lang) {
  if (lang === "en") return "en-US";
  return "es-MX";
}

function eventIcon(icon, titulo) {
  const low = (titulo || "").toLowerCase();
  if (icon === "hospital" || low.includes("hospital") || low.includes("cita") || low.includes("médic")) return <IconHospitalCal />;
  if (icon === "coffee" || low.includes("vitamina") || low.includes("comedor") || low.includes("aliment")) return <IconCoffee />;
  return <IconHospitalCal />;
}

function avisoPreviewIcon(tipo) {
  if (tipo === "actividad") return <IconCalTable />;
  if (tipo === "reglamento") return <IconDoc />;
  return <IconBell />;
}

export default function DashboardHome() {
  const navigate = useNavigate();
  const { t, lang, setLang, languages } = useI18n();
  const sess = getSession();
  if (!sess || sess.role !== "cuidador") return <Navigate to="/" replace />;
  const cuidadorDbId = sess.dbId || sess.id || "cuid-1";

  const [citas, setCitas] = useState(null);
  const [notices, setNotices] = useState([]);

  useEffect(() => {
    api(`/citas?cuidadorId=${cuidadorDbId}`).then(setCitas).catch(() => setCitas([]));
    api("/avisos").then(setNotices).catch(() => {});
  }, [cuidadorDbId]);

  const now = new Date();
  const locale = localeFromLang(lang);
  const dayLabel = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(now);
  const rules = JSON.parse(localStorage.getItem("mcm_rules") || "null") || DEFAULT_RULES;

  const demoDayEvents = [
    { id: "d1", hora_inicio: "9:00", titulo: t("dashboard.activityPlaceholder"), icon: "hospital" },
    { id: "d2", hora_inicio: "14:00", titulo: "Vitamina C", icon: "coffee" },
  ];

  const dayEvents = citas && citas.length > 0 ? citas.slice(0, 3) : demoDayEvents;

  const descansoEvt = (citas || []).find(c => (c.titulo || "").toLowerCase().includes("descanso"));
  const recText = descansoEvt
    ? t("dashboard.recommendation", { time: descansoEvt.hora_inicio })
    : t("dashboard.recommendation", { time: "11:00" });

  const avisoFallback = [
    { id: "af1", tipo: "reglamento", titulo: t("dashboard.houseRules") },
    { id: "af2", tipo: "general", titulo: t("dashboard.generalNotices") },
    { id: "af3", tipo: "actividad", titulo: t("dashboard.activities") },
  ];

  const avisosPreview = notices.length > 0
    ? notices.slice(0, 3).map(a => ({
        id: a.id,
        tipo: a.prioridad === "urgente" ? "general" : a.categoria === "actividades" ? "actividad" : "general",
        titulo: a.titulo,
      }))
    : avisoFallback;

  return (
    <div className="dashboard-screen">
      <header className="greeting">
        <div className="greeting-top">
          <p className="greeting-text">{t("dashboard.hello")}, <strong>{(sess.name || "").split(" ")[0]}</strong></p>
          <img src="/images/logo.jpeg" alt="McMoments" className="header-logo"
            onError={e => { e.target.style.display = "none"; }} />
        </div>
        <label className="welcome-lang-select" aria-label={t("language.label")}>
          <div className="dash-lang-btns">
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
        </label>
      </header>

      <div className="address-card">
        <div className="address-card-header">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
          <span className="address-card-label">{t("dashboard.homeLocation")}</span>
        </div>
        <div className="address-card-body">
          <p className="address-card-name">{t("admin.residenceName")}</p>
          <p className="address-card-addr">{t("admin.residenceAddress")}</p>
        </div>
      </div>

      <main className="cards">
        <div className="card card-day">
          <h2 className="card-title">{t("dashboard.myDay")} ({dayLabel})</h2>
          <ul className="event-list">
            {dayEvents.map(c => (
              <li key={c.id} className="event-item">
                <span className="event-icon">{eventIcon(c.icon, c.titulo)}</span>
                <span className="event-time">{c.hora_inicio}</span>
                <span className="event-label">- {c.titulo}</span>
              </li>
            ))}
          </ul>
          <p className="event-recommendation">{recText}</p>
        </div>

        <div className="card card-rules">
          <h2 className="card-title card-title-dark">{t("dashboard.houseRules")}</h2>
          <ul className="notice-list">
            {rules.slice(0, 4).map((r, i) => (
              <li key={i} className="notice-item">
                <span className="notice-icon">
                  {RULE_ICONS_LIST[i] || <IconRuleClock />}
                </span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card card-notices" onClick={() => navigate("/dashboard/avisos")}>
          <h2 className="card-title card-title-dark">{t("common.notices")}</h2>
          <ul className="notice-list">
            {avisosPreview.map(a => (
              <li key={a.id} className="notice-item">
                <span className="notice-icon">{avisoPreviewIcon(a.tipo)}</span>
                <span>{a.titulo}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="emergency-banner">
          <span className="emergency-title">🚨 {t("dashboard.emergencies")}</span>
          <span className="emergency-info">{t("dashboard.emergencyInfo")}</span>
        </div>
      </main>

      <CuidadorNav active="inicio" />
    </div>
  );
}
