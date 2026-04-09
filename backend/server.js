const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { randomUUID, randomBytes } = require("crypto");
const { createPoolFromEnv, testConnection } = require("./db");
const mockData = require("./mockData");

dotenv.config();

const app = express();
const PORT = Number(process.env.BACKEND_PORT || 5174);
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || "http://localhost:" + (process.env.PORT || 5173) + "/api";
const allowedOrigins = ALLOW_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`CORS no permitido para origen: ${origin}`));
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);
app.use(express.json());

let dbReady = false;
let pool = null;

const PHONE_REGEX = /^[0-9+()\-\s]{7,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CUIDADOR_STATES = new Set(["activo", "inactivo", "egresado"]);
const VOLUNTARIO_STATES = new Set(["activo", "inactivo", "suspendido"]);
const IDIOMAS = new Set(["es", "en", "nah", "mix"]);
const AVISO_CATEGORIAS = new Set([
  "horarios",
  "reglas",
  "anuncios",
  "actividades",
  "nuevo_ingreso",
]);
const AVISO_PRIORIDADES = new Set(["normal", "urgente"]);

const ACCESS_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ACCESS_CODE_LENGTH = 16;
const ACCESS_PREFIX = {
  cuidador: { publicId: "CU", token: "CG" },
  voluntario: { publicId: "VO", token: "VL" },
};

function randomAccessChunk(length) {
  if (length <= 0) return "";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += ACCESS_CODE_ALPHABET[bytes[i] % ACCESS_CODE_ALPHABET.length];
  }
  return out;
}

function buildAccessCode(prefix) {
  const safePrefix = asString(prefix, 4).toUpperCase();
  const tailLen = Math.max(0, ACCESS_CODE_LENGTH - safePrefix.length);
  return `${safePrefix}${randomAccessChunk(tailLen)}`.slice(0, ACCESS_CODE_LENGTH);
}

function normalizeAccessCode(input) {
  return asString(input, 80).replace(/\s+/g, "").toUpperCase();
}

function hasCodeInMock(field, code) {
  const candidate = normalizeAccessCode(code);
  if (!candidate) return false;

  const inCuidadores = mockData.cuidadores.some(
    (row) => normalizeAccessCode(row?.[field]) === candidate,
  );
  if (inCuidadores) return true;

  return mockData.voluntarios.some(
    (row) => normalizeAccessCode(row?.[field]) === candidate,
  );
}

async function hasCodeInDb(field, code) {
  const candidate = normalizeAccessCode(code);
  if (!candidate) return false;

  const [cRows] = await pool.query(
    `SELECT 1 AS ok FROM cuidadores WHERE ${field} = ? LIMIT 1`,
    [candidate],
  );
  if (cRows.length > 0) return true;

  const [vRows] = await pool.query(
    `SELECT 1 AS ok FROM voluntarios WHERE ${field} = ? LIMIT 1`,
    [candidate],
  );
  return vRows.length > 0;
}

async function generateUniqueAccessCode({ prefix, field }) {
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const candidate = buildAccessCode(prefix);
    const exists = dbReady
      ? await hasCodeInDb(field, candidate)
      : hasCodeInMock(field, candidate);
    if (!exists) return candidate;
  }
  throw new Error(`No se pudo generar un valor unico para ${field}`);
}

async function buildIdentityPair(role) {
  const cfg = ACCESS_PREFIX[role];
  if (!cfg) throw new Error(`Rol no soportado para identidad: ${role}`);

  const public_id = await generateUniqueAccessCode({
    prefix: cfg.publicId,
    field: "public_id",
  });
  const token_acceso = await generateUniqueAccessCode({
    prefix: cfg.token,
    field: "token_acceso",
  });

  return { public_id, token_acceso };
}

async function columnExists(tableName, columnName) {
  const [rows] = await pool.query(
    `SELECT 1
       FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND COLUMN_NAME = ?
      LIMIT 1`,
    [tableName, columnName],
  );
  return rows.length > 0;
}

async function ensureColumn(tableName, columnName, ddl) {
  const exists = await columnExists(tableName, columnName);
  if (exists) return;
  await pool.query(
    `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${ddl}`,
  );
}

async function indexExists(tableName, indexName) {
  const [rows] = await pool.query(
    `SELECT 1
       FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND INDEX_NAME = ?
      LIMIT 1`,
    [tableName, indexName],
  );
  return rows.length > 0;
}

async function ensureUniqueIndex(tableName, indexName, columnName) {
  const exists = await indexExists(tableName, indexName);
  if (exists) return;
  await pool.query(
    `ALTER TABLE ${tableName} ADD UNIQUE INDEX ${indexName} (${columnName})`,
  );
}

async function backfillAccessIdentity(tableName, role) {
  const [rows] = await pool.query(
    `SELECT id, public_id, token_acceso FROM ${tableName}`,
  );

  for (const row of rows) {
    let public_id = normalizeAccessCode(row.public_id);
    let token_acceso = normalizeAccessCode(row.token_acceso);

    if (!public_id) {
      public_id = await generateUniqueAccessCode({
        prefix: ACCESS_PREFIX[role].publicId,
        field: "public_id",
      });
    }

    if (!token_acceso) {
      token_acceso = await generateUniqueAccessCode({
        prefix: ACCESS_PREFIX[role].token,
        field: "token_acceso",
      });
    }

    await pool.query(
      `UPDATE ${tableName}
          SET public_id = ?,
              token_acceso = ?
        WHERE id = ?`,
      [public_id, token_acceso, row.id],
    );
  }
}

async function ensureAccessIdentityColumns() {
  await ensureColumn("cuidadores", "public_id", "CHAR(16) NULL");
  await ensureColumn("cuidadores", "token_acceso", "CHAR(16) NULL");
  await ensureColumn("voluntarios", "public_id", "CHAR(16) NULL");
  await ensureColumn("voluntarios", "token_acceso", "CHAR(16) NULL");

  await backfillAccessIdentity("cuidadores", "cuidador");
  await backfillAccessIdentity("voluntarios", "voluntario");

  await ensureUniqueIndex("cuidadores", "uq_cuidadores_public_id", "public_id");
  await ensureUniqueIndex("cuidadores", "uq_cuidadores_token", "token_acceso");
  await ensureUniqueIndex("voluntarios", "uq_voluntarios_public_id", "public_id");
  await ensureUniqueIndex("voluntarios", "uq_voluntarios_token", "token_acceso");
}

