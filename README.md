# 🏠 McMoments — Documentación Completa

> **"Porque para sanar a un niño, primero hay que sostener a quien lo cuida."**

---

## 📖 Tabla de Contenidos

1. [¿Qué es McMoments?](#-qué-es-mcmoments)
2. [El Problema que Resuelve](#-el-problema-que-resuelve)
3. [La Solución](#-la-solución)
4. [Arquitectura del Sistema](#-arquitectura-del-sistema)
5. [Stack Tecnológico (Herramientas)](#-stack-tecnológico-herramientas)
6. [Instalación Paso a Paso](#-instalación-paso-a-paso)
7. [Estructura del Proyecto](#-estructura-del-proyecto)
8. [Base de Datos](#-base-de-datos)
9. [API REST — Endpoints del Backend](#-api-rest--endpoints-del-backend)
10. [Roles y Perfiles de Usuario](#-roles-y-perfiles-de-usuario)
11. [Flujo General del Sistema](#-flujo-general-del-sistema)
12. [Descripción de Cada Pantalla](#-descripción-de-cada-pantalla)
13. [Sistema de Internacionalización (i18n)](#-sistema-de-internacionalización-i18n)
14. [Modo Mock vs MySQL](#-modo-mock-vs-mysql)
15. [Scripts Disponibles](#-scripts-disponibles)
16. [Datos de Demostración](#-datos-de-demostración)

---

## 🧠 ¿Qué es McMoments?

McMoments es una **Progressive Web App (PWA)** diseñada para reducir el colapso del cuidador (*burnout*) en las familias alojadas en las **Casas Ronald McDonald de México**.

Cada año, más de **5,000 familias** se alojan en las tres Casas Ronald McDonald del país. El promedio de estancia es de **21 días**, periodo en el que los cuidadores (mamás, papás, abuelos) que acompañan a sus hijos en tratamiento médico pueden caer en lo que se conoce como **colapso del cuidador**: un estado de agotamiento físico y emocional que compromete directamente la capacidad de tomar decisiones, la salud del cuidador y, en consecuencia, el tratamiento del paciente.

McMoments no reemplaza el cuidado humano de Casa Ronald. **Lo amplifica con tecnología.**

---

## 🔥 El Problema que Resuelve

Imaginemos a **María**. Llegó hace 9 días a la Casa Ronald McDonald. Su hijo de 4 años recibe quimioterapia en un hospital que queda a 600 kilómetros de su casa. María no ha podido dormir bien en los últimos 4 días — no porque no pueda, sino porque tiene **miedo de olvidar la cita de las 7**, de perder el transporte de las 6, o de no llegar a tiempo al comedor.

María no está enferma. Pero María está **colapsando**.

Casa Ronald ya resolvió lo físico: techo, comida y transporte. Pero nadie le quitó la **carga mental** que conlleva tener un hijo en el hospital.

**Y si María colapsa… ¿quién cuida a su hijo?**

Un cuidador agotado:
- Toma peores decisiones médicas
- Se enferma con mayor frecuencia
- Compromete directamente el tratamiento del paciente

---

## 💡 La Solución

McMoments es accesible desde **cualquier celular con un simple código QR**. Sin descargas, sin ocupar espacio en el teléfono. Cuenta con **tres roles simples** —cuidador, voluntario y administrador— cada uno con funciones claras y sin fricción.

### Las Tres Funcionalidades Principales

| Funcionalidad | ¿Qué hace? | Ejemplo |
|---|---|---|
| 📅 **Agenda Inteligente** | Organiza citas médicas, bloques de descanso automáticos y recordatorios de transporte/comedor | Agendar la cita de quimio a las 9am y recibir recordatorio de salir a las 8:30 |
| 🫁 **Botón de Oxígeno** | Permite al cuidador solicitar un relevo express. Un voluntario certificado acude a cuidar al menor mientras el cuidador descansa | Un café, una llamada, cerrar los ojos 20 minutos |
| 📢 **Tablero de Avisos** | Centraliza información institucional: horarios, reglas, actividades, anuncios | Encontrar el horario del comedor, la actividad del viernes o las reglas de la casa |

### Funcionalidades Adicionales
- **Multilingüe**: soporte para Español, Inglés y Náhuatl (lengua nativa), facilitando el uso con diversas poblaciones
- **PWA**: funciona como app móvil sin necesidad de instalar desde tiendas de aplicaciones
- **Acceso por QR**: sin cuentas ni contraseñas para los cuidadores, solo escanear un código

---

## 🏗 Arquitectura del Sistema

McMoments utiliza una arquitectura **cliente-servidor** con dos procesos principales que se ejecutan en paralelo:

```
┌─────────────────────────────────────────────────────────┐
│                      NAVEGADOR                           │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │          FRONTEND (React SPA + PWA)                │  │
│  │                                                    │  │
│  │  React 19 + React Router 7 + TailwindCSS 4        │  │
│  │  Vite 8 (dev server en puerto 5173)                │  │
│  │                                                    │  │
│  │  Pantallas:                                        │  │
│  │  / ............... Welcome (escaneo QR)            │  │
│  │  /acceso ......... Resolución de código            │  │
│  │  /login .......... Login admin/voluntario          │  │
│  │  /admin .......... Panel de administración         │  │
│  │  /voluntario ..... Panel de voluntario             │  │
│  │  /dashboard ...... Home del cuidador               │  │
│  │  /dashboard/agenda  Agenda Inteligente             │  │
│  │  /dashboard/avisos  Tablero de Avisos              │  │
│  │  /dashboard/oxigeno Botón de Oxígeno               │  │
│  │  /dashboard/perfil  Perfil del cuidador            │  │
│  └──────────────────────┬─────────────────────────────┘  │
│                         │ fetch /api/*                    │
└─────────────────────────┼────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│              BACKEND (Express 5)                         │
│              Puerto 5174 (configurable)                  │
│                                                          │
│  ┌─────────────────┐    ┌──────────────────────────┐    │
│  │   API REST      │    │  Validación + Lógica     │    │
│  │   /api/*        │───▶│  de negocio              │    │
│  └─────────────────┘    └───────────┬──────────────┘    │
│                                     │                    │
│                         ┌───────────┴──────────────┐    │
│                         ▼                          ▼    │
│              ┌──────────────────┐    ┌──────────────┐   │
│              │  MySQL (prod)    │    │  Mock Data   │   │
│              │  mysql2/promise  │    │  (fallback)  │   │
│              └──────────────────┘    └──────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### Flujo de Datos

1. El **frontend** (React) hace peticiones HTTP al backend vía `fetch()` a través del módulo `src/api.js`
2. El **backend** (Express) recibe las peticiones, valida los datos y responde con JSON
3. Si MySQL está disponible, usa la **base de datos real**; si no, usa **datos mock en memoria** — esto permite desarrollo sin dependencias externas
4. El frontend almacena la sesión en `localStorage` (sin cookies ni tokens JWT por simplicidad del MVP)
5. La comunicación del Botón de Oxígeno usa **polling** (consultas periódicas al API y localStorage) para sincronizar entre la pantalla del cuidador y la del voluntario

---

## 🛠 Stack Tecnológico (Herramientas)

### Frontend

| Herramienta | Versión | Propósito |
|---|---|---|
| **React** | 19.x | Biblioteca de UI para construir interfaces declarativas con componentes |
| **React Router** | 7.x | Enrutamiento SPA — navegación entre pantallas sin recargar la página |
| **Vite** | 8.x | Bundler ultrarrápido para desarrollo y producción (HMR instantáneo) |
| **TailwindCSS** | 4.x | Framework de CSS utility-first para estilos rápidos y consistentes |
| **PostCSS** | 8.x | Procesador de CSS que integra Tailwind y autoprefixer |
| **qrcode.react** | 4.x | Generación de códigos QR como componentes SVG en React |
| **jsQR** | 1.x | Decodificación de códigos QR desde imágenes/frames de cámara |
| **lucide-react** | 1.x | Set de iconos SVG como componentes React |

### Backend

| Herramienta | Versión | Propósito |
|---|---|---|
| **Express** | 5.x | Framework HTTP para Node.js — manejo de rutas, middleware y API REST |
| **mysql2** | 3.x | Driver MySQL con soporte nativo de Promises para consultas a la BD |
| **dotenv** | 17.x | Carga variables de entorno desde archivo `.env` |
| **cors** | 2.x | Middleware para habilitar Cross-Origin Resource Sharing |
| **crypto** (built-in) | — | Generación segura de UUIDs y códigos de acceso aleatorios |

### Desarrollo

| Herramienta | Propósito |
|---|---|
| **concurrently** | Ejecuta frontend y backend en paralelo con un solo comando |
| **node --watch** | Reinicio automático del backend al detectar cambios en el código |
| **Vite HMR** | Recarga en caliente del frontend sin perder estado |

### Base de Datos

| Herramienta | Propósito |
|---|---|
| **MySQL** | Base de datos relacional (producción). 6 tablas definidas en `sql/schema.sql` |
| **Mock Data** | Datos en memoria (`backend/mockData.js`) como fallback si MySQL no está disponible |

---

## 🚀 Instalación Paso a Paso

### Prerrequisitos

Antes de comenzar, asegúrate de tener instalado:

- **Node.js** versión 18 o superior → [Descargar Node.js](https://nodejs.org/)
- **npm** (se incluye con Node.js)
- **MySQL** 8.x (opcional — el sistema funciona sin base de datos usando datos mock)

### Paso 1: Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd mcmoments
```

### Paso 2: Instalar dependencias

```bash
npm install
```

Esto descargará e instalará todas las dependencias listadas en `package.json`, tanto de producción (React, Express, etc.) como de desarrollo (Vite, TailwindCSS, etc.).

### Paso 3: Configurar variables de entorno (opcional)

Crea un archivo `.env` en la raíz del proyecto:

```env
# Puerto del backend (por defecto: 5174)
BACKEND_PORT=5174

# Puerto del frontend Vite (por defecto: 5173)
PORT=5173

# Orígenes permitidos para CORS (separados por coma)
ALLOW_ORIGIN=http://localhost:5173

# URL del API para el frontend
VITE_API_URL=http://localhost:5174/api

# Conexión a MySQL (omitir si solo se usarán datos mock)
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_contraseña
DB_NAME=mcmoments
```

> **Nota:** Si no configuras las variables de MySQL, el backend iniciará automáticamente en **modo mock** usando datos en memoria. Esto es perfectamente funcional para desarrollo y demos.

### Paso 4: Configurar la base de datos (opcional)

Si deseas usar MySQL en lugar de los datos mock:

```bash
# 1. Conecta a MySQL
mysql -u root -p

# 2. Ejecuta el esquema (crea la BD y las tablas)
source sql/schema.sql

# 3. Inserta datos de ejemplo
source sql/seed.sql

# 4. Sal de MySQL
exit
```

Si necesitas limpiar y reiniciar:

```bash
mysql -u root -p < sql/clean.sql
mysql -u root -p < sql/schema.sql
mysql -u root -p < sql/seed.sql
```

### Paso 5: Ejecutar el proyecto

```bash
# Inicia frontend + backend en paralelo (recomendado)
npm run dev:full
```

Esto levantará:
- **Frontend** (Vite) en → `http://localhost:5173`
- **Backend** (Express) en → `http://localhost:5174`

Abre tu navegador en `http://localhost:5173` y verás la pantalla de bienvenida.

### Otros comandos

```bash
# Solo frontend
npm run dev

# Solo backend (con reinicio automático)
npm run dev:backend

# Build de producción del frontend
npm run build

# Vista previa del build de producción
npm run preview
```

---

## 📁 Estructura del Proyecto

```
mcmoments/
├── index.html              # HTML principal (punto de entrada de Vite)
├── package.json            # Dependencias y scripts npm
├── vite.config.js          # Configuración de Vite (puerto, plugins)
├── postcss.config.js       # Configuración de PostCSS (TailwindCSS)
├── pitch.txt               # Pitch de presentación del proyecto
│
├── backend/                # === SERVIDOR (Express) ===
│   ├── server.js           # Punto de entrada del API. Define todas las rutas,
│   │                       #   validaciones, lógica de negocio y fallback mock
│   ├── db.js               # Pool de conexiones MySQL (mysql2/promise)
│   └── mockData.js         # Datos ficticios en memoria (cuidadores, voluntarios,
│                           #   avisos, reglas, citas, relevos)
│
├── sql/                    # === BASE DE DATOS ===
│   ├── schema.sql          # Definición de la BD: 6 tablas con índices y FKs
│   ├── seed.sql            # Datos de ejemplo para poblar la BD
│   └── clean.sql           # Script para limpiar/reiniciar la BD
│
├── src/                    # === FRONTEND (React) ===
│   ├── main.jsx            # Punto de montaje de React (BrowserRouter + I18nProvider)
│   ├── App.jsx             # Definición de todas las rutas (React Router)
│   ├── api.js              # Módulo centralizado para llamadas HTTP al backend
│   ├── index.css           # Estilos globales (TailwindCSS + CSS custom)
│   │
│   ├── components/         # Componentes reutilizables
│   │   ├── CuidadorNav.jsx # Barra de navegación inferior del cuidador
│   │   └── icons.jsx       # Componentes SVG de iconos
│   │
│   ├── lib/                # Utilidades y lógica compartida
│   │   ├── session.js      # Manejo de sesión (localStorage)
│   │   ├── i18n.jsx        # Sistema de internacionalización (I18nProvider + useI18n)
│   │   ├── constants.js    # Constantes (usuarios demo, configuraciones)
│   │   └── utils.js        # Funciones utilitarias (formateo de fechas, iniciales)
│   │
│   ├── locales/            # Archivos de traducción
│   │   ├── es.json         # Español (idioma base)
│   │   ├── en.json         # Inglés
│   │   └── nahuatl.json    # Náhuatl (lengua nativa)
│   │
│   └── pages/              # Páginas/vistas de la aplicación
│       ├── WelcomePage.jsx      # Pantalla de bienvenida + escáner QR
│       ├── AccessPage.jsx       # Resolución del código de acceso
│       ├── LoginPage.jsx        # Login para administrador y voluntario
│       ├── AdminPage.jsx        # Panel completo de administración
│       ├── VoluntarioPage.jsx   # Panel del voluntario (relevos)
│       └── dashboard/           # Pantallas del cuidador
│           ├── DashboardHome.jsx  # Inicio del cuidador
│           ├── AgendaPage.jsx     # Agenda Inteligente
│           ├── AvisosPage.jsx     # Tablero de Avisos
│           ├── OxigenoPage.jsx    # Botón de Oxígeno
│           └── PerfilPage.jsx     # Perfil personal
│
├── public/                 # Archivos estáticos servidos por Vite
│   ├── manifest.json       # Manifiesto PWA
│   ├── sw.js               # Service Worker para funcionamiento offline
│   └── images/             # Logos e imágenes
│
└── base/                   # Prototipos HTML estáticos (referencia de diseño)
    ├── acceso/             # Prototipo de pantalla de acceso
    ├── admin/              # Prototipo del panel admin
    ├── login/              # Prototipo del login
    ├── user_dashboard/     # Prototipos del dashboard del cuidador
    ├── voluntario/         # Prototipo del panel voluntario
    └── welcome/            # Prototipo de bienvenida
```

---

## 🗄 Base de Datos

El esquema MySQL está definido en `sql/schema.sql` y contiene **6 tablas**:

### Diagrama de Tablas

```
┌─────────────────┐       ┌──────────────────┐
│   cuidadores    │       │   voluntarios    │
│─────────────────│       │──────────────────│
│ id (PK)         │       │ id (PK)          │
│ public_id (UQ)  │       │ public_id (UQ)   │
│ token_acceso(UQ)│       │ token_acceso(UQ) │
│ nombre          │       │ nombre           │
│ apellidos       │       │ apellidos        │
│ telefono        │       │ telefono, email   │
│ idioma_preferido│       │ direccion, usuario│
│ habitacion, piso│       │ password_hash    │
│ fecha_ingreso   │       │ turno_*          │
│ estado          │       │ estado           │
│ menor_*         │       └────────┬─────────┘
│ emergencia_*    │                │
└───────┬─────────┘                │
        │                          │
        │ FK                       │ FK
        ▼                          ▼
┌────────────────────────────────────────┐
│              relevos                    │
│────────────────────────────────────────│
│ id (PK)                                │
│ cuidador_id (FK → cuidadores)          │
│ voluntario_id (FK → voluntarios, NULL) │
│ piso, habitacion                       │
│ estado (pendiente → aceptado →         │
│         en_curso → completado)         │
│ solicitado_en, aceptado_en,            │
│ iniciado_en, finalizado_en             │
│ duracion_solicitada/real_min           │
└────────────────────────────────────────┘

┌───────────────────┐    ┌───────────────────┐    ┌──────────────┐
│      citas        │    │     avisos        │    │ reglas_casa  │
│───────────────────│    │───────────────────│    │──────────────│
│ id (PK)           │    │ id (PK)           │    │ id (PK)      │
│ cuidador_id (FK)  │    │ titulo, contenido │    │ texto        │
│ titulo, hospital  │    │ categoria         │    │ orden        │
│ fecha, hora_*     │    │ prioridad         │    │ activa       │
│ duracion_min      │    │ fecha_publicacion │    └──────────────┘
│ notas             │    │ fecha_expiracion  │
└───────────────────┘    │ activo            │
                         └───────────────────┘
```

### Descripción de Tablas

| Tabla | Propósito |
|---|---|
| **cuidadores** | Familias/cuidadores alojados en la Casa Ronald. Contiene datos personales, habitación, info del menor y contacto de emergencia |
| **voluntarios** | Voluntarios certificados que atienden relevos. Contiene datos personales, credenciales de login y disponibilidad por turnos |
| **relevos** | Registro de solicitudes del Botón de Oxígeno. Flujo de estados: `pendiente` → `aceptado` → `en_curso` → `completado` |
| **citas** | Citas médicas agendadas por cada cuidador, vinculadas a su agenda inteligente |
| **avisos** | Comunicaciones institucionales publicadas por el administrador (horarios, reglas, anuncios, actividades) |
| **reglas_casa** | Reglas de convivencia de la Casa Ronald, ordenadas y editables |

### Sistema de Acceso (Identidad)

Cada cuidador y voluntario tiene dos códigos únicos de 16 caracteres:

- **`public_id`**: Identificador público visible (prefijo `CU` para cuidadores, `VO` para voluntarios)
- **`token_acceso`**: Token privado embebido en el código QR (prefijo `CG` para cuidadores, `VL` para voluntarios)

Estos se generan con caracteres alfanuméricos seguros (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) usando `crypto.randomBytes` para garantizar unicidad.

---

## 🌐 API REST — Endpoints del Backend

El backend expone los siguientes endpoints bajo `/api`:

### Salud

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servidor y modo (mysql/mock) |

### Autenticación

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/admin/login` | Login del administrador (PIN) |
| POST | `/api/acceso/resolve` | Resuelve un código QR/token y devuelve el rol y perfil |

### Cuidadores

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/cuidadores` | Lista todos los cuidadores |
| GET | `/api/cuidadores/:id` | Obtiene un cuidador por ID |
| POST | `/api/cuidadores` | Registra un nuevo cuidador (genera QR) |
| PUT | `/api/cuidadores/:id` | Actualiza datos de un cuidador |
| DELETE | `/api/cuidadores/:id` | Elimina un cuidador |

### Voluntarios

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/voluntarios` | Lista todos los voluntarios |
| POST | `/api/voluntarios` | Registra un nuevo voluntario |
| PUT | `/api/voluntarios/:id` | Actualiza datos de un voluntario |
| DELETE | `/api/voluntarios/:id` | Elimina un voluntario |

### Avisos

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/avisos` | Lista avisos activos |
| POST | `/api/avisos` | Crea un nuevo aviso |
| PUT | `/api/avisos/:id` | Edita un aviso existente |
| DELETE | `/api/avisos/:id` | Elimina un aviso |

### Reglas

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/reglas` | Lista reglas de la casa activas |
| POST | `/api/reglas` | Crea una nueva regla |
| PUT | `/api/reglas/:id` | Edita una regla |
| DELETE | `/api/reglas/:id` | Elimina una regla |

### Citas

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/citas?cuidadorId=X` | Lista citas de un cuidador |
| POST | `/api/citas` | Crea una nueva cita |

### Relevos (Botón de Oxígeno)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/relevos` | Lista todos los relevos |
| GET | `/api/relevos/:id` | Obtiene un relevo específico |
| POST | `/api/relevos` | Crea una solicitud de relevo (cuidador pide ayuda) |
| PATCH | `/api/relevos/:id/accept` | Voluntario acepta el relevo |
| PATCH | `/api/relevos/:id/start` | Voluntario llega — inicia el timer |
| PATCH | `/api/relevos/:id/complete` | Completa el relevo |
| PATCH | `/api/relevos/:id/cancel` | Cancela un relevo |

---

## 👥 Roles y Perfiles de Usuario

### 🛡️ Administrador

El personal operativo de Casa Ronald que gestiona toda la plataforma.

**Acceso:** Login con usuario y contraseña desde `/login`

**Puede:**
- Registrar y editar familias (cuidadores)
- Registrar y editar voluntarios
- Generar y mostrar códigos QR de acceso
- Publicar, editar y eliminar avisos institucionales
- Gestionar reglas de la casa
- Ver listados completos con búsqueda y filtros

### 👩‍👦 Cuidador (Familia)

La mamá, papá o tutor que acompaña al menor en tratamiento.

**Acceso:** Escaneando un código QR o ingresando su token manualmente desde `/`

**Puede:**
- Ver su agenda del día con citas, descansos y alertas
- Agregar citas médicas a la agenda inteligente
- Activar el Botón de Oxígeno para pedir un relevo express
- Ver el tablero de avisos institucionales (solo lectura)
- Ver y gestionar su perfil personal
- Cambiar el idioma de la interfaz (ES, EN, Náhuatl)

### 🤝 Voluntario Certificado

Persona aprobada por Casa Ronald que ofrece apoyo con relevos.

**Acceso:** Login con usuario y contraseña desde `/login`, o por código QR

**Puede:**
- Recibir solicitudes de relevo en tiempo real (polling)
- Aceptar o rechazar solicitudes
- Ver información de ubicación (piso, habitación) del relevo
- Controlar el timer del relevo activo
- Marcar llegada e inicio del relevo

---

## 🔄 Flujo General del Sistema

### Flujo 1: Ingreso de una Familia

```
Familia llega a Casa Ronald
         │
         ▼
Administrador registra al cuidador
en el panel de admin (/admin)
         │
         ▼
Sistema genera automáticamente:
  • public_id (ej: CU7K9M2N4P6R8TQX)
  • token_acceso (ej: CG5H7J9L2N4P6R8T)
  • Código QR con el token embebido
         │
         ▼
Cuidador escanea el QR desde su celular
         │
         ▼
Sistema valida el código → POST /api/acceso/resolve
         │
         ▼
Cuidador accede a su dashboard personalizado
(agenda, avisos, oxígeno, perfil)
         │
         ▼
Selecciona su idioma preferido (ES / EN / Náhuatl)
```

### Flujo 2: Botón de Oxígeno (Relevo Express)

```
CUIDADOR presiona "Necesito un respiro"
         │
         ▼
Sistema crea solicitud de relevo
  → POST /api/relevos (estado: "pendiente")
  → Guarda en localStorage para sync local
         │
         ▼
VOLUNTARIO recibe la notificación (polling cada 1.5-3s)
  Ve: habitación, piso, tiempo estimado
         │
         ├── [ACEPTAR] → PATCH /api/relevos/:id/accept
         │                  │
         │                  ▼
         │            Voluntario se dirige a la habitación
         │            (pantalla "en camino" con cronómetro)
         │                  │
         │                  ▼
         │            Voluntario llega → PATCH /api/relevos/:id/start
         │                  │
         │                  ▼
         │            TIMER de 25 minutos inicia
         │            (ambos ven el temporizador en tiempo real)
         │                  │
         │                  ▼
         │            Timer termina → PATCH /api/relevos/:id/complete
         │            Relevo registrado ✓
         │
         └── [NO PUEDO] → Vuelve a esperar solicitudes
```

### Flujo 3: Agenda Inteligente

```
Cuidador abre la Agenda (/dashboard/agenda)
         │
         ▼
Ve sus citas del día en formato timeline
  (cargadas desde el API: GET /api/citas)
         │
         ▼
Puede agregar nuevas citas:
  → Título, fecha, hora, notas
  → POST /api/citas
         │
         ▼
Sistema muestra la agenda con:
  🏥 Citas médicas
  🛋️ Descansos protegidos
  🚐 Traslados
         │
         ▼
Cuidador navega entre semanas (swipe)
y busca por fecha específica
```

### Flujo 4: Tablero de Avisos

```
Administrador crea aviso desde /admin:
  → Tipo (urgente/general/actividad)
  → Texto del aviso
  → POST /api/avisos
         │
         ▼
Cuidador abre Avisos (/dashboard/avisos)
         │
         ▼
Ve avisos filtrados por categoría:
  🔴 Urgente | ⚫ General | 🟡 Actividad
         │
         ▼
Puede marcar como "leído"
```

---

## 📱 Descripción de Cada Pantalla

### 1. Pantalla de Bienvenida (`/`) — `WelcomePage.jsx`

La primera pantalla que ve cualquier usuario al abrir la app.

**Funcionalidad principal:**
- Muestra el logo y branding de McMoments
- Botón principal: **"Capturar código QR"** que abre la cámara del dispositivo
- Escáner QR integrado usando la API `BarcodeDetector` (nativa) con fallback a la librería `jsQR`
- Selector de idioma (ES / EN / Náhuatl)
- Enlace para ingresar código manualmente (sin cámara)
- Enlace para acceso administrativo / voluntario

**Flujo técnico del escaneo:**
1. Solicita permiso de cámara (`getUserMedia`)
2. Captura frames del video cada 260ms
3. Intenta detectar QR con `BarcodeDetector` nativo (si el navegador lo soporta)
4. Si no hay soporte nativo, usa `jsQR` sobre los datos de imagen del canvas
5. Al detectar un QR, extrae el código del parámetro `d=` de la URL
6. Redirige a `/acceso?d=CODIGO`

**Detección de sesión:** Si el usuario ya tiene sesión activa, redirige automáticamente al dashboard correspondiente.

---

### 2. Pantalla de Acceso (`/acceso`) — `AccessPage.jsx`

Valida el código QR escaneado y autentica al usuario.

**Funcionalidad:**
- Recibe el código por parámetro URL (`?d=CODIGO`) o por entrada manual
- Envía el código al backend: `POST /api/acceso/resolve`
- El backend identifica si es cuidador o voluntario y devuelve el perfil
- Muestra animación de bienvenida con nombre, habitación y piso
- Guarda la sesión en `localStorage`
- Redirige automáticamente al dashboard del rol correspondiente (tras 1.7 segundos)

**Manejo de errores:** Si el código es inválido o pertenece a un usuario inactivo, muestra mensaje de error con opción de reintentar manualmente.

---

### 3. Pantalla de Login (`/login`) — `LoginPage.jsx`

Acceso para **administradores** y **voluntarios** mediante usuario y contraseña.

**Funcionalidad:**
- Tabs para seleccionar rol: "Administrador" / "Voluntario"
- Campos de usuario y contraseña
- Validación contra usuarios predefinidos en `constants.js`
- Pista de credenciales demo visible en pantalla:
  - Admin: `admin` / `admin123`
  - Voluntario: `ana.garcia` / `vol123`
- Al autenticar, guarda sesión y redirige al panel correspondiente

**Nota:** Los cuidadores NO usan esta pantalla; su acceso es exclusivamente por QR.

---

### 4. Panel de Administración (`/admin`) — `AdminPage.jsx`

El panel más completo del sistema, con CRUD para todas las entidades.

**Pestañas:**

#### 4a. Familias
- Lista de cuidadores registrados con búsqueda en tiempo real
- Tarjetas con nombre, habitación, piso, teléfono y datos del menor
- Botón para **registrar nueva familia** (formulario de 3 pasos):
  1. **Paso 1 — Datos del cuidador:** nombre, apellidos, teléfono, email, idioma
  2. **Paso 2 — Estancia y paciente:** habitación, piso, fecha de ingreso, datos del menor
  3. **Paso 3 — Emergencia:** contacto de emergencia (nombre, teléfono, parentesco)
- Al guardar, se genera automáticamente el código QR
- Botón para **ver/copiar QR** de cada cuidador
- Botón para **editar** y **eliminar** (con confirmación)

#### 4b. Voluntarios
- Lista de voluntarios con búsqueda
- Formulario de registro en 2 pasos:
  1. **Paso 1 — Datos personales:** nombre, teléfono, email, dirección
  2. **Paso 2 — Acceso:** usuario, contraseña, estado
- Generación de QR de acceso para cada voluntario

#### 4c. Avisos
- Lista de avisos publicados con código de color por tipo
- Formulario para crear/editar avisos (tipo + texto)
- Eliminación con confirmación

#### 4d. Reglas
- Lista ordenada de reglas de convivencia
- Agregar, editar y eliminar reglas
- Las reglas se muestran en el dashboard del cuidador

---

### 5. Panel del Voluntario (`/voluntario`) — `VoluntarioPage.jsx`

Pantalla dedicada a los voluntarios para atender solicitudes de relevo.

**Estados de la pantalla:**

| Estado | Lo que ve el voluntario |
|---|---|
| **idle** (Disponible) | Mensaje "Sin solicitudes activas" + indicador pulsante de "Escuchando solicitudes…" |
| **request** (Solicitud recibida) | Banner de alerta + tarjeta con info de la habitación/piso + botones "Aceptar · Voy en camino" / "No puedo atender ahora" |
| **enroute** (En camino) | Animación de desplazamiento + info de destino + cronómetro de tiempo en camino + botón "Ya llegué" |
| **active** (Relevo en curso) | Timer circular de 25 minutos con cuenta regresiva visual (SVG con `stroke-dashoffset`) |
| **done** (Completado) | Mensaje de agradecimiento + botón para volver a disponible |

**Sincronización:** Usa polling cada 1.5-3 segundos tanto a `localStorage` (sync local) como al API REST (sync backend) para detectar solicitudes y cambios de estado.

---

### 6. Dashboard del Cuidador (`/dashboard`) — `DashboardHome.jsx`

La pantalla principal del cuidador después de autenticarse.

**Secciones:**
- **Saludo personalizado** con el nombre del cuidador
- **Selector de idioma** (botones ES / EN / NAH)
- **Tarjeta de ubicación** — nombre y dirección de la Casa Ronald
- **Mi día** — resumen de las citas del día actual (cargadas del API)
- **Recomendación de descanso** — mensaje sugerido basado en los huecos de la agenda
- **Reglas de la casa** — las 4 reglas principales con iconos
- **Avisos** — vista previa de los 3 avisos más recientes (tap para ir al tablero completo)
- **Banner de emergencia** — teléfono 911 siempre visible

**Navegación inferior:** Barra fija con 5 botones: Inicio, Agenda, Oxígeno (central/destacado), Avisos, Perfil.

---

### 7. Agenda Inteligente (`/dashboard/agenda`) — `AgendaPage.jsx`

Calendario personal del cuidador con vista de timeline.

**Funcionalidad:**
- **Tira de días** — muestra la semana actual con día seleccionado resaltado
- **Swipe horizontal** — deslizar para navegar entre semanas (touch events nativos)
- **Buscador por fecha** — input de tipo `date` para saltar a cualquier día
- **Timeline vertical** — eventos del día en formato línea de tiempo con:
  - 🏥 Iconos de hospital (citas médicas)
  - 🛋️ Iconos de descanso (bloques protegidos)
  - 🚐 Iconos de transporte (traslados)
- **Agregar cita** — modal con campos de fecha, hora, título y notas
- **Persistencia dual** — las citas se guardan en el API y en `localStorage` como respaldo
- **Eventos por defecto** — si no hay citas, muestra eventos demo para que la pantalla no esté vacía

---

### 8. Tablero de Avisos (`/dashboard/avisos`) — `AvisosPage.jsx`

Muro de comunicaciones institucionales para el cuidador.

**Funcionalidad:**
- **Filtros** — botones para filtrar por: Todos, Urgente, General, Actividad
- **Tarjetas de aviso** — cada una con:
  - Badge de color (🔴 Urgente, ⚫ General, 🟡 Actividad)
  - Indicador de no leído (punto azul)
  - Título, cuerpo del aviso y fecha
  - Botón "Marcar como leído"
- **Carga híbrida** — carga avisos del API y los fusiona con avisos locales predefinidos
- **Estado vacío** — icono de campana y mensaje cuando no hay avisos en una categoría

---

### 9. Botón de Oxígeno (`/dashboard/oxigeno`) — `OxigenoPage.jsx`

La funcionalidad estrella de McMoments — el sistema de relevo express.

**Estados de la pantalla:**

| Estado | Lo que ve el cuidador |
|---|---|
| **idle** | Botón central grande pulsante "Necesito un respiro" con anillo decorativo |
| **searching** | Animación de búsqueda + mensaje "Buscando voluntario disponible…" + botón cancelar |
| **enroute** | Info del voluntario asignado + animación "En camino…" |
| **matched** (timer activo) | Timer circular SVG de 25 minutos + nombre del voluntario + botón para terminar antes |
| **completed** | Mensaje de agradecimiento "Gracias por cuidarte" + botón "Volver al inicio" |

**Timer circular:** Anillo SVG animado con `stroke-dasharray` y `stroke-dashoffset` calculado a partir de los segundos restantes. Radio de 54px, circunferencia precalculada en `constants.js`.

**Historial:** Se mantiene un registro de los últimos 10 relevos en `localStorage` con fecha, voluntario y duración.

---

### 10. Perfil del Cuidador (`/dashboard/perfil`) — `PerfilPage.jsx`

Información personal del cuidador y configuración.

**Secciones:**
- **Avatar + nombre** — iniciales generadas automáticamente, badge de "Residente"
- **Paciente a cargo** — nombre del menor, edad, hospital y diagnóstico general
- **Mis datos** — nombre completo, habitación/piso, fecha de ingreso
- **Contacto de emergencia** — nombre, teléfono (con botón de llamada directa `tel:`), parentesco
- **Preferencias** — toggles de notificaciones
- **Botón de cerrar sesión** — limpia `localStorage` y regresa a la pantalla de bienvenida

---

## 🌍 Sistema de Internacionalización (i18n)

McMoments incluye soporte para **3 idiomas**:

| Código | Idioma | Archivo |
|---|---|---|
| `es` | Español (predeterminado) | `src/locales/es.json` |
| `en` | English | `src/locales/en.json` |
| `nah` | Náhuatl | `src/locales/nahuatl.json` |

### Cómo Funciona

1. **`I18nProvider`** (`src/lib/i18n.jsx`) envuelve toda la app y provee contexto de traducción
2. El idioma seleccionado se persiste en `localStorage` bajo la clave `mcmoments_lang`
3. Cada componente usa el hook `useI18n()` para acceder a:
   - `t("clave.subclave")` — traduce una clave con fallback a español
   - `t("clave", { param: valor })` — interpolación con `{{param}}`
   - `lang` — idioma actual
   - `setLang(codigo)` — cambiar idioma
   - `languages` — lista de idiomas disponibles
4. Los diccionarios soportan **anidamiento** (`"dashboard.hello"`) y **interpolación** (`"Hola, {{name}}"`)
5. Si una clave no existe en el idioma seleccionado, **cae automáticamente al español**

### Agregar un Nuevo Idioma

1. Crear un archivo `src/locales/CODIGO.json` con la estructura del `es.json`
2. Importarlo en `src/lib/i18n.jsx`
3. Agregarlo al objeto `dictionaries` y al array `languages`

---

## 🔀 Modo Mock vs MySQL

El backend tiene una capacidad única de **funcionar sin base de datos**:

```
Al iniciar el servidor (bootstrapDb):
  │
  ├─ ¿MySQL disponible? ──SÍ──▶ dbReady = true
  │                              Usa pool de conexiones MySQL
  │                              Ejecuta migraciones automáticas
  │
  └─ ¿MySQL no disponible? ──▶  dbReady = false
                                 Usa mockData.js (datos en memoria)
                                 Console: "[mcmoments] MySQL no disponible, usando mocks"
```

En cada endpoint, el servidor verifica `dbReady`:
- **`true`**: ejecuta queries SQL con `pool.query()`
- **`false`**: opera sobre los arrays de `mockData.js`

Los datos mock se pierden al reiniciar el servidor, pero esto es ideal para desarrollo y demos rápidas.

---

## 📜 Scripts Disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia solo el frontend (Vite) en puerto 5173 |
| `npm run dev:backend` | Inicia solo el backend (Express) con `node --watch` en puerto 5174 |
| `npm run dev:full` | Inicia **ambos** en paralelo con `concurrently` (recomendado) |
| `npm run build` | Genera el build de producción del frontend en `dist/` |
| `npm run preview` | Sirve el build de producción localmente para verificación |

---

## 🎭 Datos de Demostración

### Credenciales de Admin

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin123` | Administrador |

### Credenciales de Voluntarios

| Usuario | Contraseña | Nombre |
|---|---|---|
| `ana.garcia` | `vol123` | Ana García |
| `carmen.lopez` | `vol123` | Carmen López |

### Código QR de Cuidador (demo)

| Campo | Valor |
|---|---|
| Public ID | `CU7K9M2N4P6R8TQX` |
| Token de acceso | `CG5H7J9L2N4P6R8T` |
| Cuidadora | María Gutiérrez López |
| Habitación | 204, Piso 2 |
| Menor | Lucas, 8 años |

Para ingresar como cuidador demo, puedes escribir el token `CG5H7J9L2N4P6R8T` en la pantalla de acceso manual.

---

## 🧩 Escalabilidad

El plan es simple y escalable:

1. **MVP** en una sola Casa Ronald → validar el concepto
2. **Expansión** a las demás Casas Ronald McDonald de México
3. **Sin dependencia de tiendas de apps** → al ser PWA, basta con compartir una URL o un QR
4. **Idiomas se integran naturalmente** → agregar un archivo JSON y una línea de configuración
5. **Sin datos médicos** → el sistema NO almacena información clínica, solo operativa

---

> **McMoments: Hoy, María llega, escanea un QR y su día deja de ser un caos. Su agenda se organiza, recibe recordatorios, tiene descansos programados. Y cuando siente que no puede más, presiona un botón… y alguien llega para sostenerla.**
>
> *María sigue siendo la mamá de su hijo. Pero ahora, ya no está sola.*
