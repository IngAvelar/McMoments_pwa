import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSession, setSession } from "../lib/session";
import { USERS } from "../lib/constants";
import { api } from "../api";

export default function LoginPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState("admin");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState(false);

  useEffect(() => {
    const sess = getSession();
    if (sess) {
      if (sess.role === "admin") navigate("/admin", { replace: true });
      else if (sess.role === "voluntario") navigate("/voluntario", { replace: true });
      else if (sess.role === "cuidador") navigate("/dashboard", { replace: true });
    }
  }, [navigate]);

  const normalizeName = (value) =>
    (value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const handleSubmit = async e => {
    e.preventDefault();
    const u = USERS[user.trim()];
    if (!u || u.pw !== pass || u.role !== role) { setErr(true); return; }
    setErr(false);

    let dbId = null;
    if (u.role === "voluntario") {
      try {
        const vols = await api("/voluntarios");
        if (Array.isArray(vols)) {
          const fullName = normalizeName(u.name || "");
          const matched = vols.find(
            (v) => normalizeName(`${v.nombre || ""} ${v.apellido_paterno || ""}`) === fullName
          );
          dbId = matched?.id || null;
        }
      } catch {
        dbId = null;
      }
    }

    setSession({ role: u.role, name: u.name, initials: u.initials, id: user.trim(), dbId });
    navigate(u.role === "admin" ? "/admin" : "/voluntario", { replace: true });
  };

  return (
    <div className="login-screen">
      <div className="lc">
        <img src="/images/logo.jpeg" alt="McMoments" className="lc-logo"
          onError={e => { e.target.style.display = "none"; }} />
        <p className="lc-brand">McMoments</p>
        <p className="lc-sub">Panel de gestión</p>

        <div className="role-tabs">
          <button className={`role-tab${role === "admin" ? " active" : ""}`}
            onClick={() => { setRole("admin"); setErr(false); }}>
            Administrador
          </button>
          <button className={`role-tab${role === "voluntario" ? " active" : ""}`}
            onClick={() => { setRole("voluntario"); setErr(false); }}>
            Voluntario
          </button>
        </div>

        <form className="lc-form" onSubmit={handleSubmit}>
          <label className="lc-label">
            Usuario
            <input className="lc-input" type="text" value={user}
              onChange={e => setUser(e.target.value)} placeholder="Ej: admin" autoComplete="username" />
          </label>
          <label className="lc-label">
            Contraseña
            <input className="lc-input" type="password" value={pass}
              onChange={e => setPass(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          </label>
          {err && <p className="lc-err">Usuario o contraseña incorrectos</p>}
          <button className="lc-btn" type="submit">Ingresar</button>
        </form>

        <div className="demo-hint">
          <p className="demo-hint-title">Acceso demo — {role === "admin" ? "Admin" : "Voluntario"}</p>
          {role === "admin"
            ? <><p>usuario: <strong>admin</strong></p><p>contraseña: <strong>admin123</strong></p></>
            : <><p>usuario: <strong>ana.garcia</strong></p><p>contraseña: <strong>vol123</strong></p></>
          }
        </div>
      </div>
    </div>
  );
}