async function bootstrapDb() {
  try {
    pool = createPoolFromEnv();
    await testConnection(pool);
    await ensureAccessIdentityColumns();
    dbReady = true;
    console.log("[mcmoments] MySQL conectado");
  } catch (error) {
    dbReady = false;
    console.warn("[mcmoments] MySQL no disponible, usando mocks");
    console.warn(error.message);
  }
}

function nowIso() {
  return new Date().toISOString();
}

function nowMysqlTimestamp() {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function badRequest(res, message, details = null) {
  return res.status(400).json({ ok: false, message, details });
}

function asString(value, max = 255) {
  if (value === null || value === undefined) return "";
  return String(value).trim().slice(0, max);
}

function validateRequiredText(errors, key, value, label, max = 255) {
  const text = asString(value, max);
  if (!text) {
    errors[key] = `${label} es requerido`;
  }
  return text;
}

function validateOptionalEmail(errors, key, value) {
  const email = asString(value, 190);
  if (!email) return null;
  if (!EMAIL_REGEX.test(email)) {
    errors[key] = "Correo electronico invalido";
    return null;
  }
  return email.toLowerCase();
}

function validateRequiredPhone(errors, key, value, label) {
  const phone = asString(value, 30);
  if (!phone) {
    errors[key] = `${label} es requerido`;
    return "";
  }
  if (!PHONE_REGEX.test(phone)) {
    errors[key] = `${label} tiene formato invalido`;
  }
  return phone;
}

function validateDate(errors, key, value, label) {
  const date = asString(value, 20);
  if (!date) {
    errors[key] = `${label} es requerida`;
    return "";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors[key] = `${label} debe tener formato YYYY-MM-DD`;
  }
  return date;
}

function validateInt(
  errors,
  key,
  value,
  label,
  { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {},
) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    errors[key] = `${label} debe ser entero`;
    return null;
  }
  if (parsed < min || parsed > max) {
    errors[key] = `${label} fuera de rango`;
  }
  return parsed;
}

function normalizeAvisoCategoria(raw) {
  const value = asString(raw, 40).toLowerCase();
  if (value === "actividad") return "actividades";
  if (value === "general" || value === "urgente") return "anuncios";
  if (AVISO_CATEGORIAS.has(value)) return value;
  return "anuncios";
}

function normalizeAvisoPrioridad(rawPriority, rawCategory) {
  const value = asString(rawPriority, 20).toLowerCase();
  if (AVISO_PRIORIDADES.has(value)) return value;
  if (asString(rawCategory, 20).toLowerCase() === "urgente") return "urgente";
  return "normal";
}

function sanitizeVoluntario(row) {
  if (!row) return row;
  const { password_hash, ...safe } = row;
  return safe;
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    dbReady,
    mode: dbReady ? "mysql" : "mock",
    at: nowIso(),
  });
});

app.post("/api/admin/login", (req, res) => {
  const { pin } = req.body;
  if (pin !== "1234") {
    return res.status(401).json({ ok: false, message: "PIN invalido" });
  }
  return res.json({
    ok: true,
    admin: { nombre: "Admin Casa Ronald", rol: "staff" },
  });
});

app.post("/api/acceso/resolve", async (req, res) => {
  const code = normalizeAccessCode(req.body?.code || req.body?.d || req.body?.token);
  if (!code) {
    return badRequest(res, "Codigo de acceso requerido");
  }

  if (!dbReady) {
    const cuidador = mockData.cuidadores.find((row) => {
      return (
        normalizeAccessCode(row.token_acceso) === code ||
        normalizeAccessCode(row.public_id) === code
      );
    });

    if (cuidador) {
      if (cuidador.estado && cuidador.estado !== "activo") {
        return res.status(403).json({
          ok: false,
          message: "Este codigo pertenece a un cuidador inactivo",
        });
      }
      const fullName = `${cuidador.nombre || ""} ${cuidador.apellido_paterno || ""}`.trim();
      return res.json({
        ok: true,
        role: "cuidador",
        public_id: cuidador.public_id,
        db_id: cuidador.id,
        name: fullName,
        profile: cuidador,
      });
    }

    const voluntario = mockData.voluntarios.find((row) => {
      return (
        normalizeAccessCode(row.token_acceso) === code ||
        normalizeAccessCode(row.public_id) === code
      );
    });

    if (voluntario) {
      if (voluntario.estado !== "activo") {
        return res.status(403).json({
          ok: false,
          message: "Este codigo pertenece a un voluntario inactivo",
        });
      }
      const fullName = `${voluntario.nombre || ""} ${voluntario.apellido_paterno || ""}`.trim();
      return res.json({
        ok: true,
        role: "voluntario",
        public_id: voluntario.public_id,
        db_id: voluntario.id,
        name: fullName,
        profile: sanitizeVoluntario(voluntario),
      });
    }

    return res.status(404).json({ ok: false, message: "Codigo no valido" });
  }

  const [cRows] = await pool.query(
    `SELECT
      id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno,
      telefono, email, idioma_preferido, habitacion, piso, fecha_ingreso, estado,
      menor_nombre, menor_edad, menor_hospital, menor_diagnostico_general,
      emergencia_nombre, emergencia_telefono, emergencia_parentesco
     FROM cuidadores
     WHERE token_acceso = ? OR public_id = ?
     LIMIT 1`,
    [code, code],
  );

  if (cRows.length > 0) {
    const cuidador = cRows[0];
    if (cuidador.estado !== "activo") {
      return res.status(403).json({
        ok: false,
        message: "Este codigo pertenece a un cuidador inactivo",
      });
    }

    const fullName = `${cuidador.nombre || ""} ${cuidador.apellido_paterno || ""}`.trim();
    return res.json({
      ok: true,
      role: "cuidador",
      public_id: cuidador.public_id,
      db_id: cuidador.id,
      name: fullName,
      profile: cuidador,
    });
  }

  const [vRows] = await pool.query(
    `SELECT
      id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno,
      telefono, email, direccion, usuario, estado,
      turno_manana, turno_tarde, turno_noche, created_at, updated_at
     FROM voluntarios
     WHERE token_acceso = ? OR public_id = ?
     LIMIT 1`,
    [code, code],
  );

  if (vRows.length > 0) {
    const voluntario = vRows[0];
    if (voluntario.estado !== "activo") {
      return res.status(403).json({
        ok: false,
        message: "Este codigo pertenece a un voluntario inactivo",
      });
    }
    const fullName = `${voluntario.nombre || ""} ${voluntario.apellido_paterno || ""}`.trim();
    return res.json({
      ok: true,
      role: "voluntario",
      public_id: voluntario.public_id,
      db_id: voluntario.id,
      name: fullName,
      profile: voluntario,
    });
  }

  return res.status(404).json({ ok: false, message: "Codigo no valido" });
});

