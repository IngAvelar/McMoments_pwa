import { Navigate, Route, Routes } from "react-router-dom";
import WelcomePage from "./pages/WelcomePage";
import AccessPage from "./pages/AccessPage";
import LoginPage from "./pages/LoginPage";
import AdminPage from "./pages/AdminPage";
import VoluntarioPage from "./pages/VoluntarioPage";
import DashboardHome from "./pages/dashboard/DashboardHome";
import AgendaPage from "./pages/dashboard/AgendaPage";
import AvisosPage from "./pages/dashboard/AvisosPage";
import OxigenoPage from "./pages/dashboard/OxigenoPage";
import PerfilPage from "./pages/dashboard/PerfilPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/acceso" element={<AccessPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/voluntario" element={<VoluntarioPage />} />
      <Route path="/dashboard" element={<DashboardHome />} />
      <Route path="/dashboard/agenda" element={<AgendaPage />} />
      <Route path="/dashboard/avisos" element={<AvisosPage />} />
      <Route path="/dashboard/oxigeno" element={<OxigenoPage />} />
      <Route path="/dashboard/perfil" element={<PerfilPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}


