USE mcmoments;

INSERT INTO cuidadores (
  id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno, telefono, email, idioma_preferido,
  habitacion, piso, fecha_ingreso, estado, menor_nombre, menor_edad, menor_hospital,
  menor_diagnostico_general, emergencia_nombre, emergencia_telefono, emergencia_parentesco
) VALUES
(
  'cuid-0001-0000-0000-000000000001',
  'CU7K9M2N4P6R8TQX',
  'CG5H7J9L2N4P6R8T',
  'Maria',
  'Gutierrez',
  'Lopez',
  '5512345678',
  'maria@example.com',
  'es',
  '204',
  2,
  '2026-04-01',
  'activo',
  'Lucas',
  8,
  'Hospital Infantil',
  'tratamiento prolongado',
  'Carlos Gutierrez',
  '5587654321',
  'Padre'
);

INSERT INTO voluntarios (
  id, public_id, token_acceso, nombre, apellido_paterno, apellido_materno, telefono, email, direccion, usuario, password_hash,
  estado, turno_manana, turno_tarde, turno_noche
) VALUES
('vol-0001-0000-0000-000000000001', 'VO3D5F7H9J2L4N6P', 'VL8Q6W4E2R9T7Y5U', 'Ana', 'Garcia', 'Lopez', '+52 5511111111', 'ana@demo.com', 'Av. Insurgentes 500, Col. Roma, CDMX', 'ana.garcia', 'dm9sMTIzNDU=', 'activo', 1, 1, 0),
('vol-0002-0000-0000-000000000002', 'VO1A3S5D7F9G2H4J', 'VL2K4M6N8P1Q3R5S', 'Carmen', 'Lopez', 'Mendez', '+52 5522222222', 'carmen@demo.com', 'Av. Universidad 1300, Col. Del Valle, CDMX', 'carmen.lopez', 'dm9sMTIzNDU=', 'activo', 0, 1, 1);

INSERT INTO avisos (
  id, titulo, contenido, categoria, prioridad, fecha_publicacion, activo
) VALUES
(
  'avi-0001-0000-0000-000000000001',
  'Corte de agua programado',
  'Miercoles de 8:00 a 14:00 hrs sin suministro de agua.',
  'horarios',
  'urgente',
  '2026-04-07 12:00:00',
  1
),
(
  'avi-0002-0000-0000-000000000002',
  'Cuentacuentos en Auditorio B',
  'Viernes a las 9:00 hrs. Actividad para residentes.',
  'actividades',
  'normal',
  '2026-04-06 09:00:00',
  1
);

INSERT INTO reglas_casa (
  id, texto, orden, activa
) VALUES
('ru-0001-0000-0000-000000000001', 'Horario de silencio: 10 pm – 7 am', 1, 1),
('ru-0002-0000-0000-000000000002', 'Visitas: lunes a viernes 10 am – 6 pm', 2, 1),
('ru-0003-0000-0000-000000000003', 'Áreas comunes: mantener orden y limpieza', 3, 1),
('ru-0004-0000-0000-000000000004', 'No fumar en instalaciones interiores', 4, 1);

INSERT INTO citas (
  id, cuidador_id, titulo, hospital, fecha, hora_inicio, hora_fin_estimada, duracion_estimada_min, notas
) VALUES
(
  'cit-0001-0000-0000-000000000001',
  'cuid-0001-0000-0000-000000000001',
  'Cita Hospital Infantil',
  'Hospital Infantil',
  '2026-04-08',
  '09:00:00',
  '10:00:00',
  60,
  'Llevar estudios recientes'
);

INSERT INTO relevos (
  id, cuidador_id, voluntario_id, piso, habitacion, estado, solicitado_en, aceptado_en, finalizado_en,
  duracion_solicitada_min, duracion_real_min
) VALUES
(
  'rel-0001-0000-0000-000000000001',
  'cuid-0001-0000-0000-000000000001',
  'vol-0001-0000-0000-000000000001',
  2,
  '204',
  'completado',
  '2026-04-08 10:00:00',
  '2026-04-08 10:02:00',
  '2026-04-08 10:27:00',
  25,
  25
);