app.get("/api/reglas", async (_req, res) => {
  if (!dbReady) {
    return res.json(
      [...mockData.reglas]
        .filter((r) => r.activa !== 0)
        .sort((a, b) => a.orden - b.orden),
    );
  }

  const [rows] = await pool.query(
    "SELECT id, texto, orden, activa, created_at, updated_at FROM reglas_casa WHERE activa = 1 ORDER BY orden ASC, created_at ASC",
  );
  res.json(rows);
});

app.post("/api/reglas", async (req, res) => {
  const errors = {};
  const texto = validateRequiredText(
    errors,
    "texto",
    req.body?.texto,
    "La regla",
    255,
  );

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  const row = {
    id: randomUUID(),
    texto,
    activa: 1,
    orden: 1,
  };

  if (!dbReady) {
    const nextOrder =
      (mockData.reglas.reduce(
        (max, r) => Math.max(max, Number(r.orden || 0)),
        0,
      ) || 0) + 1;
    row.orden = nextOrder;
    mockData.reglas.push(row);
    return res.status(201).json(row);
  }

  const [meta] = await pool.query(
    "SELECT COALESCE(MAX(orden), 0) + 1 AS next_orden FROM reglas_casa WHERE activa = 1",
  );
  row.orden = Number(meta[0].next_orden || 1);

  await pool.query(
    "INSERT INTO reglas_casa (id, texto, orden, activa) VALUES (?, ?, ?, ?)",
    [row.id, row.texto, row.orden, row.activa],
  );

  res.status(201).json(row);
});

app.put("/api/reglas/:id", async (req, res) => {
  const { id } = req.params;
  const errors = {};
  const texto = validateRequiredText(
    errors,
    "texto",
    req.body?.texto,
    "La regla",
    255,
  );

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  if (!dbReady) {
    const idx = mockData.reglas.findIndex((r) => r.id === id);
    if (idx === -1) {
      return res.status(404).json({ ok: false, message: "Regla no encontrada" });
    }

    mockData.reglas[idx] = {
      ...mockData.reglas[idx],
      texto,
    };

    return res.json(mockData.reglas[idx]);
  }

  const [result] = await pool.query(
    "UPDATE reglas_casa SET texto = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [texto, id],
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ ok: false, message: "Regla no encontrada" });
  }

  const [rows] = await pool.query(
    "SELECT id, texto, orden, activa, created_at, updated_at FROM reglas_casa WHERE id = ? LIMIT 1",
    [id],
  );

  return res.json(rows[0]);
});

app.delete("/api/reglas/:id", async (req, res) => {
  const { id } = req.params;

  if (!dbReady) {
    const prevLength = mockData.reglas.length;
    mockData.reglas = mockData.reglas.filter((r) => r.id !== id);
    if (mockData.reglas.length === prevLength) {
      return res
        .status(404)
        .json({ ok: false, message: "Regla no encontrada" });
    }
    mockData.reglas = mockData.reglas
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))
      .map((r, idx) => ({ ...r, orden: idx + 1 }));
    return res.json({ ok: true, id });
  }

  const [result] = await pool.query("DELETE FROM reglas_casa WHERE id = ?", [
    id,
  ]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ ok: false, message: "Regla no encontrada" });
  }

  res.json({ ok: true, id });
});

app.get("/api/cuidadores", async (_req, res) => {
  if (!dbReady) return res.json(mockData.cuidadores);
  const [rows] = await pool.query(
    "SELECT * FROM cuidadores ORDER BY created_at DESC",
  );
  res.json(rows);
});

