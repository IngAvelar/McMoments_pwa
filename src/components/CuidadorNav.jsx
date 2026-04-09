import { useNavigate } from "react-router-dom";
import { IconGrid, IconCalendar, IconOxygen, IconBell, IconUser } from "./icons";
import { useI18n } from "../lib/i18n";

export default function CuidadorNav({ active }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  return (
    <nav className="bottom-nav">
      <button className={`nav-item${active === "inicio" ? " active" : ""}`} onClick={() => navigate("/dashboard")}>
        <span className="nav-icon-circle"><IconGrid /></span>
        <span className="nav-label">{t("common.home")}</span>
      </button>
      <button className={`nav-item${active === "agenda" ? " active" : ""}`} onClick={() => navigate("/dashboard/agenda")}>
        <span className="nav-icon-circle"><IconCalendar /></span>
        <span className="nav-label">{t("common.agenda")}</span>
      </button>
      <button className="nav-item nav-oxygen" onClick={() => navigate("/dashboard/oxigeno")}>
        <span className="nav-icon-wrap"><IconOxygen /></span>
        <span className="nav-label nav-label-oxygen">{t("common.oxygen")}</span>
      </button>
      <button className={`nav-item${active === "avisos" ? " active" : ""}`} onClick={() => navigate("/dashboard/avisos")}>
        <span className="nav-icon-circle"><IconBell /></span>
        <span className="nav-label">{t("common.notices")}</span>
      </button>
      <button className={`nav-item${active === "perfil" ? " active" : ""}`} onClick={() => navigate("/dashboard/perfil")}>
        <span className="nav-icon-circle"><IconUser /></span>
        <span className="nav-label">{t("common.profile")}</span>
      </button>
    </nav>
  );
}
