import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../../api";
import { getSession } from "../../lib/session";
import { formatDate } from "../../lib/utils";
import CuidadorNav from "../../components/CuidadorNav";
import { useI18n } from "../../lib/i18n";

const AVISOS_LOCAL = [
  { id: 1, tipo: "urgente",   titulo: "Corte de agua programado",    cuerpo: "El día miércoles 9 de abril, de 8:00 a 14:00 hrs, no habrá suministro de agua en las instalaciones. Por favor, guarden reservas con anticipación.", fecha: "2026-04-07", leido: false },
  { id: 2, tipo: "general",   titulo: "Cambio de horario en recepción", cuerpo: "A partir del lunes 13 de abril, recepción atenderá de 7:00 a 22:00 hrs (antes era 6:00 – 23:00). Para emergencias, ext. 100 sigue disponible las 24h.", fecha: "2026-04-06", leido: false },
  { id: 3, tipo: "actividad", titulo: 'Cuentacuentos: "El viaje del colibrí"', cuerpo: "Este viernes 11 de abril a las 9:00 hrs en el Auditorio B. Actividad para todos los residentes. ¡No se lo pierdan!", fecha: "2026-04-05", leido: true },
  { id: 4, tipo: "general",   titulo: "Mantenimiento de elevadores", cuerpo: "Los elevadores 2 y 3 estarán fuera de servicio el jueves 10 de abril de 9:00 a 13:00 hrs por mantenimiento preventivo.", fecha: "2026-04-04", leido: true },
  { id: 5, tipo: "actividad", titulo: "Taller de manualidades",      cuerpo: "Todos los martes de abril, 10:00–11:30 hrs, Sala de usos múltiples. Materiales incluidos. Costo: sin costo para residentes.", fecha: "2026-04-03", leido: true },
  { id: 6, tipo: "urgente",   titulo: "Simulacro de evacuación",     cuerpo: "El lunes 14 de abril a las 11:00 hrs se realizará un simulacro de evacuación. Por favor, sigan las indicaciones del personal de seguridad.", fecha: "2026-04-02", leido: false },
];

const TIPO_META = {
  urgente:   { label: "Urgente",   bg: "rgb(179,65,53)" },
  general:   { label: "General",   bg: "#000" },
  actividad: { label: "Actividad", bg: "#c9a227" },
};

export default function AvisosPage() {
  const { t } = useI18n();
  const sess = getSession();
  if (!sess || sess.role !== "cuidador") return <Navigate to="/" replace />;

  const [filter, setFilter] = useState("all");
  const [avisos, setAvisos] = useState(() => AVISOS_LOCAL);

  useEffect(() => {
    api("/avisos").then(data => {
      if (data.length > 0) {
        const merged = data.map(a => ({
          id: a.id, tipo: a.prioridad === "urgente" ? "urgente" : a.categoria === "actividades" ? "actividad" : "general",
          titulo: a.titulo, cuerpo: a.contenido,
          fecha: a.fecha_publicacion?.slice(0, 10) || "2026-04-08", leido: false,
        }));
        setAvisos(prev => {
          const ids = new Set(prev.map(a => a.id));
          return [...merged.filter(a => !ids.has(a.id)), ...prev];
        });
      }
    }).catch(() => {});
  }, []);

  const markRead = id => setAvisos(prev => prev.map(a => a.id === id ? { ...a, leido: true } : a));

  const filtered = filter === "all" ? avisos : avisos.filter(a => a.tipo === filter);

  return (
    <div className="av-screen">
      <header className="av-header">
        <h1 className="av-title">{t("common.notices")}</h1>
        <img src="/images/logo.jpeg" alt="McMoments" className="header-logo"
          onError={e => { e.target.style.display = "none"; }} />
      </header>

      <div className="filter-bar">
        {[["all", t("dashboard.all")],["urgente", t("dashboard.urgent")],["general", t("dashboard.general")],["actividad", t("dashboard.activities")]].map(([v, l]) => (
          <button key={v} className={`filter-btn${filter === v ? " active" : ""}`}
            onClick={() => setFilter(v)}>{l}</button>
        ))}
      </div>

      <main className="avisos-list">
        {filtered.length === 0 && (
          <div className="avisos-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="48" height="48">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <p>{t("dashboard.noNoticesCategory")}</p>
          </div>
        )}
        {filtered.map(av => {
          const metaBase = TIPO_META[av.tipo] || TIPO_META.general;
          const labels = {
            urgente: t("dashboard.urgent"),
            general: t("dashboard.general"),
            actividad: t("dashboard.activities"),
          };
          const meta = { ...metaBase, label: labels[av.tipo] || metaBase.label };
          return (
            <article key={av.id} className={`aviso-card${av.leido ? " leido" : ""}`}>
              <div className="aviso-top">
                <span className="aviso-badge" style={{ background: meta.bg }}>{meta.label}</span>
                {!av.leido && <span className="aviso-dot-unread" />}
              </div>
              <h2 className="aviso-titulo">{av.titulo}</h2>
              <p className="aviso-cuerpo">{av.cuerpo}</p>
              <div className="aviso-footer">
                <span className="aviso-fecha">{formatDate(av.fecha)}</span>
                {!av.leido
                  ? <button className="aviso-leido-btn" onClick={() => markRead(av.id)}>{t("dashboard.markRead")}</button>
                  : <span className="aviso-leido-label">{t("dashboard.readDone")} ✓</span>
                }
              </div>
            </article>
          );
        })}
      </main>

      <CuidadorNav active="avisos" />
    </div>
  );
}
