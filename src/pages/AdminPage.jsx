import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api";
import { getSession, clearSession } from "../lib/session";
import { getInitials } from "../lib/utils";
import { DEFAULT_RULES } from "../lib/constants";
import {
  IconSearch,
  IconQR,
  IconTrash,
  IconUsers,
  IconBadge,
  IconBell,
  IconList,
  IconUser,
  IconLogout,
  IconCopy,
  IconEdit,
} from "../components/icons";

const PHONE_RE = /^[0-9+()\-\s]{7,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TIPO_META = {
  urgente: { bg: "rgb(179,65,53)", label: "Urgente" },
  general: { bg: "#000", label: "General" },
  actividad: { bg: "#c9a227", label: "Actividad" },
};

function buildCgForm() {
  return {
    nombre: "",
    apellido_paterno: "",
    apellido_materno: "",
    lada: "+52",
    telefono: "",
    email: "",
    idioma_preferido: "es",
    habitacion: "",
    piso: "1",
    fecha_ingreso: new Date().toISOString().slice(0, 10),
    fecha_salida: "",
    menor_nombre: "",
    menor_edad: "",
    menor_hospital: "",
    menor_diagnostico_general: "",
    emergencia_nombre: "",
    emergencia_lada: "+52",
    emergencia_telefono: "",
    emergencia_parentesco: "",
  };
}

function buildVolForm() {
  return {
    nombre: "",
    apellido_paterno: "",
    apellido_materno: "",
    lada: "+52",
    telefono: "",
    email: "",
    direccion: "",
    usuario: "",
    password: "",
    estado: "activo",
  };
}

function defaultRulesFallback() {
  return DEFAULT_RULES.map((texto, idx) => ({
    id: `local-${idx + 1}`,
    texto,
    orden: idx + 1,
    activa: 1,
  }));
}

function getAvisoTone(a) {
  if (a.prioridad === "urgente") return "urgente";
  if (a.categoria === "actividades") return "actividad";
  return "general";
}

export default function AdminPage() {
  const navigate = useNavigate();
  const sess = getSession();
  if (!sess || sess.role !== "admin") return <Navigate to="/login" replace />;

  const [activeTab, setActiveTab] = useState("familias");
  const [cuidadores, setCuidadores] = useState([]);
  const [voluntarios, setVoluntarios] = useState([]);
  const [avisos, setAvisos] = useState([]);
  const [rules, setRules] = useState(defaultRulesFallback);

  const [cgQ, setCgQ] = useState("");
  const [volQ, setVolQ] = useState("");
  const [feedback, setFeedback] = useState("");

  const [cgModal, setCgModal] = useState(false);
  const [volModal, setVolModal] = useState(false);
  const [avModal, setAvModal] = useState(false);
  const [ruModal, setRuModal] = useState(false);
  const [qrModal, setQrModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [cgStep, setCgStep] = useState(1);
  const [cgMaxStep, setCgMaxStep] = useState(1);
  const [editingCgId, setEditingCgId] = useState(null);
  const [editingAvId, setEditingAvId] = useState(null);

  const [cgForm, setCgForm] = useState(buildCgForm);
  const [volForm, setVolForm] = useState(buildVolForm);
  const [avForm, setAvForm] = useState({ tipo: "general", texto: "" });
  const [newRule, setNewRule] = useState("");
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [volStep, setVolStep] = useState(1);
  const [volMaxStep, setVolMaxStep] = useState(1);
  const [editingVolId, setEditingVolId] = useState(null);

  const [cgErrors, setCgErrors] = useState({});
  const [volErrors, setVolErrors] = useState({});
  const [avErrors, setAvErrors] = useState({});
  const [ruleError, setRuleError] = useState("");
  const [ruleInputError, setRuleInputError] = useState(false);

  const VOL_STEP_LABELS = [
    "",
    "Paso 1 de 2 · Datos del voluntario",
    "Paso 2 de 2 · Acceso al sistema",
  ];

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      const [cgRes, volRes, avRes, rulesRes] = await Promise.allSettled([
        api("/cuidadores"),
        api("/voluntarios"),
        api("/avisos"),
        api("/reglas"),
      ]);

      if (!mounted) return;

      if (cgRes.status === "fulfilled") setCuidadores(cgRes.value);
      if (volRes.status === "fulfilled") setVoluntarios(volRes.value);
      if (avRes.status === "fulfilled") setAvisos(avRes.value);
      if (
        rulesRes.status === "fulfilled" &&
        Array.isArray(rulesRes.value) &&
        rulesRes.value.length > 0
      ) {
        setRules(rulesRes.value);
      }
    };

    loadData().catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const filteredCG = useMemo(() => {
    const q = cgQ.trim().toLowerCase();
    if (!q) return cuidadores;
    return cuidadores.filter((c) =>
      `${c.nombre || ""} ${c.apellido_paterno || ""} ${c.apellido_materno || ""} ${c.habitacion || ""} ${c.piso || ""} ${c.menor_nombre || ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [cuidadores, cgQ]);

  const filteredVOL = useMemo(() => {
    const q = volQ.trim().toLowerCase();
    if (!q) return voluntarios;
    return voluntarios.filter((v) =>
      `${v.nombre || ""} ${v.apellido_paterno || ""} ${v.apellido_materno || ""} ${v.telefono || ""} ${v.email || ""} ${v.direccion || ""} ${v.usuario || ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [voluntarios, volQ]);

  const resetCgForm = () => {
    setCgForm(buildCgForm());
    setCgErrors({});
  };

  const resetVolForm = () => {
    setVolForm(buildVolForm());
    setVolErrors({});
  };

  const openQrModalForCuidador = (row) => {
    if (!row) return;

    const token = (row.token_acceso || "").trim();
    if (!token) {
      setFeedback("No se encontro token de acceso para este cuidador.");
      return;
    }

    const name = `${row.nombre || ""} ${row.apellido_paterno || ""}`.trim();
    setQrModal({
      id: row.id,
      name: name || "Cuidador",
      token,
      publicId: (row.public_id || "").trim(),
      role: "cuidador",
    });
  };

  const openQrModalForVoluntario = (row) => {
    if (!row) return;

    const token = (row.token_acceso || "").trim();
    if (!token) {
      setFeedback("No se encontro token de acceso para este voluntario.");
      return;
    }

    const name = `${row.nombre || ""} ${row.apellido_paterno || ""}`.trim();
    setQrModal({
      id: row.id,
      name: name || "Voluntario",
      token,
      publicId: (row.public_id || "").trim(),
      role: "voluntario",
    });
  };

  const askDeleteCuidador = (cuidador) => {
    setDeleteConfirm({
      kind: "cuidador",
      id: cuidador.id,
      name: `${cuidador.nombre || ""} ${cuidador.apellido_paterno || ""}`.trim(),
    });
  };

  const askDeleteVoluntario = (voluntario) => {
    setDeleteConfirm({
      kind: "voluntario",
      id: voluntario.id,
      name: `${voluntario.nombre || ""} ${voluntario.apellido_paterno || ""}`.trim(),
    });
  };

  const openCgModal = () => {
    setFeedback("");
    setCgErrors({});
    setEditingCgId(null);
    setCgStep(1);
    setCgMaxStep(1);
    setCgForm(buildCgForm());
    setCgModal(true);
  };

  const openCgEditModal = (c) => {
    setFeedback("");
    setCgErrors({});
    const rawPhone = (c.telefono || "").trim();
    let lada = "+52", tel = rawPhone;
    const m = rawPhone.match(/^(\+\d{1,4})\s*(.*)$/);
    if (m) { lada = m[1]; tel = m[2] || ""; }
    const rawEmerg = (c.emergencia_telefono || "").trim();
    let emergLada = "+52", emergTel = rawEmerg;
    const m2 = rawEmerg.match(/^(\+\d{1,4})\s*(.*)$/);
    if (m2) { emergLada = m2[1]; emergTel = m2[2] || ""; }
    setEditingCgId(c.id);
    setCgStep(1);
    setCgMaxStep(3);
    setCgForm({
      ...buildCgForm(),
      nombre: c.nombre || "",
      apellido_paterno: c.apellido_paterno || "",
      apellido_materno: c.apellido_materno || "",
      lada,
      telefono: tel,
      email: c.email || "",
      idioma_preferido: c.idioma_preferido || "es",
      habitacion: c.habitacion || "",
      piso: String(c.piso || "1"),
      fecha_ingreso: c.fecha_ingreso || new Date().toISOString().slice(0, 10),
      fecha_salida: c.fecha_salida || "",
      menor_nombre: c.menor_nombre || "",
      menor_edad: String(c.menor_edad ?? ""),
      menor_hospital: c.menor_hospital || "",
      menor_diagnostico_general: c.menor_diagnostico_general || "",
      emergencia_nombre: c.emergencia_nombre || "",
      emergencia_lada: emergLada,
      emergencia_telefono: emergTel,
      emergencia_parentesco: c.emergencia_parentesco || "",
    });
    setCgModal(true);
  };

  const openVolModal = () => {
    setFeedback("");
    setVolStep(1);
    setVolMaxStep(1);
    setEditingVolId(null);
    setVolModal(true);
    setVolForm(buildVolForm());
    setVolErrors({});
  };

  const closeVolModal = () => {
    setVolModal(false);
    setVolStep(1);
    setVolMaxStep(1);
    setEditingVolId(null);
    resetVolForm();
  };

  const openVolEditModal = (voluntario) => {
    const rawPhone = (voluntario.telefono || "").trim();
    let lada = "+52";
    let telefono = rawPhone;

    const phoneMatch = rawPhone.match(/^(\+\d{1,4})\s*(.*)$/);
    if (phoneMatch) {
      lada = phoneMatch[1];
      telefono = phoneMatch[2] || "";
    }

    setFeedback("");
    setVolStep(1);
    setVolMaxStep(2);
    setEditingVolId(voluntario.id);
    setVolErrors({});
    setVolForm({
      ...buildVolForm(),
      nombre: voluntario.nombre || "",
      apellido_paterno: voluntario.apellido_paterno || "",
      apellido_materno: voluntario.apellido_materno || "",
      lada,
      telefono,
      email: voluntario.email || "",
      direccion: voluntario.direccion || "",
      usuario: voluntario.usuario || "",
      password: "",
      estado: voluntario.estado || "activo",
    });
    setVolModal(true);
  };

  const openAvModal = () => {
    setFeedback("");
    setAvErrors({});
    setEditingAvId(null);
    setAvForm({ tipo: "general", texto: "" });
    setAvModal(true);
  };

  const openAvEditModal = (a) => {
    setFeedback("");
    setAvErrors({});
    setEditingAvId(a.id);
    const tone = getAvisoTone(a);
    setAvForm({ tipo: tone, texto: a.titulo || a.text || "" });
    setAvModal(true);
  };

  const openRuModal = (rule = null) => {
    setFeedback("");
    setRuModal(true);
    setRuleError("");
    setRuleInputError(false);
    if (rule) {
      setNewRule(rule.texto || "");
      setEditingRuleId(rule.id);
    } else {
      setNewRule("");
      setEditingRuleId(null);
    }
  };

  const validateCgStep1 = () => {
    const errors = {};
    const tel = `${(cgForm.lada || "").trim()} ${(cgForm.telefono || "").trim()}`.trim();
    if (!(cgForm.nombre || "").trim()) errors.nombre = "Requerido";
    if (!(cgForm.apellido_paterno || "").trim()) errors.apellido_paterno = "Requerido";
    if (!tel) errors.telefono = "Requerido";
    else if (!PHONE_RE.test(tel)) errors.telefono = "Invalido";
    if (cgForm.email && !EMAIL_RE.test(cgForm.email)) errors.email = "Invalido";
    return errors;
  };

  const validateCgStep2 = () => {
    const errors = {};
    if (!(cgForm.habitacion || "").trim()) errors.habitacion = "Requerido";
    const piso = Number(cgForm.piso);
    if (!cgForm.piso || !Number.isInteger(piso) || piso < 1) errors.piso = "Invalido";
    if (!(cgForm.fecha_ingreso || "").trim()) errors.fecha_ingreso = "Requerido";
    if (!(cgForm.menor_nombre || "").trim()) errors.menor_nombre = "Requerido";
    const edad = Number(cgForm.menor_edad);
    if (cgForm.menor_edad === "" || !Number.isInteger(edad) || edad < 0) errors.menor_edad = "Invalido";
    if (!(cgForm.menor_hospital || "").trim()) errors.menor_hospital = "Requerido";
    if (!(cgForm.menor_diagnostico_general || "").trim()) errors.menor_diagnostico_general = "Requerido";
    return errors;
  };

  const goCgStep2 = () => {
    const errors = validateCgStep1();
    setCgErrors(errors);
    if (Object.keys(errors).length === 0) {
      setCgStep(2);
      setCgMaxStep((prev) => Math.max(prev, 2));
    }
  };

  const goCgStep3 = () => {
    const errors = validateCgStep2();
    setCgErrors(errors);
    if (Object.keys(errors).length === 0) {
      setCgStep(3);
      setCgMaxStep((prev) => Math.max(prev, 3));
    }
  };

  const saveCG = async () => {
    const errors = {};
    const emergTel = `${(cgForm.emergencia_lada || "").trim()} ${(cgForm.emergencia_telefono || "").trim()}`.trim();
    if (!(cgForm.emergencia_nombre || "").trim()) errors.emergencia_nombre = "Requerido";
    if (!emergTel) errors.emergencia_telefono = "Requerido";
    else if (!PHONE_RE.test(emergTel)) errors.emergencia_telefono = "Invalido";
    setCgErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = {
      nombre: (cgForm.nombre || "").trim(),
      apellido_paterno: (cgForm.apellido_paterno || "").trim(),
      apellido_materno: (cgForm.apellido_materno || "").trim() || null,
      telefono: `${(cgForm.lada || "").trim()} ${(cgForm.telefono || "").trim()}`.trim(),
      email: (cgForm.email || "").trim() || null,
      idioma_preferido: cgForm.idioma_preferido || "es",
      habitacion: (cgForm.habitacion || "").trim(),
      piso: Number(cgForm.piso),
      fecha_ingreso: (cgForm.fecha_ingreso || "").trim(),
      menor_nombre: (cgForm.menor_nombre || "").trim(),
      menor_edad: Number(cgForm.menor_edad),
      menor_hospital: (cgForm.menor_hospital || "").trim(),
      menor_diagnostico_general: (cgForm.menor_diagnostico_general || "").trim(),
      emergencia_nombre: (cgForm.emergencia_nombre || "").trim(),
      emergencia_telefono: emergTel,
      emergencia_parentesco: (cgForm.emergencia_parentesco || "").trim(),
      estado: "activo",
    };

    try {
      let row;
      if (editingCgId) {
        row = await api(`/cuidadores/${editingCgId}`, { method: "PUT", body: JSON.stringify(payload) });
        setCuidadores((prev) => prev.map((c) => c.id === editingCgId ? row : c));
      } else {
        row = await api("/cuidadores", { method: "POST", body: JSON.stringify(payload) });
        setCuidadores((prev) => [row, ...prev]);
      }
      openQrModalForCuidador(row);
      setCgModal(false);
      resetCgForm();
      setEditingCgId(null);
      setCgStep(1);
      setFeedback("");
    } catch (error) {
      setFeedback(error?.message || "No se pudo guardar la familia");
    }
  };

  const deleteCG = async (id) => {
    try {
      await api(`/cuidadores/${id}`, { method: "DELETE" });
      setCuidadores((prev) => prev.filter((c) => c.id !== id));
      setFeedback("");
      return true;
    } catch (error) {
      setFeedback(error?.message || "No se pudo eliminar la familia");
      return false;
    }
  };

  const validateVolStepOne = () => {
    const errors = {};
    const telefonoCompuesto =
      `${(volForm.lada || "").trim()} ${(volForm.telefono || "").trim()}`.trim();

    // Backward-compatible defaults for backend schema while turnos are hidden in UI.
    let turno_manana = !!volForm.turno_manana;
    const turno_tarde = !!volForm.turno_tarde;
    const turno_noche = !!volForm.turno_noche;
    if (!turno_manana && !turno_tarde && !turno_noche) {
      turno_manana = true;
    }

    const payload = {
      nombre: (volForm.nombre || "").trim(),
      apellido_paterno: (volForm.apellido_paterno || "").trim(),
      apellido_materno: (volForm.apellido_materno || "").trim(),
      telefono: telefonoCompuesto,
      email: (volForm.email || "").trim(),
      direccion: (volForm.direccion || "").trim(),
      turno_manana,
      turno_tarde,
      turno_noche,
    };

    if (!payload.nombre) errors.nombre = "Nombre requerido";
    if (!payload.apellido_paterno) {
      errors.apellido_paterno = "Apellido paterno requerido";
    }
    if (!payload.telefono) errors.telefono = "Telefono requerido";
    else if (!PHONE_RE.test(payload.telefono))
      errors.telefono = "Telefono invalido";
    if (payload.email && !EMAIL_RE.test(payload.email)) {
      errors.email = "Correo invalido";
    }
    if (!payload.direccion) errors.direccion = "Direccion requerida";

    return {
      errors,
      payload: {
        ...payload,
        email: payload.email || null,
        apellido_materno: payload.apellido_materno || null,
      },
    };
  };

  const validateVolForm = () => {
    const { errors, payload } = validateVolStepOne();
    const usuario = (volForm.usuario || "").trim().toLowerCase();
    const password = (volForm.password || "").trim();
    const estado = (volForm.estado || "activo").trim().toLowerCase();

    if (!usuario) errors.usuario = "Usuario requerido";
    if (!editingVolId && !password) {
      errors.password = "Contrasena requerida";
    } else if (password && password.length < 6) {
      errors.password = "Minimo 6 caracteres";
    }
    if (!["activo", "inactivo", "suspendido"].includes(estado)) {
      errors.estado = "Estado invalido";
    }

    return {
      errors,
      payload: {
        ...payload,
        usuario,
        password: password || null,
        estado,
      },
    };
  };

  const goVolStepTwo = () => {
    const { errors } = validateVolStepOne();
    setVolErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setVolStep(2);
    setVolMaxStep((prev) => Math.max(prev, 2));
  };

  const saveVOL = async () => {
    const { errors, payload } = validateVolForm();
    setVolErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      const endpoint = editingVolId
        ? `/voluntarios/${editingVolId}`
        : "/voluntarios";
      const method = editingVolId ? "PUT" : "POST";
      const row = await api(endpoint, {
        method,
        body: JSON.stringify(payload),
      });

      if (editingVolId) {
        setVoluntarios((prev) =>
          prev.map((v) => (v.id === editingVolId ? row : v)),
        );
      } else {
        setVoluntarios((prev) => [row, ...prev]);
      }

      closeVolModal();
      setFeedback("");
    } catch (error) {
      setFeedback(
        error?.message ||
          (editingVolId
            ? "No se pudo actualizar el voluntario"
            : "No se pudo registrar el voluntario"),
      );
    }
  };

  const deleteVOL = async (id) => {
    try {
      await api(`/voluntarios/${id}`, { method: "DELETE" });
      setVoluntarios((prev) => prev.filter((v) => v.id !== id));
      if (editingVolId === id) closeVolModal();
      setFeedback("");
      return true;
    } catch (error) {
      setFeedback(error?.message || "No se pudo eliminar el voluntario");
      return false;
    }
  };

  const askDeleteRule = (rule, fallbackIdx) => {
    setDeleteConfirm({
      kind: "regla",
      ruleId: rule?.id,
      fallbackIdx,
      name: (rule?.texto || "").trim() || `Regla ${fallbackIdx + 1}`,
    });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;

    let removed = false;
    if (deleteConfirm.kind === "cuidador") {
      removed = await deleteCG(deleteConfirm.id);
    } else if (deleteConfirm.kind === "voluntario") {
      removed = await deleteVOL(deleteConfirm.id);
    } else if (deleteConfirm.kind === "regla") {
      removed = await deleteRule(deleteConfirm.ruleId, deleteConfirm.fallbackIdx);
    }

    if (removed) {
      setDeleteConfirm(null);
    }
  };

  const saveAV = async () => {
    const errors = {};
    const texto = (avForm.texto || "").trim();
    if (!texto) errors.texto = "El mensaje no puede estar vacío";
    setAvErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const body = {
      titulo: texto,
      contenido: texto,
      categoria: avForm.tipo === "actividad" ? "actividades" : "anuncios",
      prioridad: avForm.tipo === "urgente" ? "urgente" : "normal",
    };

    try {
      let row;
      if (editingAvId) {
        row = await api(`/avisos/${editingAvId}`, { method: "PUT", body: JSON.stringify(body) });
        setAvisos((prev) => prev.map((a) => a.id === editingAvId ? row : a));
      } else {
        row = await api("/avisos", { method: "POST", body: JSON.stringify(body) });
        setAvisos((prev) => [row, ...prev]);
      }
      setAvModal(false);
      setAvForm({ tipo: "general", texto: "" });
      setEditingAvId(null);
      setAvErrors({});
      setFeedback("");
    } catch (error) {
      setFeedback(error?.message || "No se pudo guardar el aviso");
    }
  };

  const deleteAV = async (id) => {
    try {
      await api(`/avisos/${id}`, { method: "DELETE" });
      setAvisos((prev) => prev.filter((a) => a.id !== id));
      setFeedback("");
    } catch (error) {
      setFeedback(error?.message || "No se pudo eliminar el aviso");
    }
  };

  const addRule = async () => {
    const text = (newRule || "").trim();
    if (!text) {
      setRuleInputError(true);
      setRuleError("La regla no puede estar vacia");
      return;
    }

    setRuleInputError(false);

    if (editingRuleId && String(editingRuleId).startsWith("local-")) {
      setRules((prev) =>
        prev.map((rule) =>
          rule.id === editingRuleId ? { ...rule, texto: text } : rule,
        ),
      );
      setNewRule("");
      setEditingRuleId(null);
      setRuModal(false);
      setRuleError("");
      setRuleInputError(false);
      return;
    }

    try {
      if (editingRuleId) {
        const row = await api(`/reglas/${editingRuleId}`, {
          method: "PUT",
          body: JSON.stringify({ texto: text }),
        });
        setRules((prev) =>
          prev.map((rule) =>
            rule.id === editingRuleId ? { ...rule, ...row } : rule,
          ),
        );
      } else {
        const row = await api("/reglas", {
          method: "POST",
          body: JSON.stringify({ texto: text }),
        });
        setRules((prev) =>
          [...prev, row].sort(
            (a, b) => Number(a.orden || 0) - Number(b.orden || 0),
          ),
        );
      }
      setNewRule("");
      setEditingRuleId(null);
      setRuModal(false);
      setRuleError("");
      setRuleInputError(false);
      setFeedback("");
    } catch (error) {
      setRuleError(
        error?.message ||
          (editingRuleId
            ? "No se pudo actualizar la regla"
            : "No se pudo guardar la regla"),
      );
    }
  };

  const deleteRule = async (ruleId, fallbackIdx) => {
    if (String(ruleId).startsWith("local-")) {
      setRules((prev) => prev.filter((_, idx) => idx !== fallbackIdx));
      if (editingRuleId === ruleId) {
        setEditingRuleId(null);
        setNewRule("");
      }
      return true;
    }
    try {
      await api(`/reglas/${ruleId}`, { method: "DELETE" });
      setRules((prev) => prev.filter((r) => r.id !== ruleId));
      if (editingRuleId === ruleId) {
        setEditingRuleId(null);
        setNewRule("");
      }
      setFeedback("");
      return true;
    } catch (error) {
      setFeedback(error?.message || "No se pudo eliminar la regla");
      return false;
    }
  };

  const FAB_ACTIONS = {
    familias: openCgModal,
    cuidadores: openVolModal,
    avisos: openAvModal,
    reglas: openRuModal,
  };

  const accessLink = qrModal
    ? `${window.location.origin}/acceso?d=${encodeURIComponent(qrModal.token)}`
    : "";

  // ── Swipe between wizard steps ──
  const cgSwipeSX = useRef(null);
  const cgSwipeSY = useRef(null);
  const cgSwipeHandlers = {
    onTouchStart: (e) => {
      cgSwipeSX.current = e.touches[0].clientX;
      cgSwipeSY.current = e.touches[0].clientY;
    },
    onTouchEnd: (e) => {
      if (cgSwipeSX.current === null) return;
      const dx = e.changedTouches[0].clientX - cgSwipeSX.current;
      const dy = e.changedTouches[0].clientY - cgSwipeSY.current;
      cgSwipeSX.current = null;
      cgSwipeSY.current = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) {
        // swipe left = forward
        if (cgStep === 1) goCgStep2();
        else if (cgStep === 2) goCgStep3();
      } else {
        // swipe right = back
        if (cgStep > 1) setCgStep((s) => s - 1);
      }
    },
  };

  const volSwipeSX = useRef(null);
  const volSwipeSY = useRef(null);
  const volSwipeHandlers = {
    onTouchStart: (e) => {
      volSwipeSX.current = e.touches[0].clientX;
      volSwipeSY.current = e.touches[0].clientY;
    },
    onTouchEnd: (e) => {
      if (volSwipeSX.current === null) return;
      const dx = e.changedTouches[0].clientX - volSwipeSX.current;
      const dy = e.changedTouches[0].clientY - volSwipeSY.current;
      volSwipeSX.current = null;
      volSwipeSY.current = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) {
        if (volStep === 1 && volMaxStep >= 2) setVolStep(2);
        else if (volStep === 1) goVolStepTwo();
      } else {
        if (volStep > 1) setVolStep(1);
      }
    },
  };

  return (
    <div className="admin-screen">
      <header className="greeting">
        <div className="greeting-top">
          <div>
            <p className="greeting-sub">Panel de administracion</p>
            <p className="greeting-text">
              Hola, <strong>{(sess.name || "").split(" ")[0]}</strong>
            </p>
          </div>
          <img
            src="/images/logo.jpeg"
            alt="McMoments"
            className="header-logo"
            onError={(e) => {
              e.target.style.display = "none";
            }}
          />
        </div>
      </header>

      <div className="address-card">
        <div className="address-card-header">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            width="16"
            height="16"
          >
            <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z" />
            <path d="M9 21V12h6v9" />
          </svg>
          <span className="address-card-label">Casa Ronald McDonald</span>
        </div>
        <div className="address-card-body">
          <p className="address-card-name">Residencia Primavera</p>
          <p className="address-card-addr">
            Av. Primavera 123, Col. Santa Fe, CDMX
          </p>
        </div>
      </div>

      {feedback && <p className="adm-feedback">{feedback}</p>}

      <main className="adm-main">
        {activeTab === "familias" && (
          <div className="tab-pane">
            <div className="section-header">
              <span className="section-title">Familias registradas</span>
            </div>
            <div className="adm-search-wrap">
              <span className="adm-search-icon">
                <IconSearch />
              </span>
              <input
                className="adm-search"
                type="search"
                placeholder="Buscar familia, habitacion o menor..."
                value={cgQ}
                onChange={(e) => setCgQ(e.target.value)}
              />
            </div>
            {filteredCG.length === 0 && (
              <p className="adm-empty">Sin familias registradas aun</p>
            )}
            {filteredCG.map((c) => (
              <div key={c.id} className="adm-item">
                <div className="adm-avatar adm-avatar-red">
                  {getInitials(`${c.nombre} ${c.apellido_paterno}`)}
                </div>
                <div className="adm-item-body">
                  <span className="adm-item-name">
                    {c.nombre} {c.apellido_paterno}
                  </span>
                  <span className="adm-item-sub">
                    Hab. {c.habitacion} · {c.menor_nombre || "–"} · {c.telefono || ""}
                  </span>
                  <span
                    className={`adm-status-pill ${c.estado === "activo" ? "pill-active" : "pill-egresado"}`}
                  >
                    {c.estado === "activo" ? "Activo" : "Egresado"}
                  </span>
                </div>
                <div className="adm-item-actions">
                  <button
                    className="adm-edit-btn"
                    onClick={() => openCgEditModal(c)}
                  >
                    <IconEdit />
                  </button>
                  <button
                    className="adm-del-btn"
                    onClick={() => askDeleteCuidador(c)}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "cuidadores" && (
          <div className="tab-pane">
            <div className="section-header">
              <span className="section-title">Voluntarios</span>
            </div>
            <div className="adm-search-wrap">
              <span className="adm-search-icon">
                <IconSearch />
              </span>
              <input
                className="adm-search"
                type="search"
                placeholder="Buscar voluntario..."
                value={volQ}
                onChange={(e) => setVolQ(e.target.value)}
              />
            </div>
            {filteredVOL.length === 0 && (
              <p className="adm-empty">Sin voluntarios registrados aun</p>
            )}
            {filteredVOL.map((v) => (
              <div
                key={v.id}
                className={`adm-item${v.estado !== "activo" ? " adm-item-off" : ""}`}
              >
                <div
                  className={`adm-avatar adm-avatar-vol${v.estado !== "activo" ? " adm-avatar-off" : ""}`}
                >
                  {getInitials(`${v.nombre} ${v.apellido_paterno}`)}
                </div>
                <div className="adm-item-body">
                  <span className="adm-item-name">
                    {v.nombre} {v.apellido_paterno}
                  </span>
                  <span className="adm-item-sub">
                    {v.telefono}
                    {v.email ? ` · ${v.email}` : ""}
                    {v.usuario ? ` · @${v.usuario}` : ""}
                  </span>
                  <span
                    className={`adm-status-pill ${v.estado === "activo" ? "pill-active" : "pill-egresado"}`}
                  >
                    {v.estado === "activo" ? "Activo" : "Baja"}
                  </span>
                </div>
                <div className="adm-item-actions">
                  <button
                    className="adm-edit-btn"
                    onClick={() => openVolEditModal(v)}
                  >
                    <IconEdit />
                  </button>
                  <button
                    className="adm-del-btn"
                    onClick={() => askDeleteVoluntario(v)}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "avisos" && (
          <div className="tab-pane">
            <div className="section-header">
              <span className="section-title">Avisos publicados</span>
            </div>
            {avisos.length === 0 && (
              <p className="adm-empty">Sin avisos publicados aun</p>
            )}
            {avisos.map((a) => {
              const tone = getAvisoTone(a);
              return (
                <div key={a.id} className="adm-item adm-item-av">
                  <span
                    className="adm-av-badge"
                    style={{ background: TIPO_META[tone].bg }}
                  >
                    {TIPO_META[tone].label}
                  </span>
                  <div className="adm-item-body">
                    <span className="adm-item-name adm-wrap">{a.titulo || a.text}</span>
                  </div>
                  <div className="adm-item-actions">
                    <button
                      className="adm-edit-btn"
                      onClick={() => openAvEditModal(a)}
                    >
                      <IconEdit />
                    </button>
                    <button
                      className="adm-del-btn"
                      onClick={() => deleteAV(a.id)}
                    >
                      <IconTrash />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "reglas" && (
          <div className="tab-pane">
            <div className="section-header">
              <span className="section-title">Reglas de la casa</span>
            </div>
            {rules.map((r, i) => (
              <div key={r.id || i} className="adm-item">
                <span className="adm-rule-num">{i + 1}</span>
                <div className="adm-item-body">
                  <span
                    className="adm-item-name adm-wrap"
                    style={{ fontWeight: 700 }}
                  >
                    {r.texto || r}
                  </span>
                </div>
                <div className="adm-item-actions">
                  <button
                    className="adm-edit-btn"
                    onClick={() => openRuModal(r)}
                  >
                    <IconEdit />
                  </button>
                  <button
                    className="adm-del-btn"
                    onClick={() => askDeleteRule(r, i)}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "perfil" && (
          <div className="tab-pane">
            <div className="perfil-section">
              <div className="perfil-avatar">{sess.initials || "AD"}</div>
              <p className="perfil-name">{sess.name || "Administrador"}</p>
              <p className="perfil-role">Panel de administracion</p>
            </div>
            <button
              className="logout-btn"
              onClick={() => {
                clearSession();
                navigate("/login");
              }}
            >
              <IconLogout /> Cerrar sesion
            </button>
          </div>
        )}
      </main>

      {activeTab !== "perfil" && (
        <button className="adm-fab" onClick={FAB_ACTIONS[activeTab]}>
          +
        </button>
      )}

      <nav className="bottom-nav">
        <button
          className={`nav-item${activeTab === "familias" ? " active" : ""}`}
          onClick={() => setActiveTab("familias")}
        >
          <span className="nav-icon-circle">
            <IconUsers />
          </span>
          <span className="nav-label">Familias</span>
        </button>
        <button
          className={`nav-item${activeTab === "cuidadores" ? " active" : ""}`}
          onClick={() => setActiveTab("cuidadores")}
        >
          <span className="nav-icon-circle">
            <IconBadge />
          </span>
          <span className="nav-label">Staff</span>
        </button>
        <button
          className={`nav-item nav-center${activeTab === "avisos" ? " active" : ""}`}
          onClick={() => setActiveTab("avisos")}
        >
          <span className="nav-icon-raised">
            <IconBell />
          </span>
          <span className="nav-label nav-label-center">Avisos</span>
        </button>
        <button
          className={`nav-item${activeTab === "reglas" ? " active" : ""}`}
          onClick={() => setActiveTab("reglas")}
        >
          <span className="nav-icon-circle">
            <IconList />
          </span>
          <span className="nav-label">Reglas</span>
        </button>
        <button
          className={`nav-item${activeTab === "perfil" ? " active" : ""}`}
          onClick={() => setActiveTab("perfil")}
        >
          <span className="nav-icon-circle">
            <IconUser />
          </span>
          <span className="nav-label">Perfil</span>
        </button>
      </nav>

      {cgModal && (
        <div
          className="modal-overlay"
          onClick={() => { setCgModal(false); setCgStep(1); setEditingCgId(null); }}
        >
          <div
            className="modal modal-tall"
            onClick={(e) => e.stopPropagation()}
            {...cgSwipeHandlers}
          >
            <h3 className="modal-title">
              {editingCgId ? "Editar cuidador" : "Nueva familia"}
            </h3>

            <div className="wz-steps">
              <span className={`wz-dot${cgStep === 1 ? " active" : ""}${cgStep > 1 ? " done" : ""}`} />
              <span className={`wz-dot${cgStep === 2 ? " active" : ""}${cgStep > 2 ? " done" : ""}`} />
              <span className={`wz-dot${cgStep === 3 ? " active" : ""}`} />
            </div>
            <p className="wz-step-lbl">
              {cgStep === 1
                ? "Paso 1 de 3 · Datos del cuidador"
                : cgStep === 2
                  ? "Paso 2 de 3 · Habitación y menor"
                  : "Paso 3 de 3 · Contacto de emergencia"}
            </p>

            {cgStep === 1 && (
              <div className="wz-step">
                <div className="modal-row">
                  <label className="modal-label">
                    Nombre(s) *
                    <input
                      className={`modal-input${cgErrors.nombre ? " input-error" : ""}`}
                      value={cgForm.nombre}
                      onChange={(e) => setCgForm({ ...cgForm, nombre: e.target.value })}
                      placeholder="Ej: Carlos"
                    />
                  </label>
                  <label className="modal-label">
                    Ap. paterno *
                    <input
                      className={`modal-input${cgErrors.apellido_paterno ? " input-error" : ""}`}
                      value={cgForm.apellido_paterno}
                      onChange={(e) => setCgForm({ ...cgForm, apellido_paterno: e.target.value })}
                      placeholder="Gutiérrez"
                    />
                  </label>
                </div>
                <label className="modal-label">
                  Ap. materno
                  <input
                    className="modal-input"
                    value={cgForm.apellido_materno}
                    onChange={(e) => setCgForm({ ...cgForm, apellido_materno: e.target.value })}
                    placeholder="Ej: Ruiz"
                  />
                </label>
                <div className="modal-row">
                  <label className="modal-label" style={{ flex: "0 0 88px" }}>
                    Lada
                    <input
                      className="modal-input"
                      value={cgForm.lada}
                      onChange={(e) => setCgForm({ ...cgForm, lada: e.target.value })}
                      placeholder="+52"
                    />
                  </label>
                  <label className="modal-label">
                    Teléfono *
                    <input
                      type="tel"
                      className={`modal-input${cgErrors.telefono ? " input-error" : ""}`}
                      value={cgForm.telefono}
                      onChange={(e) => setCgForm({ ...cgForm, telefono: e.target.value })}
                      placeholder="55 1234 5678"
                    />
                  </label>
                </div>
                <label className="modal-label">
                  Correo electrónico
                  <input
                    type="email"
                    className={`modal-input${cgErrors.email ? " input-error" : ""}`}
                    value={cgForm.email}
                    onChange={(e) => setCgForm({ ...cgForm, email: e.target.value })}
                    placeholder="correo@ejemplo.com"
                  />
                </label>
                <label className="modal-label">
                  Idioma
                  <div className="wz-idioma-btns">
                    {[
                      { value: "es", label: "ES", full: "Español" },
                      { value: "en", label: "EN", full: "Inglés" },
                      { value: "nah", label: "NAH", full: "Náhuatl" },
                      { value: "mix", label: "MIX", full: "Mixteco" },
                    ].map(({ value, label, full }) => (
                      <button
                        key={value}
                        type="button"
                        title={full}
                        className={`wz-estado-btn wz-idioma-opt${cgForm.idioma_preferido === value ? " wz-estado-selected" : ""}`}
                        onClick={() => setCgForm({ ...cgForm, idioma_preferido: value })}
                      >
                        <span className="wz-idioma-code">{label}</span>
                        <span className="wz-idioma-name">{full}</span>
                      </button>
                    ))}
                  </div>
                </label>
                {editingCgId && (
                  <>
                    <p className="modal-section-lbl">Código de acceso</p>
                    <button
                      type="button"
                      className="wz-qr-btn"
                      onClick={() => {
                        const c = cuidadores.find((x) => x.id === editingCgId);
                        if (c) {
                          openQrModalForCuidador(c);
                        }
                      }}
                    >
                      <IconQR />
                      Ver QR de acceso
                    </button>
                  </>
                )}
                {Object.keys(cgErrors).length > 0 && (
                  <p className="adm-form-error">Revisa los campos marcados.</p>
                )}
              </div>
            )}

            {cgStep === 2 && (
              <div className="wz-step">
                <p className="modal-section-lbl">Habitación</p>
                <div className="modal-row">
                  <label className="modal-label">
                    Habitación *
                    <input
                      className={`modal-input${cgErrors.habitacion ? " input-error" : ""}`}
                      value={cgForm.habitacion}
                      onChange={(e) => setCgForm({ ...cgForm, habitacion: e.target.value })}
                      placeholder="204"
                    />
                  </label>
                  <label className="modal-label">
                    Piso *
                    <input
                      className={`modal-input${cgErrors.piso ? " input-error" : ""}`}
                      value={cgForm.piso}
                      onChange={(e) => setCgForm({ ...cgForm, piso: e.target.value })}
                      placeholder="2"
                    />
                  </label>
                </div>
                <div className="modal-row">
                  <label className="modal-label">
                    Ingreso *
                    <input
                      type="date"
                      className={`modal-input${cgErrors.fecha_ingreso ? " input-error" : ""}`}
                      value={cgForm.fecha_ingreso}
                      onChange={(e) => setCgForm({ ...cgForm, fecha_ingreso: e.target.value })}
                    />
                  </label>
                  <label className="modal-label">
                    Salida est.
                    <input
                      type="date"
                      className="modal-input"
                      value={cgForm.fecha_salida}
                      onChange={(e) => setCgForm({ ...cgForm, fecha_salida: e.target.value })}
                    />
                  </label>
                </div>
                <p className="modal-section-lbl">Menor</p>
                <label className="modal-label">
                  Nombre del menor *
                  <input
                    className={`modal-input${cgErrors.menor_nombre ? " input-error" : ""}`}
                    value={cgForm.menor_nombre}
                    onChange={(e) => setCgForm({ ...cgForm, menor_nombre: e.target.value })}
                    placeholder="Ej: Lucas"
                  />
                </label>
                <div className="modal-row">
                  <label className="modal-label" style={{ flex: "0 0 80px" }}>
                    Edad *
                    <input
                      type="number"
                      className={`modal-input${cgErrors.menor_edad ? " input-error" : ""}`}
                      value={cgForm.menor_edad}
                      onChange={(e) => setCgForm({ ...cgForm, menor_edad: e.target.value })}
                      placeholder="5"
                      min="0"
                      max="99"
                    />
                  </label>
                  <label className="modal-label">
                    Hospital *
                    <input
                      className={`modal-input${cgErrors.menor_hospital ? " input-error" : ""}`}
                      value={cgForm.menor_hospital}
                      onChange={(e) => setCgForm({ ...cgForm, menor_hospital: e.target.value })}
                      placeholder="IMSS, ISSSTE…"
                    />
                  </label>
                </div>
                <label className="modal-label">
                  Padecimiento *
                  <input
                    className={`modal-input${cgErrors.menor_diagnostico_general ? " input-error" : ""}`}
                    value={cgForm.menor_diagnostico_general}
                    onChange={(e) => setCgForm({ ...cgForm, menor_diagnostico_general: e.target.value })}
                    placeholder="Ej: Leucemia, TEA…"
                  />
                </label>
                {Object.keys(cgErrors).length > 0 && (
                  <p className="adm-form-error">Revisa los campos marcados.</p>
                )}
              </div>
            )}

            {cgStep === 3 && (
              <div className="wz-step">
                <p className="modal-section-lbl">Contacto de emergencia</p>
                <label className="modal-label">
                  Nombre *
                  <input
                    className={`modal-input${cgErrors.emergencia_nombre ? " input-error" : ""}`}
                    value={cgForm.emergencia_nombre}
                    onChange={(e) => setCgForm({ ...cgForm, emergencia_nombre: e.target.value })}
                    placeholder="Ej: María González"
                  />
                </label>
                <div className="modal-row">
                  <label className="modal-label" style={{ flex: "0 0 88px" }}>
                    Lada
                    <input
                      className="modal-input"
                      value={cgForm.emergencia_lada}
                      onChange={(e) => setCgForm({ ...cgForm, emergencia_lada: e.target.value })}
                      placeholder="+52"
                    />
                  </label>
                  <label className="modal-label">
                    Teléfono *
                    <input
                      type="tel"
                      className={`modal-input${cgErrors.emergencia_telefono ? " input-error" : ""}`}
                      value={cgForm.emergencia_telefono}
                      onChange={(e) => setCgForm({ ...cgForm, emergencia_telefono: e.target.value })}
                      placeholder="55 1234 5678"
                    />
                  </label>
                </div>
                <label className="modal-label">
                  Parentesco
                  <input
                    className="modal-input"
                    value={cgForm.emergencia_parentesco}
                    onChange={(e) => setCgForm({ ...cgForm, emergencia_parentesco: e.target.value })}
                    placeholder="Ej: Mamá, Papá, Hermano…"
                  />
                </label>
                {Object.keys(cgErrors).length > 0 && (
                  <p className="adm-form-error">Revisa los campos marcados.</p>
                )}
              </div>
            )}

            <div className="modal-actions">
              {cgStep === 1 ? (
                <button
                  className="modal-cancel"
                  onClick={() => { setCgModal(false); setCgStep(1); setEditingCgId(null); }}
                >
                  Cancelar
                </button>
              ) : (
                <button className="modal-cancel" onClick={() => setCgStep((s) => s - 1)}>
                  ← Atrás
                </button>
              )}
              {cgStep < 3 ? (
                <button
                  className="modal-save"
                  onClick={cgStep === 1 ? goCgStep2 : goCgStep3}
                >
                  Siguiente →
                </button>
              ) : (
                <button className="modal-save" onClick={saveCG}>
                  {editingCgId ? "Actualizar" : "Guardar y ver QR"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {volModal && (
        <div className="modal-overlay" onClick={closeVolModal}>
          <div
            className="modal modal-tall"
            onClick={(e) => e.stopPropagation()}
            {...volSwipeHandlers}
          >
            <h3 className="modal-title">
              {editingVolId ? "Editar voluntario" : "Nuevo voluntario"}
            </h3>

            <div className="wz-steps">
              <span
                className={`wz-dot${volStep === 1 ? " active" : ""}${volStep > 1 ? " done" : ""}`}
              />
              <span className={`wz-dot${volStep === 2 ? " active" : ""}`} />
            </div>
            <p className="wz-step-lbl">{VOL_STEP_LABELS[volStep]}</p>

            {volStep === 1 && (
              <div className="wz-step">
                <div className="modal-row">
                  <label className="modal-label">
                    Nombre(s) *
                    <input
                      className={`modal-input${volErrors.nombre ? " input-error" : ""}`}
                      value={volForm.nombre}
                      onChange={(e) =>
                        setVolForm({ ...volForm, nombre: e.target.value })
                      }
                      placeholder="Ej: Ana"
                    />
                  </label>
                  <label className="modal-label">
                    Ap. paterno *
                    <input
                      className={`modal-input${volErrors.apellido_paterno ? " input-error" : ""}`}
                      value={volForm.apellido_paterno}
                      onChange={(e) =>
                        setVolForm({
                          ...volForm,
                          apellido_paterno: e.target.value,
                        })
                      }
                      placeholder="Garcia"
                    />
                  </label>
                </div>

                <label className="modal-label">
                  Ap. materno
                  <input
                    className="modal-input"
                    value={volForm.apellido_materno}
                    onChange={(e) =>
                      setVolForm({
                        ...volForm,
                        apellido_materno: e.target.value,
                      })
                    }
                    placeholder="Lopez"
                  />
                </label>

                <div className="modal-row">
                  <label className="modal-label">
                    Lada
                    <input
                      className="modal-input"
                      value={volForm.lada}
                      onChange={(e) =>
                        setVolForm({ ...volForm, lada: e.target.value })
                      }
                      placeholder="+52"
                    />
                  </label>
                  <label className="modal-label">
                    Telefono *
                    <input
                      className={`modal-input${volErrors.telefono ? " input-error" : ""}`}
                      type="tel"
                      value={volForm.telefono}
                      onChange={(e) =>
                        setVolForm({ ...volForm, telefono: e.target.value })
                      }
                      placeholder="55 8765 4321"
                    />
                  </label>
                </div>

                <label className="modal-label">
                  Correo electronico
                  <input
                    className={`modal-input${volErrors.email ? " input-error" : ""}`}
                    type="email"
                    value={volForm.email}
                    onChange={(e) =>
                      setVolForm({ ...volForm, email: e.target.value })
                    }
                    placeholder="correo@ejemplo.com"
                  />
                </label>

                <label className="modal-label">
                  Direccion *
                  <input
                    className={`modal-input${volErrors.direccion ? " input-error" : ""}`}
                    value={volForm.direccion}
                    onChange={(e) =>
                      setVolForm({ ...volForm, direccion: e.target.value })
                    }
                    placeholder="Av. Insurgentes 500, CDMX"
                  />
                </label>

                {editingVolId && (
                  <>
                    <p className="modal-section-lbl">Codigo de acceso</p>
                    <button
                      type="button"
                      className="wz-qr-btn"
                      onClick={() => {
                        const v = voluntarios.find((x) => x.id === editingVolId);
                        if (v) {
                          openQrModalForVoluntario(v);
                        }
                      }}
                    >
                      <IconQR />
                      Ver QR de acceso
                    </button>
                  </>
                )}

                {Object.keys(volErrors).length > 0 && (
                  <p className="adm-form-error">Revisa los campos marcados.</p>
                )}
              </div>
            )}

            {volStep === 2 && (
              <div className="wz-step">
                <p className="modal-section-lbl">Acceso al sistema</p>

                <label className="modal-label">
                  Usuario *
                  <input
                    className={`modal-input${volErrors.usuario ? " input-error" : ""}`}
                    value={volForm.usuario}
                    onChange={(e) =>
                      setVolForm({ ...volForm, usuario: e.target.value })
                    }
                    placeholder="usuario.staff"
                  />
                </label>

                <label className="modal-label">
                  {editingVolId ? "Contrasena" : "Contrasena *"}
                  <input
                    className={`modal-input${volErrors.password ? " input-error" : ""}`}
                    type="password"
                    value={volForm.password}
                    onChange={(e) =>
                      setVolForm({ ...volForm, password: e.target.value })
                    }
                    placeholder={
                      editingVolId
                        ? "Dejar en blanco para conservar"
                        : "Minimo 6 caracteres"
                    }
                  />
                </label>

                {editingVolId && (
                  <p className="modal-hint">
                    Deja en blanco para no cambiar la contrasena.
                  </p>
                )}

                {editingVolId && (
                  <>
                    <p className="modal-section-lbl">Codigo de acceso</p>
                    <button
                      type="button"
                      className="wz-qr-btn"
                      onClick={() => {
                        const v = voluntarios.find((x) => x.id === editingVolId);
                        if (v) {
                          openQrModalForVoluntario(v);
                        }
                      }}
                    >
                      <IconQR />
                      Ver QR de acceso
                    </button>
                  </>
                )}

                {editingVolId && (
                  <>
                    <p className="modal-section-lbl">Estado</p>
                    <div className="wz-estado-btns">
                      <button
                        type="button"
                        className={`wz-estado-btn${volForm.estado === "activo" ? " wz-estado-selected" : ""}`}
                        onClick={() =>
                          setVolForm({ ...volForm, estado: "activo" })
                        }
                      >
                        Activo
                      </button>
                      <button
                        type="button"
                        className={`wz-estado-btn${volForm.estado === "inactivo" ? " wz-estado-selected" : ""}`}
                        onClick={() =>
                          setVolForm({ ...volForm, estado: "inactivo" })
                        }
                      >
                        Baja
                      </button>
                    </div>
                  </>
                )}

                {Object.keys(volErrors).length > 0 && (
                  <p className="adm-form-error">
                    Verifica usuario y contrasena.
                  </p>
                )}
              </div>
            )}

            <div className="modal-actions">
              {volStep === 1 ? (
                <button className="modal-cancel" onClick={closeVolModal}>
                  Cancelar
                </button>
              ) : (
                <button className="modal-cancel" onClick={() => setVolStep(1)}>
                  Atras
                </button>
              )}

              {volStep === 1 ? (
                <button className="modal-save" onClick={goVolStepTwo}>
                  Siguiente
                </button>
              ) : (
                <button className="modal-save" onClick={saveVOL}>
                  {editingVolId ? "Actualizar" : "Guardar"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {avModal && (
        <div className="modal-overlay" onClick={() => setAvModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">
              {editingAvId ? "Editar aviso" : "Nuevo aviso"}
            </h3>
            <label className="modal-label">
              Tipo
              <select
                className="modal-input"
                value={avForm.tipo}
                onChange={(e) => setAvForm({ ...avForm, tipo: e.target.value })}
              >
                <option value="urgente">Urgente</option>
                <option value="general">General</option>
                <option value="actividad">Actividad</option>
              </select>
            </label>
            <label className="modal-label">
              Mensaje
              <textarea
                className={`modal-input modal-textarea${avErrors.texto ? " input-error" : ""}`}
                rows={3}
                value={avForm.texto}
                onChange={(e) =>
                  setAvForm({ ...avForm, texto: e.target.value })
                }
                placeholder="Escribe el aviso..."
              />
            </label>
            {avErrors.texto && (
              <p className="adm-form-error">{avErrors.texto}</p>
            )}
            <div className="modal-actions">
              <button
                className="modal-cancel"
                onClick={() => setAvModal(false)}
              >
                Cancelar
              </button>
              <button className="modal-save" onClick={saveAV}>
                {editingAvId ? "Guardar" : "Publicar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {ruModal && (
        <div className="modal-overlay" onClick={() => setRuModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">
              {editingRuleId ? "Editar regla" : "Nueva regla"}
            </h3>
            <label className="modal-label">
              Regla
              <textarea
                className={`modal-input modal-textarea${ruleInputError ? " input-error" : ""}`}
                rows={3}
                value={newRule}
                onChange={(e) => {
                  setNewRule(e.target.value);
                  if (ruleInputError && e.target.value.trim()) {
                    setRuleInputError(false);
                  }
                }}
                placeholder="Escribe la regla..."
              />
            </label>
            {ruleError && <p className="adm-form-error">{ruleError}</p>}
            <div className="modal-actions">
              <button
                className="modal-cancel"
                onClick={() => {
                  setRuModal(false);
                  setEditingRuleId(null);
                  setNewRule("");
                  setRuleError("");
                  setRuleInputError(false);
                }}
              >
                Cancelar
              </button>
              <button className="modal-save" onClick={addRule}>
                {editingRuleId ? "Guardar" : "Agregar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Confirmar eliminacion</h3>
            <p className="qr-hint" style={{ textAlign: "center", maxWidth: "none" }}>
              {`Seguro que deseas eliminar ${deleteConfirm.kind === "regla" ? "esta regla" : `este ${deleteConfirm.kind}`}?`}
              <br />
              <strong>{deleteConfirm.name || "Registro seleccionado"}</strong>
            </p>
            <div className="modal-actions">
              <button
                className="modal-cancel"
                onClick={() => setDeleteConfirm(null)}
              >
                Cancelar
              </button>
              <button className="modal-save" onClick={confirmDelete}>
                Si, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {qrModal && (
        <div className="modal-overlay" onClick={() => setQrModal(null)}>
          <div
            className="modal modal-qr-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="modal-title">Codigo de acceso</h3>
            <p className="qr-family-name">{qrModal.name}</p>
            <div className="qr-canvas-wrap">
              <QRCodeSVG value={accessLink} size={160} />
            </div>
            <p className="qr-code-text">Token QR: {qrModal.token}</p>
            {qrModal.publicId ? (
              <p className="qr-code-text">Codigo manual: {qrModal.publicId}</p>
            ) : null}
            <p className="qr-hint">
              {qrModal.role === "voluntario"
                ? "El voluntario escanea este QR con la camara de su celular para acceder a McMoments sin contrasena"
                : "El cuidador escanea este QR con la camara de su celular para acceder a McMoments sin contrasena"}
            </p>
            <button
              className="qr-copy-btn"
              onClick={() => {
                navigator.clipboard.writeText(accessLink).catch(() => {});
              }}
            >
              <IconCopy /> Copiar enlace de acceso
            </button>
            <button className="modal-cancel" onClick={() => setQrModal(null)}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