app.post("/api/cuidadores", async (req, res) => {
  const payload = req.body;
  const errors = {};

  const nombre = validateRequiredText(
    errors,
    "nombre",
    payload?.nombre,
    "Nombre",
    120,
  );
  const apellido_paterno = validateRequiredText(
    errors,
    "apellido_paterno",
    payload?.apellido_paterno,
    "Apellido paterno",
    120,
  );
  const apellido_materno = asString(payload?.apellido_materno, 120) || null;
  const telefono = validateRequiredPhone(
    errors,
    "telefono",
    payload?.telefono,
    "Telefono",
  );
  const email = validateOptionalEmail(errors, "email", payload?.email);

  const idioma_preferido =
    asString(payload?.idioma_preferido, 10).toLowerCase() || "es";
  if (!IDIOMAS.has(idioma_preferido)) {
    errors.idioma_preferido = "Idioma preferido invalido";
  }

  const habitacion = validateRequiredText(
    errors,
    "habitacion",
    payload?.habitacion,
    "Habitacion",
    20,
  );
  const piso = validateInt(errors, "piso", payload?.piso ?? 1, "Piso", {
    min: 1,
    max: 99,
  });
  const fecha_ingreso = validateDate(
    errors,
    "fecha_ingreso",
    payload?.fecha_ingreso || nowIso().slice(0, 10),
    "Fecha de ingreso",
  );

  const estado = asString(payload?.estado, 20).toLowerCase() || "activo";
  if (!CUIDADOR_STATES.has(estado)) {
    errors.estado = "Estado invalido";
  }

  const menor_nombre = validateRequiredText(
    errors,
    "menor_nombre",
    payload?.menor_nombre,
    "Nombre del menor",
    120,
  );
  const menor_edad = validateInt(
    errors,
    "menor_edad",
    payload?.menor_edad,
    "Edad del menor",
    { min: 0, max: 120 },
  );
  const menor_hospital = validateRequiredText(
    errors,
    "menor_hospital",
    payload?.menor_hospital,
    "Hospital",
    160,
  );
  const menor_diagnostico_general = validateRequiredText(
    errors,
    "menor_diagnostico_general",
    payload?.menor_diagnostico_general,
    "Diagnostico general",
    255,
  );

  const emergencia_nombre = validateRequiredText(
    errors,
    "emergencia_nombre",
    payload?.emergencia_nombre,
    "Contacto de emergencia",
    120,
  );
  const emergencia_telefono = validateRequiredPhone(
    errors,
    "emergencia_telefono",
    payload?.emergencia_telefono,
    "Telefono de emergencia",
  );
  const emergencia_parentesco = validateRequiredText(
    errors,
    "emergencia_parentesco",
    payload?.emergencia_parentesco,
    "Parentesco",
    60,
  );

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  const id = randomUUID();
  const identity = await buildIdentityPair("cuidador");
  const row = {
    id,
    public_id: identity.public_id,
    token_acceso: identity.token_acceso,
    nombre,
    apellido_paterno,
    apellido_materno,
    telefono,
    email,
    idioma_preferido,
    habitacion,
    piso,
    fecha_ingreso,
    estado,
    menor_nombre,
    menor_edad,
    menor_hospital,
    menor_diagnostico_general,
    emergencia_nombre,
    emergencia_telefono,
    emergencia_parentesco,
  };

  if (!dbReady) {
    mockData.cuidadores.unshift(row);
    return res.status(201).json(row);
  }

  await pool.query(
    `INSERT INTO cuidadores (
      id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno, telefono, email, idioma_preferido,
      habitacion, piso, fecha_ingreso, estado, menor_nombre, menor_edad, menor_hospital,
      menor_diagnostico_general, emergencia_nombre, emergencia_telefono, emergencia_parentesco
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.public_id,
      row.token_acceso,
      row.nombre,
      row.apellido_paterno,
      row.apellido_materno,
      row.telefono,
      row.email,
      row.idioma_preferido,
      row.habitacion,
      row.piso,
      row.fecha_ingreso,
      row.estado,
      row.menor_nombre,
      row.menor_edad,
      row.menor_hospital,
      row.menor_diagnostico_general,
      row.emergencia_nombre,
      row.emergencia_telefono,
      row.emergencia_parentesco,
    ],
  );

  res.status(201).json(row);
});

app.put("/api/cuidadores/:id", async (req, res) => {
  const { id } = req.params;
  const payload = req.body;
  const errors = {};

  const nombre = validateRequiredText(
    errors,
    "nombre",
    payload?.nombre,
    "Nombre",
    120,
  );
  const apellido_paterno = validateRequiredText(
    errors,
    "apellido_paterno",
    payload?.apellido_paterno,
    "Apellido paterno",
    120,
  );
  const apellido_materno = asString(payload?.apellido_materno, 120) || null;
  const telefono = validateRequiredPhone(
    errors,
    "telefono",
    payload?.telefono,
    "Telefono",
  );
  const email = validateOptionalEmail(errors, "email", payload?.email);

  const idioma_preferido =
    asString(payload?.idioma_preferido, 10).toLowerCase() || "es";
  if (!IDIOMAS.has(idioma_preferido)) {
    errors.idioma_preferido = "Idioma preferido invalido";
  }

  const habitacion = validateRequiredText(
    errors,
    "habitacion",
    payload?.habitacion,
    "Habitacion",
    20,
  );
  const piso = validateInt(errors, "piso", payload?.piso ?? 1, "Piso", {
    min: 1,
    max: 99,
  });
  const fecha_ingreso = validateDate(
    errors,
    "fecha_ingreso",
    payload?.fecha_ingreso || nowIso().slice(0, 10),
    "Fecha de ingreso",
  );

  const estado = asString(payload?.estado, 20).toLowerCase() || "activo";
  if (!CUIDADOR_STATES.has(estado)) {
    errors.estado = "Estado invalido";
  }

  const menor_nombre = validateRequiredText(
    errors,
    "menor_nombre",
    payload?.menor_nombre,
    "Nombre del menor",
    120,
  );
  const menor_edad = validateInt(
    errors,
    "menor_edad",
    payload?.menor_edad,
    "Edad del menor",
    { min: 0, max: 120 },
  );
  const menor_hospital = validateRequiredText(
    errors,
    "menor_hospital",
    payload?.menor_hospital,
    "Hospital",
    160,
  );
  const menor_diagnostico_general = validateRequiredText(
    errors,
    "menor_diagnostico_general",
    payload?.menor_diagnostico_general,
    "Diagnostico general",
    255,
  );

  const emergencia_nombre = validateRequiredText(
    errors,
    "emergencia_nombre",
    payload?.emergencia_nombre,
    "Contacto de emergencia",
    120,
  );
  const emergencia_telefono = validateRequiredPhone(
    errors,
    "emergencia_telefono",
    payload?.emergencia_telefono,
    "Telefono de emergencia",
  );
  const emergencia_parentesco = validateRequiredText(
    errors,
    "emergencia_parentesco",
    payload?.emergencia_parentesco,
    "Parentesco",
    60,
  );

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  if (!dbReady) {
    const idx = mockData.cuidadores.findIndex((c) => c.id === id);
    if (idx === -1) {
      return res
        .status(404)
        .json({ ok: false, message: "Cuidador no encontrado" });
    }

    const current = mockData.cuidadores[idx];
    const updated = {
      ...current,
      nombre,
      apellido_paterno,
      apellido_materno,
      telefono,
      email,
      idioma_preferido,
      habitacion,
      piso,
      fecha_ingreso,
      estado,
      menor_nombre,
      menor_edad,
      menor_hospital,
      menor_diagnostico_general,
      emergencia_nombre,
      emergencia_telefono,
      emergencia_parentesco,
    };

    mockData.cuidadores[idx] = updated;
    return res.json(updated);
  }

  const [existing] = await pool.query(
    "SELECT id FROM cuidadores WHERE id = ? LIMIT 1",
    [id],
  );
  if (existing.length === 0) {
    return res
      .status(404)
      .json({ ok: false, message: "Cuidador no encontrado" });
  }

  await pool.query(
    `UPDATE cuidadores
     SET nombre = ?, apellido_paterno = ?, apellido_materno = ?, telefono = ?, email = ?,
         idioma_preferido = ?, habitacion = ?, piso = ?, fecha_ingreso = ?, estado = ?,
         menor_nombre = ?, menor_edad = ?, menor_hospital = ?, menor_diagnostico_general = ?,
         emergencia_nombre = ?, emergencia_telefono = ?, emergencia_parentesco = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      nombre,
      apellido_paterno,
      apellido_materno,
      telefono,
      email,
      idioma_preferido,
      habitacion,
      piso,
      fecha_ingreso,
      estado,
      menor_nombre,
      menor_edad,
      menor_hospital,
      menor_diagnostico_general,
      emergencia_nombre,
      emergencia_telefono,
      emergencia_parentesco,
      id,
    ],
  );

  const [rows] = await pool.query(
    "SELECT * FROM cuidadores WHERE id = ? LIMIT 1",
    [id],
  );
  return res.json(rows[0]);
});

