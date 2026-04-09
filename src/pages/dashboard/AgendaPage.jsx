import { useState, useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";
import { getSession } from "../../lib/session";
import { EVENTS_KEY } from "../../lib/constants";
import { toYMD } from "../../lib/utils";
import { api } from "../../api";
import CuidadorNav from "../../components/CuidadorNav";
import { useI18n } from "../../lib/i18n";

const ICONS_AGENDA = {
  hospital: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/>
      <line x1="12" y1="9" x2="12" y2="15"/><line x1="9" y1="12" x2="15" y2="12"/>
    </svg>
  ),
  bed: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/>
    </svg>
  ),
  bus: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="13" rx="2"/><path d="M3 10h18"/>
      <circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/>
    </svg>
  ),
  default: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  ),
};

function defaultEvents() {
  const t0 = toYMD(new Date());
  return [
    { id: 1, date: t0, time: "09:00", title: "Hospital Infantil", note: "Ruta: Autobús (Sug. 8:30)", icon: "hospital", highlight: false },
    { id: 2, date: t0, time: "11:00", title: "DESCANSO PROTEGIDO (1hr)", note: "No agendar actividades.", icon: "bed", highlight: true },
    { id: 3, date: t0, time: "13:00", title: "Traslado a Casa", note: "", icon: "bus", highlight: false },
  ];
}

function normalizeDateValue(value) {
  if (!value) return "";
  if (value instanceof Date) return toYMD(value);
  const asText = String(value);
  if (asText.includes("T")) return asText.slice(0, 10);
  return asText.slice(0, 10);
}

function normalizeTimeValue(value) {
  if (!value) return "";
  const [hh = "00", mm = "00"] = String(value).split(":");
  return `${hh.padStart(2, "0")}:${mm.padStart(2, "0")}`;
}

