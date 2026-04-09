const cuidadores = [
  {
    id: "cuid-1",
    public_id: "CU7K9M2N4P6R8TQX",
    token_acceso: "CG5H7J9L2N4P6R8T",
    nombre: "Maria",
    apellido_paterno: "Gutierrez",
    apellido_materno: "Lopez",
    telefono: "5512345678",
    email: "maria@example.com",
    idioma_preferido: "es",
    habitacion: "204",
    piso: 2,
    fecha_ingreso: "2026-04-01",
    estado: "activo",
    menor_nombre: "Lucas",
    menor_edad: 8,
    menor_hospital: "Hospital Infantil",
    menor_diagnostico_general: "tratamiento prolongado",
    emergencia_nombre: "Carlos Gutierrez",
    emergencia_telefono: "5587654321",
    emergencia_parentesco: "Padre"
  }
];

const voluntarios = [
  {
    id: "vol-1",
    public_id: "VO3D5F7H9J2L4N6P",
    token_acceso: "VL8Q6W4E2R9T7Y5U",
    nombre: "Ana",
    apellido_paterno: "Garcia",
    apellido_materno: "Lopez",
    telefono: "+52 5511111111",
    email: "ana@demo.com",
    direccion: "Av. Insurgentes 500, Col. Roma, CDMX",
    usuario: "ana.garcia",
    password_hash: "dm9sMTIzNDU=",
    estado: "activo",
    turno_manana: 1,
    turno_tarde: 1,
    turno_noche: 0
  },
  {
    id: "vol-2",
    public_id: "VO1A3S5D7F9G2H4J",
    token_acceso: "VL2K4M6N8P1Q3R5S",
    nombre: "Carmen",
    apellido_paterno: "Lopez",
    apellido_materno: "Mendez",
    telefono: "+52 5522222222",
    email: "carmen@demo.com",
    direccion: "Av. Universidad 1300, Col. Del Valle, CDMX",
    usuario: "carmen.lopez",
    password_hash: "dm9sMTIzNDU=",
    estado: "activo",
    turno_manana: 0,
    turno_tarde: 1,
    turno_noche: 1
  }
];

const avisos = [
  {
    id: "av-1",
    titulo: "Corte de agua programado",
    contenido: "Miercoles de 8:00 a 14:00 sin suministro.",
    categoria: "horarios",
    prioridad: "urgente",
    activo: 1,
    fecha_publicacion: "2026-04-07T12:00:00Z"
  },
  {
    id: "av-2",
    titulo: "Cuentacuentos",
    contenido: "Viernes 9:00 en Auditorio B.",
    categoria: "actividades",
    prioridad: "normal",
    activo: 1,
    fecha_publicacion: "2026-04-06T09:00:00Z"
  }
];

const reglas = [
  { id: "ru-1", texto: "Horario de silencio: 10 pm – 7 am", orden: 1, activa: 1 },
  { id: "ru-2", texto: "Visitas: lunes a viernes 10 am – 6 pm", orden: 2, activa: 1 },
  { id: "ru-3", texto: "Áreas comunes: mantener orden y limpieza", orden: 3, activa: 1 },
  { id: "ru-4", texto: "No fumar en instalaciones interiores", orden: 4, activa: 1 }
];

const citas = [
  {
    id: "cit-1",
    cuidador_id: "cuid-1",
    titulo: "Cita Hospital Infantil",
    hospital: "Hospital Infantil",
    fecha: "2026-04-08",
    hora_inicio: "09:00",
    hora_fin_estimada: "10:00",
    duracion_estimada_min: 60,
    notas: "Llevar estudios"
  }
];

const relevos = [];

module.exports = { cuidadores, voluntarios, avisos, reglas, citas, relevos };