app.delete("/api/cuidadores/:id", async (req, res) => {
  const { id } = req.params;

  if (!dbReady) {
    const prevLength = mockData.cuidadores.length;
    mockData.cuidadores = mockData.cuidadores.filter((c) => c.id !== id);
    mockData.citas = mockData.citas.filter((c) => c.cuidador_id !== id);
    mockData.relevos = mockData.relevos.filter((r) => r.cuidador_id !== id);
    if (mockData.cuidadores.length === prevLength) {
      return res
        .status(404)
        .json({ ok: false, message: "Cuidador no encontrado" });
    }
    return res.json({ ok: true, id });
  }

  await pool.query("DELETE FROM citas WHERE cuidador_id = ?", [id]);
  await pool.query("DELETE FROM relevos WHERE cuidador_id = ?", [id]);
  const [result] = await pool.query("DELETE FROM cuidadores WHERE id = ?", [
    id,
  ]);

  if (result.affectedRows === 0) {
    return res
      .status(404)
      .json({ ok: false, message: "Cuidador no encontrado" });
  }

  res.json({ ok: true, id });
});

app.get("/api/voluntarios", async (_req, res) => {
  if (!dbReady) {
    return res.json(mockData.voluntarios.map(sanitizeVoluntario));
  }
  const [rows] = await pool.query(
    `SELECT
      id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno, telefono, email,
      direccion, usuario, estado, turno_manana, turno_tarde, turno_noche,
      created_at, updated_at
     FROM voluntarios
     ORDER BY created_at DESC`,
  );
  res.json(rows);
});