export default function AgendaPage() {
  const { t, lang } = useI18n();
  const sess = getSession();
  if (!sess || sess.role !== "cuidador") return <Navigate to="/" replace />;
  const cuidadorDbId = sess.dbId || sess.id || "cuid-1";

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(toYMD(new Date()));
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ date: toYMD(new Date()), time: "", title: "", note: "", highlight: false });

  const stripRef = useRef(null);
  const touchStartX = useRef(0);
  const monthLabelRef = useRef(null);
  const profile = JSON.parse(localStorage.getItem("mcmoments_profile") || "null");

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadEvents() {
    setLoading(true);
    try {
      const citas = await api(`/citas?cuidadorId=${cuidadorDbId}`);
      const localMeta = JSON.parse(localStorage.getItem(EVENTS_KEY) || "[]");
      const merged = citas.map(c => {
        const meta = localMeta.find(l => l.id === c.id) || {};
        return {
          id: c.id,
          date: normalizeDateValue(c.fecha),
          time: normalizeTimeValue(c.hora_inicio),
          title: c.titulo,
          note: c.notas || "",
          icon: meta.icon || "hospital",
          highlight: meta.highlight || false,
        };
      });
      if (merged.length) {
        setEvents(merged);
        localStorage.setItem(EVENTS_KEY, JSON.stringify(merged));
      } else {
        loadLocal();
      }
    } catch {
      loadLocal();
    }
    setLoading(false);
  }

  function loadLocal() {
    const stored = JSON.parse(localStorage.getItem(EVENTS_KEY) || "null");
    if (stored && stored.length) {
      setEvents(stored);
    } else {
      const def = defaultEvents();
      localStorage.setItem(EVENTS_KEY, JSON.stringify(def));
      setEvents(def);
    }
  }

  const saveLocal = evts => {
    setEvents(evts);
    localStorage.setItem(EVENTS_KEY, JSON.stringify(evts));
  };

  const addEvent = async () => {
    if (!form.title.trim() || !form.time) return;
    const newEvt = {
      id: Date.now(),
      date: form.date,
      time: form.time,
      title: form.title,
      note: form.note,
      icon: "default",
      highlight: form.highlight,
    };
    try {
      const created = await api("/citas", {
        method: "POST",
        body: JSON.stringify({
          cuidador_id: cuidadorDbId,
          titulo: form.title,
          hospital: profile?.menor_hospital || "Hospital no especificado",
          fecha: form.date,
          hora_inicio: form.time,
          hora_fin_estimada: form.time,
          duracion_estimada_min: 60,
          notas: form.note || null,
        }),
      });
      newEvt.id = created.id;
    } catch { /* keep local id */ }
    const updated = [...events, newEvt];
    saveLocal(updated);
    setShowModal(false);
    setForm({ date: selectedDate, time: "", title: "", note: "", highlight: false });
  };

  // Week calculation
  const selD = new Date(selectedDate + "T00:00:00");
  const dow = selD.getDay();
  const sunday = new Date(selD);
  sunday.setDate(selD.getDate() - dow);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + i);
    return d;
  });
  const endOfWeek = weekDays[6];
  const locale = lang === "en" ? "en-US" : "es-MX";
  const startMo = new Intl.DateTimeFormat(locale, { month: "long" }).format(sunday);
  const endMo = new Intl.DateTimeFormat(locale, { month: "long" }).format(endOfWeek);
  const yr = endOfWeek.getFullYear();
  const monthLabel = startMo === endMo ? `${startMo} ${yr}` : `${startMo} / ${endMo} ${yr}`;
  const todayYMD = toYMD(new Date());

  const dayEvents = events
    .filter(e => e.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  // Swipe to change week
  const handleTouchStart = e => {
    touchStartX.current = e.touches[0].clientX;
    if (stripRef.current) stripRef.current.style.transition = "none";
  };

  const handleTouchMove = e => {
    if (!stripRef.current) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    stripRef.current.style.transform = `translateX(${dx}px)`;
  };

  const handleTouchEnd = e => {
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const wrap = stripRef.current?.parentElement;
    const W = wrap ? wrap.offsetWidth : 320;

    if (Math.abs(dx) < 50) {
      if (stripRef.current) {
        stripRef.current.style.transition = "transform .25s cubic-bezier(.25,.8,.25,1)";
        stripRef.current.style.transform = "translateX(0)";
      }
      return;
    }

    const goForward = dx < 0;
    if (stripRef.current) {
      stripRef.current.style.transition = "transform .2s cubic-bezier(.4,0,.6,1)";
      stripRef.current.style.transform = `translateX(${goForward ? -W : W}px)`;
    }
    if (monthLabelRef.current) monthLabelRef.current.classList.add("fading");

    setTimeout(() => {
      const d = new Date(selectedDate + "T00:00:00");
      d.setDate(d.getDate() + (goForward ? 7 : -7));
      const newDate = toYMD(d);
      setSelectedDate(newDate);
      setForm(p => ({ ...p, date: newDate }));

      if (stripRef.current) {
        stripRef.current.style.transition = "none";
        stripRef.current.style.transform = `translateX(${goForward ? W : -W}px)`;
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (stripRef.current) {
          stripRef.current.style.transition = "transform .25s cubic-bezier(.25,.8,.25,1)";
          stripRef.current.style.transform = "translateX(0)";
        }
        if (monthLabelRef.current) monthLabelRef.current.classList.remove("fading");
      }));
    }, 200);
  };

  return (
    <div className="ag-screen">
      <header className="ag-header">
        <h1 className="ag-title">{t("dashboard.smartAgenda")}</h1>
        <img src="/images/logo.jpeg" alt="McMoments" className="header-logo"
          onError={e => { e.target.style.display = "none"; }} />
      </header>

      <div className="week-header">
        <div className="week-month-bar">
          <span className="week-month-label" ref={monthLabelRef}>{monthLabel}</span>
        </div>
        <div className="week-strip-wrap">
          <div className="week-strip" ref={stripRef}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}>
            {weekDays.map(d => {
              const ymd = toYMD(d);
              const isSelected = ymd === selectedDate;
              const isToday = ymd === todayYMD;
              return (
                <button key={ymd}
                  className={`wd-col${isSelected ? " active" : ""}${isToday && !isSelected ? " today" : ""}`}
                  onClick={() => { setSelectedDate(ymd); setForm(p => ({ ...p, date: ymd })); }}>
                  <span className="wd-letter">{new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(d).slice(0, 1).toUpperCase()}</span>
                  <span className="wd-circle"><span className="wd-num">{d.getDate()}</span></span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="date-search">
        <svg className="date-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2"/>
          <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
        <label className="date-search-label" htmlFor="date-picker">{t("dashboard.searchDate")}</label>
        <input type="date" id="date-picker" className="date-input" value={selectedDate}
          onChange={e => {
            if (!e.target.value) return;
            setSelectedDate(e.target.value);
            setForm(p => ({ ...p, date: e.target.value }));
          }} />
      </div>

      <main className="timeline">
        {loading && <p className="tl-empty">{t("common.loading")}</p>}
        {!loading && dayEvents.length === 0 && (
          <p className="tl-empty">
            {t("dashboard.noEvents")}<br />
            <strong>{new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(selD)}</strong>
          </p>
        )}
        {!loading && dayEvents.map((ev, idx) => {
          const isLast = idx === dayEvents.length - 1;
          const icon = ICONS_AGENDA[ev.icon] || ICONS_AGENDA.default;
          return (
            <div key={ev.id} className="tl-row">
              <div className="tl-left">
                <div className={`tl-icon-circle${ev.highlight ? " tl-icon-hl" : ""}`}>{icon}</div>
                <div className={`tl-vline${isLast ? " tl-vline-last" : ""}`}></div>
              </div>
              <div className={`tl-right${ev.highlight ? " tl-right-gold" : ""}`}>
                <span className="tl-time-title"><strong>{ev.time} - {ev.title}</strong></span>
                {ev.note && <span className="tl-note">{ev.note}</span>}
              </div>
            </div>
          );
        })}
      </main>

      <button className="fab" aria-label={t("dashboard.newEvent")}
        onClick={() => {
          setForm({ date: selectedDate, time: "", title: "", note: "", highlight: false });
          setShowModal(true);
        }}>+</button>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">{t("dashboard.newEvent")}</h2>
            <label className="modal-label">{t("dashboard.date")}
              <input type="date" className="modal-input" value={form.date}
                onChange={e => setForm({ ...form, date: e.target.value })} />
            </label>
            <label className="modal-label">{t("dashboard.time")}
              <input type="time" className="modal-input" value={form.time}
                onChange={e => setForm({ ...form, time: e.target.value })} />
            </label>
            <label className="modal-label">{t("dashboard.activity")}
              <input type="text" className="modal-input" value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder={t("dashboard.activityPlaceholder")} />
            </label>
            <label className="modal-label">{t("dashboard.noteOptional")}
              <textarea className="modal-input modal-textarea" value={form.note}
                onChange={e => setForm({ ...form, note: e.target.value })}
                placeholder={t("dashboard.notePlaceholder")} />
            </label>
            <label className="modal-label modal-highlight-label">
              <input type="checkbox" checked={form.highlight}
                onChange={e => setForm({ ...form, highlight: e.target.checked })} />
              {t("dashboard.protectedMark")}
            </label>
            <div className="modal-actions">
              <button className="modal-btn modal-cancel" onClick={() => setShowModal(false)}>{t("common.cancel")}</button>
              <button className="modal-btn modal-save" onClick={addEvent}>{t("common.save")}</button>
            </div>
          </div>
        </div>
      )}

      <CuidadorNav active="agenda" />
    </div>
  );
}
