CREATE DATABASE IF NOT EXISTS mcmoments;
USE mcmoments;

CREATE TABLE IF NOT EXISTS cuidadores (
  id CHAR(36) PRIMARY KEY,
  public_id CHAR(16) NOT NULL,
  token_acceso CHAR(16) NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  apellido_paterno VARCHAR(120) NOT NULL,
  apellido_materno VARCHAR(120) NULL,
  telefono VARCHAR(30) NOT NULL,
  email VARCHAR(190) NULL,
  idioma_preferido ENUM('es', 'en', 'nah', 'mix') NOT NULL DEFAULT 'es',
  habitacion VARCHAR(20) NOT NULL,
  piso INT NOT NULL,
  fecha_ingreso DATE NOT NULL,
  estado ENUM('activo', 'inactivo', 'egresado') NOT NULL DEFAULT 'activo',
  menor_nombre VARCHAR(120) NOT NULL,
  menor_edad INT NOT NULL,
  menor_hospital VARCHAR(160) NOT NULL,
  menor_diagnostico_general VARCHAR(255) NOT NULL,
  emergencia_nombre VARCHAR(120) NOT NULL,
  emergencia_telefono VARCHAR(30) NOT NULL,
  emergencia_parentesco VARCHAR(60) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_cuidadores_nombre ON cuidadores (nombre, apellido_paterno);
CREATE INDEX idx_cuidadores_habitacion ON cuidadores (habitacion, piso);
CREATE UNIQUE INDEX uq_cuidadores_public_id ON cuidadores (public_id);
CREATE UNIQUE INDEX uq_cuidadores_token ON cuidadores (token_acceso);

CREATE TABLE IF NOT EXISTS voluntarios (
  id CHAR(36) PRIMARY KEY,
  public_id CHAR(16) NOT NULL,
  token_acceso CHAR(16) NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  apellido_paterno VARCHAR(120) NOT NULL,
  apellido_materno VARCHAR(120) NULL,
  telefono VARCHAR(30) NOT NULL,
  email VARCHAR(190) NULL,
  direccion VARCHAR(255) NULL,
  usuario VARCHAR(60) NULL,
  password_hash VARCHAR(255) NULL,
  estado ENUM('activo', 'inactivo', 'suspendido') NOT NULL DEFAULT 'activo',
  turno_manana TINYINT(1) NOT NULL DEFAULT 0,
  turno_tarde TINYINT(1) NOT NULL DEFAULT 0,
  turno_noche TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_voluntarios_nombre ON voluntarios (nombre, apellido_paterno);
CREATE INDEX idx_voluntarios_usuario ON voluntarios (usuario);
CREATE UNIQUE INDEX uq_voluntarios_public_id ON voluntarios (public_id);
CREATE UNIQUE INDEX uq_voluntarios_token ON voluntarios (token_acceso);

CREATE TABLE IF NOT EXISTS avisos (
  id CHAR(36) PRIMARY KEY,
  titulo VARCHAR(180) NOT NULL,
  contenido TEXT NOT NULL,
  categoria ENUM('horarios', 'reglas', 'anuncios', 'actividades', 'nuevo_ingreso') NOT NULL DEFAULT 'anuncios',
  prioridad ENUM('normal', 'urgente') NOT NULL DEFAULT 'normal',
  fecha_publicacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_expiracion TIMESTAMP NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_avisos_publicacion ON avisos (activo, fecha_publicacion);
CREATE INDEX idx_avisos_categoria ON avisos (categoria, prioridad);

CREATE TABLE IF NOT EXISTS reglas_casa (
  id CHAR(36) PRIMARY KEY,
  texto VARCHAR(255) NOT NULL,
  orden INT NOT NULL,
  activa TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_reglas_casa_orden ON reglas_casa (activa, orden);

CREATE TABLE IF NOT EXISTS citas (
  id CHAR(36) PRIMARY KEY,
  cuidador_id CHAR(36) NOT NULL,
  titulo VARCHAR(160) NOT NULL,
  hospital VARCHAR(160) NOT NULL,
  fecha DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fin_estimada TIME NOT NULL,
  duracion_estimada_min INT NOT NULL,
  notas VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_citas_cuidador FOREIGN KEY (cuidador_id) REFERENCES cuidadores(id)
);

CREATE INDEX idx_citas_cuidador_fecha ON citas (cuidador_id, fecha, hora_inicio);

CREATE TABLE IF NOT EXISTS relevos (
  id CHAR(36) PRIMARY KEY,
  cuidador_id CHAR(36) NOT NULL,
  voluntario_id CHAR(36) NULL,
  piso INT NOT NULL,
  habitacion VARCHAR(20) NOT NULL,
  estado ENUM('pendiente', 'aceptado', 'en_curso', 'completado', 'cancelado', 'sin_voluntario') NOT NULL DEFAULT 'pendiente',
  solicitado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  aceptado_en TIMESTAMP NULL,
  iniciado_en TIMESTAMP NULL,
  finalizado_en TIMESTAMP NULL,
  duracion_solicitada_min INT NOT NULL DEFAULT 25,
  duracion_real_min INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_relevos_cuidador FOREIGN KEY (cuidador_id) REFERENCES cuidadores(id),
  CONSTRAINT fk_relevos_voluntario FOREIGN KEY (voluntario_id) REFERENCES voluntarios(id)
);

CREATE INDEX idx_relevos_estado_solicitado ON relevos (estado, solicitado_en);