app.post("/api/voluntarios", async (req, res) => {
  const payload = req.body;
  const errors = {};

  const nombre = validateRequiredText(
    errors,
    "nombre",
    payload?.nombre,
    "Nombre",
    120,
  );
  const apellido_paterno = validateRequiredText(
    errors,
    "apellido_paterno",
    payload?.apellido_paterno,
    "Apellido paterno",
    120,
  );
  const apellido_materno = asString(payload?.apellido_materno, 120) || null;
  const telefono = validateRequiredPhone(
    errors,
    "telefono",
    payload?.telefono,
    "Telefono",
  );
  const email = validateOptionalEmail(errors, "email", payload?.email);
  const direccion = validateRequiredText(
    errors,
    "direccion",
    payload?.direccion,
    "Direccion",
    255,
  );
  const usuario = validateRequiredText(
    errors,
    "usuario",
    payload?.usuario,
    "Usuario",
    60,
  ).toLowerCase();
  const password = asString(payload?.password, 120);
  if (!password) {
    errors.password = "Contrasena requerida";
  } else if (password.length < 6) {
    errors.password = "La contrasena debe tener al menos 6 caracteres";
  }

  const estado = asString(payload?.estado, 20).toLowerCase() || "activo";
  if (!VOLUNTARIO_STATES.has(estado)) {
    errors.estado = "Estado invalido";
  }

  const turno_manana = payload?.turno_manana ? 1 : 0;
  const turno_tarde = payload?.turno_tarde ? 1 : 0;
  const turno_noche = payload?.turno_noche ? 1 : 0;
  if (!turno_manana && !turno_tarde && !turno_noche) {
    errors.turnos = "Selecciona al menos un turno";
  }

  if (!dbReady) {
    const duplicated = mockData.voluntarios.some(
      (v) => asString(v.usuario, 60).toLowerCase() === usuario,
    );
    if (duplicated) {
      errors.usuario = "El usuario ya existe";
    }
  } else {
    const [existing] = await pool.query(
      "SELECT id FROM voluntarios WHERE usuario = ? LIMIT 1",
      [usuario],
    );
    if (existing.length > 0) {
      errors.usuario = "El usuario ya existe";
    }
  }

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  const identity = await buildIdentityPair("voluntario");

  const row = {
    id: randomUUID(),
    public_id: identity.public_id,
    token_acceso: identity.token_acceso,
    nombre,
    apellido_paterno,
    apellido_materno,
    telefono,
    email,
    direccion,
    usuario,
    password_hash: Buffer.from(password).toString("base64"),
    estado,
    turno_manana,
    turno_tarde,
    turno_noche,
  };

  if (!dbReady) {
    mockData.voluntarios.unshift(row);
    return res.status(201).json(sanitizeVoluntario(row));
  }

  await pool.query(
    `INSERT INTO voluntarios (
      id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno, telefono, email,
      direccion, usuario, password_hash, estado, turno_manana, turno_tarde, turno_noche
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
    [
      row.id,
      row.public_id,
      row.token_acceso,
      row.nombre,
      row.apellido_paterno,
      row.apellido_materno,
      row.telefono,
      row.email,
      row.direccion,
      row.usuario,
      row.password_hash,
      row.estado,
      row.turno_manana,
      row.turno_tarde,
      row.turno_noche,
    ],
  );

  res.status(201).json(sanitizeVoluntario(row));
});

app.put("/api/voluntarios/:id", async (req, res) => {
  const { id } = req.params;
  const payload = req.body;
  const errors = {};

  const nombre = validateRequiredText(
    errors,
    "nombre",
    payload?.nombre,
    "Nombre",
    120,
  );
  const apellido_paterno = validateRequiredText(
    errors,
    "apellido_paterno",
    payload?.apellido_paterno,
    "Apellido paterno",
    120,
  );
  const apellido_materno = asString(payload?.apellido_materno, 120) || null;
  const telefono = validateRequiredPhone(
    errors,
    "telefono",
    payload?.telefono,
    "Telefono",
  );
  const email = validateOptionalEmail(errors, "email", payload?.email);
  const direccion = validateRequiredText(
    errors,
    "direccion",
    payload?.direccion,
    "Direccion",
    255,
  );
  const usuario = validateRequiredText(
    errors,
    "usuario",
    payload?.usuario,
    "Usuario",
    60,
  ).toLowerCase();
  const password = asString(payload?.password, 120);
  if (password && password.length < 6) {
    errors.password = "La contrasena debe tener al menos 6 caracteres";
  }

  const estado = asString(payload?.estado, 20).toLowerCase() || "activo";
  if (!VOLUNTARIO_STATES.has(estado)) {
    errors.estado = "Estado invalido";
  }

  const turno_manana = payload?.turno_manana ? 1 : 0;
  const turno_tarde = payload?.turno_tarde ? 1 : 0;
  const turno_noche = payload?.turno_noche ? 1 : 0;
  if (!turno_manana && !turno_tarde && !turno_noche) {
    errors.turnos = "Selecciona al menos un turno";
  }

  if (!dbReady) {
    const idx = mockData.voluntarios.findIndex((v) => v.id === id);
    if (idx === -1) {
      return res
        .status(404)
        .json({ ok: false, message: "Voluntario no encontrado" });
    }

    const duplicated = mockData.voluntarios.some(
      (v) => v.id !== id && asString(v.usuario, 60).toLowerCase() === usuario,
    );
    if (duplicated) {
      errors.usuario = "El usuario ya existe";
    }

    if (Object.keys(errors).length > 0) {
      return badRequest(res, "Hay campos invalidos", errors);
    }

    const current = mockData.voluntarios[idx];
    const updated = {
      ...current,
      nombre,
      apellido_paterno,
      apellido_materno,
      telefono,
      email,
      direccion,
      usuario,
      estado,
      turno_manana,
      turno_tarde,
      turno_noche,
      password_hash: password
        ? Buffer.from(password).toString("base64")
        : current.password_hash,
    };

    mockData.voluntarios[idx] = updated;
    return res.json(sanitizeVoluntario(updated));
  }

  const [existingRow] = await pool.query(
    "SELECT id, password_hash FROM voluntarios WHERE id = ? LIMIT 1",
    [id],
  );
  if (existingRow.length === 0) {
    return res
      .status(404)
      .json({ ok: false, message: "Voluntario no encontrado" });
  }

  const [duplicatedUser] = await pool.query(
    "SELECT id FROM voluntarios WHERE usuario = ? AND id <> ? LIMIT 1",
    [usuario, id],
  );
  if (duplicatedUser.length > 0) {
    errors.usuario = "El usuario ya existe";
  }

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  const passwordHash = password
    ? Buffer.from(password).toString("base64")
    : existingRow[0].password_hash;

  await pool.query(
    `UPDATE voluntarios
     SET nombre = ?, apellido_paterno = ?, apellido_materno = ?, telefono = ?, email = ?,
         direccion = ?, usuario = ?, password_hash = ?, estado = ?,
         turno_manana = ?, turno_tarde = ?, turno_noche = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      nombre,
      apellido_paterno,
      apellido_materno,
      telefono,
      email,
      direccion,
      usuario,
      passwordHash,
      estado,
      turno_manana,
      turno_tarde,
      turno_noche,
      id,
    ],
  );

  const [rows] = await pool.query(
    `SELECT
      id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno, telefono, email,
      direccion, usuario, estado, turno_manana, turno_tarde, turno_noche,
      created_at, updated_at
     FROM voluntarios
     WHERE id = ? LIMIT 1`,
    [id],
  );

  res.json(rows[0]);
});

app.delete("/api/voluntarios/:id", async (req, res) => {
  const { id } = req.params;

  if (!dbReady) {
    const prevLength = mockData.voluntarios.length;
    mockData.voluntarios = mockData.voluntarios.filter((v) => v.id !== id);
    mockData.relevos = mockData.relevos.map((r) => {
      if (r.voluntario_id !== id) return r;
      return {
        ...r,
        voluntario_id: null,
        estado: ["aceptado", "en_curso"].includes(r.estado)
          ? "sin_voluntario"
          : r.estado,
      };
    });

    if (mockData.voluntarios.length === prevLength) {
      return res
        .status(404)
        .json({ ok: false, message: "Voluntario no encontrado" });
    }

    return res.json({ ok: true, id });
  }

  await pool.query(
    "UPDATE relevos SET voluntario_id = NULL, estado = IF(estado IN ('aceptado', 'en_curso'), 'sin_voluntario', estado) WHERE voluntario_id = ?",
    [id],
  );
  const [result] = await pool.query("DELETE FROM voluntarios WHERE id = ?", [
    id,
  ]);

  if (result.affectedRows === 0) {
    return res
      .status(404)
      .json({ ok: false, message: "Voluntario no encontrado" });
  }

  res.json({ ok: true, id });
});

app.get("/api/avisos", async (_req, res) => {
  if (!dbReady) return res.json(mockData.avisos);
  const [rows] = await pool.query(
    "SELECT * FROM avisos WHERE activo = 1 ORDER BY fecha_publicacion DESC",
  );
  res.json(rows);
});

app.post("/api/avisos", async (req, res) => {
  const payload = req.body;
  const errors = {};

  const titulo = validateRequiredText(
    errors,
    "titulo",
    payload?.titulo,
    "Titulo",
    180,
  );
  const contenido = validateRequiredText(
    errors,
    "contenido",
    payload?.contenido,
    "Contenido",
    8000,
  );
  const categoria = normalizeAvisoCategoria(
    payload?.categoria || payload?.tipo,
  );
  const prioridad = normalizeAvisoPrioridad(
    payload?.prioridad,
    payload?.categoria || payload?.tipo,
  );

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  const row = {
    id: randomUUID(),
    titulo,
    contenido,
    categoria,
    prioridad,
    activo: 1,
    fecha_publicacion: nowIso(),
  };

  if (!dbReady) {
    mockData.avisos.unshift(row);
    return res.status(201).json(row);
  }

  await pool.query(
    `INSERT INTO avisos (id, titulo, contenido, categoria, prioridad, activo, fecha_publicacion)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.titulo,
      row.contenido,
      row.categoria,
      row.prioridad,
      row.activo,
      nowMysqlTimestamp(),
    ],
  );

  res.status(201).json(row);
});

app.delete("/api/avisos/:id", async (req, res) => {
  const { id } = req.params;

  if (!dbReady) {
    const prevLength = mockData.avisos.length;
    mockData.avisos = mockData.avisos.filter((a) => a.id !== id);
    if (mockData.avisos.length === prevLength) {
      return res
        .status(404)
        .json({ ok: false, message: "Aviso no encontrado" });
    }
    return res.json({ ok: true, id });
  }

  const [result] = await pool.query(
    "UPDATE avisos SET activo = 0 WHERE id = ?",
    [id],
  );
  if (result.affectedRows === 0) {
    return res.status(404).json({ ok: false, message: "Aviso no encontrado" });
  }

  res.json({ ok: true, id });
});

app.get("/api/citas", async (req, res) => {
  const { cuidadorId } = req.query;
  if (!cuidadorId)
    return res.status(400).json({ message: "cuidadorId es requerido" });

  if (!dbReady) {
    return res.json(
      mockData.citas.filter((cita) => cita.cuidador_id === cuidadorId),
    );
  }

  const [rows] = await pool.query(
    "SELECT * FROM citas WHERE cuidador_id = ? ORDER BY fecha ASC, hora_inicio ASC",
    [cuidadorId],
  );
  res.json(rows);
});

app.post("/api/citas", async (req, res) => {
  const payload = req.body;
  const errors = {};

  const cuidador_id = validateRequiredText(
    errors,
    "cuidador_id",
    payload?.cuidador_id,
    "Cuidador",
    36,
  );
  const titulo = validateRequiredText(
    errors,
    "titulo",
    payload?.titulo,
    "Titulo",
    160,
  );
  const hospital = validateRequiredText(
    errors,
    "hospital",
    payload?.hospital,
    "Hospital",
    160,
  );
  const fecha = validateDate(errors, "fecha", payload?.fecha, "Fecha");
  const hora_inicio = validateRequiredText(
    errors,
    "hora_inicio",
    payload?.hora_inicio,
    "Hora de inicio",
    20,
  );
  const hora_fin_estimada = validateRequiredText(
    errors,
    "hora_fin_estimada",
    payload?.hora_fin_estimada,
    "Hora fin estimada",
    20,
  );
  const duracion_estimada_min = validateInt(
    errors,
    "duracion_estimada_min",
    payload?.duracion_estimada_min ?? 60,
    "Duracion estimada",
    { min: 5, max: 720 },
  );
  const notas = asString(payload?.notas, 255) || null;

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  const row = {
    id: randomUUID(),
    cuidador_id,
    titulo,
    hospital,
    fecha,
    hora_inicio,
    hora_fin_estimada,
    duracion_estimada_min,
    notas,
  };

  if (!dbReady) {
    mockData.citas.push(row);
    return res.status(201).json(row);
  }

  await pool.query(
    `INSERT INTO citas (
      id, cuidador_id, titulo, hospital, fecha, hora_inicio, hora_fin_estimada, duracion_estimada_min, notas
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.cuidador_id,
      row.titulo,
      row.hospital,
      row.fecha,
      row.hora_inicio,
      row.hora_fin_estimada,
      row.duracion_estimada_min,
      row.notas,
    ],
  );

  res.status(201).json(row);
});

app.get("/api/relevos", async (_req, res) => {
  if (!dbReady) return res.json(mockData.relevos);
  const [rows] = await pool.query("SELECT * FROM relevos ORDER BY solicitado_en DESC");
  res.json(rows);
});

app.get("/api/relevos/:id", async (req, res) => {
  const { id } = req.params;

  if (!dbReady) {
    const relevo = mockData.relevos.find((item) => item.id === id);
    if (!relevo)
      return res.status(404).json({ message: "Relevo no encontrado" });

    let voluntario = null;
    if (relevo.voluntario_id) {
      voluntario =
        mockData.voluntarios.find((item) => item.id === relevo.voluntario_id) ||
        null;
    }

    return res.json({
      ...relevo,
      voluntario_nombre: voluntario?.nombre || null,
      voluntario_apellido_paterno: voluntario?.apellido_paterno || null,
    });
  }

  const [rows] = await pool.query(
    `SELECT r.*, v.nombre AS voluntario_nombre, v.apellido_paterno AS voluntario_apellido_paterno
      FROM relevos r
      LEFT JOIN voluntarios v ON v.id = r.voluntario_id
      WHERE r.id = ?
      LIMIT 1`,
    [id],
  );

  if (!rows[0])
    return res.status(404).json({ message: "Relevo no encontrado" });
  res.json(rows[0]);
});

app.post("/api/relevos", async (req, res) => {
  const payload = req.body;
  const errors = {};

  const cuidador_id = validateRequiredText(
    errors,
    "cuidador_id",
    payload?.cuidador_id,
    "Cuidador",
    36,
  );
  const piso = validateInt(errors, "piso", payload?.piso, "Piso", {
    min: 1,
    max: 99,
  });
  const habitacion = validateRequiredText(
    errors,
    "habitacion",
    payload?.habitacion,
    "Habitacion",
    20,
  );
  const duracion_solicitada_min = validateInt(
    errors,
    "duracion_solicitada_min",
    payload?.duracion_solicitada_min ?? 25,
    "Duracion solicitada",
    { min: 5, max: 180 },
  );

  if (Object.keys(errors).length > 0) {
    return badRequest(res, "Hay campos invalidos", errors);
  }

  const row = {
    id: randomUUID(),
    cuidador_id,
    voluntario_id: null,
    piso,
    habitacion,
    estado: "pendiente",
    solicitado_en: nowIso(),
    duracion_solicitada_min,
    duracion_real_min: null,
  };

  if (!dbReady) {
    mockData.relevos.unshift(row);
    return res.status(201).json(row);
  }

  await pool.query(
    `INSERT INTO relevos (
      id, cuidador_id, voluntario_id, piso, habitacion, estado, solicitado_en, duracion_solicitada_min, duracion_real_min
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.cuidador_id,
      row.voluntario_id,
      row.piso,
      row.habitacion,
      row.estado,
      nowMysqlTimestamp(),
      row.duracion_solicitada_min,
      row.duracion_real_min,
    ],
  );

  res.status(201).json(row);
});

app.patch("/api/relevos/cancel-pending", async (req, res) => {
  const { cuidador_id } = req.body;
  if (!cuidador_id)
    return res.status(400).json({ message: "cuidador_id es requerido" });

  if (!dbReady) {
    let updated = 0;
    for (const relevo of mockData.relevos) {
      if (
        relevo.cuidador_id === cuidador_id &&
        (relevo.estado === "pendiente" || relevo.estado === "aceptado")
      ) {
        relevo.estado = "cancelado";
        relevo.finalizado_en = nowIso();
        updated += 1;
      }
    }
    return res.json({ ok: true, updated });
  }

  const [result] = await pool.query(
    `UPDATE relevos
      SET estado = 'cancelado', finalizado_en = ?
      WHERE cuidador_id = ? AND estado IN ('pendiente', 'aceptado')`,
    [nowMysqlTimestamp(), cuidador_id],
  );

  res.json({ ok: true, updated: result.affectedRows || 0 });
});

app.patch("/api/relevos/:id/accept", async (req, res) => {
  const { id } = req.params;
  const { voluntario_id } = req.body;

  if (!asString(voluntario_id, 36)) {
    return badRequest(res, "voluntario_id es requerido");
  }

  if (!dbReady) {
    const relevo = mockData.relevos.find((item) => item.id === id);
    if (!relevo)
      return res.status(404).json({ message: "Relevo no encontrado" });
    relevo.estado = "aceptado";
    relevo.voluntario_id = voluntario_id;
    relevo.aceptado_en = nowIso();
    return res.json(relevo);
  }

  await pool.query(
    "UPDATE relevos SET estado = 'aceptado', voluntario_id = ?, aceptado_en = ? WHERE id = ?",
    [voluntario_id, nowMysqlTimestamp(), id],
  );
  const [rows] = await pool.query("SELECT * FROM relevos WHERE id = ?", [id]);
  res.json(rows[0]);
});

app.patch("/api/relevos/:id/cancel", async (req, res) => {
  const { id } = req.params;

  if (!dbReady) {
    const relevo = mockData.relevos.find((item) => item.id === id);
    if (!relevo)
      return res.status(404).json({ message: "Relevo no encontrado" });
    relevo.estado = "cancelado";
    relevo.finalizado_en = nowIso();
    return res.json(relevo);
  }

  await pool.query(
    "UPDATE relevos SET estado = 'cancelado', finalizado_en = ? WHERE id = ?",
    [nowMysqlTimestamp(), id],
  );
  const [rows] = await pool.query("SELECT * FROM relevos WHERE id = ?", [id]);
  res.json(rows[0]);
});

app.patch("/api/relevos/:id/complete", async (req, res) => {
  const { id } = req.params;
  const { duracion_real_min } = req.body;
  const duration = Number(duracion_real_min || 25);

  if (!Number.isFinite(duration) || duration < 1) {
    return badRequest(res, "duracion_real_min invalida");
  }

  if (!dbReady) {
    const relevo = mockData.relevos.find((item) => item.id === id);
    if (!relevo)
      return res.status(404).json({ message: "Relevo no encontrado" });
    relevo.estado = "completado";
    relevo.finalizado_en = nowIso();
    relevo.duracion_real_min = Number(
      duracion_real_min || relevo.duracion_solicitada_min,
    );
    return res.json(relevo);
  }

  await pool.query(
    "UPDATE relevos SET estado = 'completado', finalizado_en = ?, duracion_real_min = ? WHERE id = ?",
    [nowMysqlTimestamp(), Number(duracion_real_min || 25), id],
  );
  const [rows] = await pool.query("SELECT * FROM relevos WHERE id = ?", [id]);
  res.json(rows[0]);
});

app.patch("/api/relevos/:id/start", async (req, res) => {
  const { id } = req.params;

  if (!dbReady) {
    const relevo = mockData.relevos.find((item) => item.id === id);
    if (!relevo)
      return res.status(404).json({ message: "Relevo no encontrado" });
    relevo.estado = "en_curso";
    relevo.iniciado_en = nowIso();
    return res.json(relevo);
  }

  await pool.query(
    "UPDATE relevos SET estado = 'en_curso', iniciado_en = ? WHERE id = ?",
    [nowMysqlTimestamp(), id],
  );
  const [rows] = await pool.query("SELECT * FROM relevos WHERE id = ?", [id]);
  res.json(rows[0]);
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ ok: false, message: "Error interno del servidor" });
});

bootstrapDb().then(() => {
  app.listen(PORT, () => {
    console.log(`[mcmoments] backend en http://localhost:${PORT}`);
  });
});
