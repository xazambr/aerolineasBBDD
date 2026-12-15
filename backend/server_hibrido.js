require('dotenv').config();
const express = require('express');
const oracledb = require('oracledb');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// =========================================================================
// 1. CONFIGURACIÓN DE CONEXIONES (ORACLE CLOUD WALLET + MONGODB ATLAS)
// =========================================================================
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// En modo Thin (oracledb >= 6.0), basta con apuntar al directorio que contiene ewallet.pem
const walletDir = process.env.ORACLE_WALLET_DIR || path.join(__dirname, 'wallet');

const oracleConfig = {
  user: process.env.ORACLE_USER,
  password: process.env.ORACLE_PASSWORD,
  connectString: process.env.ORACLE_CONNECT_STRING, // Descriptor completo de tnsnames.ora
  walletLocation: walletDir,
  walletPassword: process.env.ORACLE_WALLET_PASSWORD
};

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('[MongoDB Atlas] Conectado correctamente'))
  .catch(err => console.error('[MongoDB Atlas] Error de conexión:', err.message));

// =========================================================================
// 2. MODELOS MONGODB (Trazabilidad, Auditoría y Equipajes)
// =========================================================================
const AuditoriaMongo = mongoose.model('Auditoria', new mongoose.Schema({
  id_auditoria: Number,
  id_vuelo: Number,
  codigo_vuelo: String,
  accion: String,
  usuario_oracle: String,
  fecha_registro: { type: Date, default: Date.now },
  detalle: String,
  origen_motor: { type: String, default: 'ORACLE_CLOUD_TO_MONGO_ATLAS' }
}));

const EquipajeMongo = mongoose.model('Equipaje', new mongoose.Schema({
  id_equipaje: Number,
  codigo_etiqueta: { type: String, unique: true },
  id_reserva: Number,
  peso_kg: Number,
  estado_ubicacion: String,
  historial_escaneos: [{
    ubicacion: String,
    fecha: { type: Date, default: Date.now }
  }]
}));

// =========================================================================
// 3. ENDPOINT DE SALUD (Para verificar en Render que ambos motores responden)
// =========================================================================
app.get('/api/health', async (req, res) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oracleConfig);
    await conn.execute('SELECT 1 FROM DUAL');
    const mongoOk = mongoose.connection.readyState === 1;
    res.json({ status: 'OK', oracle: 'Conectado', mongodb: mongoOk ? 'Conectado' : 'Desconectado' });
  } catch (err) {
    res.status(500).json({ status: 'ERROR', detalle: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

// =========================================================================
// 4. ENDPOINT UNIFICADO (Combina Oracle Cloud + MongoDB Atlas)
// =========================================================================
app.get('/api/estado-inicial', async (req, res) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oracleConfig);
    const [aviones, tripulacion, vuelos, asignaciones, pasajeros, reservas] = await Promise.all([
      conn.execute('SELECT * FROM aviones ORDER BY id_avion'),
      conn.execute('SELECT * FROM tripulacion ORDER BY id_tripulante'),
      conn.execute('SELECT * FROM vuelos ORDER BY id_vuelo'),
      conn.execute('SELECT * FROM asignacion_tripulacion ORDER BY id_asignacion'),
      conn.execute('SELECT * FROM pasajeros ORDER BY id_pasajero'),
      conn.execute('SELECT * FROM reservas ORDER BY id_reserva')
    ]);

    const [equipajes, auditoria] = await Promise.all([
      EquipajeMongo.find().sort({ id_equipaje: 1 }).lean(),
      AuditoriaMongo.find().sort({ fecha_registro: -1 }).lean()
    ]);

    res.json({
      aviones: aviones.rows,
      tripulacion: tripulacion.rows,
      vuelos: vuelos.rows,
      asignaciones: asignaciones.rows,
      pasajeros: pasajeros.rows,
      reservas: reservas.rows,
      equipajes,
      auditoria
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

// =========================================================================
// 5. OPERACIONES TRANSACCIONALES EN ORACLE (Triggers y Packages PL/SQL)
// =========================================================================
app.post('/api/reservas', async (req, res) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oracleConfig);
    const { codigo_reserva, id_vuelo, id_pasajero, numero_asiento, precio_billete, estado_reserva } = req.body;

    await conn.execute(
      `INSERT INTO reservas (id_reserva, codigo_reserva, id_vuelo, id_pasajero, numero_asiento, precio_billete, estado_reserva)
       VALUES (seq_reservas.NEXTVAL, :codigo_reserva, :id_vuelo, :id_pasajero, :numero_asiento, :precio_billete, :estado_reserva)`,
      { codigo_reserva, id_vuelo, id_pasajero, numero_asiento, precio_billete, estado_reserva: estado_reserva || 'PAGADO' },
      { autoCommit: true }
    );

    res.status(201).json({ mensaje: 'Reserva validada por trigger Oracle y guardada.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.post('/api/checkin', async (req, res) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oracleConfig);
    const { id_reserva, id_pasajero } = req.body;

    await conn.execute(
      `BEGIN pkg_gestion_aerolinea.pr_procesar_checkin(:id_reserva, :id_pasajero); END;`,
      { id_reserva, id_pasajero },
      { autoCommit: true }
    );

    res.json({ mensaje: 'Check-In ejecutado mediante pkg_gestion_aerolinea en Oracle.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.post('/api/asignaciones', async (req, res) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oracleConfig);
    const { id_vuelo, id_tripulante, rol_en_vuelo } = req.body;

    await conn.execute(
      `INSERT INTO asignacion_tripulacion (id_asignacion, id_vuelo, id_tripulante, rol_en_vuelo)
       VALUES (seq_asignacion_trip.NEXTVAL, :id_vuelo, :id_tripulante, :rol_en_vuelo)`,
      { id_vuelo, id_tripulante, rol_en_vuelo },
      { autoCommit: true }
    );

    res.status(201).json({ mensaje: 'Tripulante validado y asignado en Oracle.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.post('/api/vuelos', async (req, res) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oracleConfig);
    const { codigo_vuelo, origen, destino, fecha_salida, fecha_llegada, id_avion } = req.body;

    await conn.execute(
      `INSERT INTO vuelos (id_vuelo, codigo_vuelo, origen, destino, fecha_salida, fecha_llegada, id_avion, estado_vuelo)
       VALUES (seq_vuelos.NEXTVAL, :codigo_vuelo, :origen, :destino, TO_TIMESTAMP(:fecha_salida, 'YYYY-MM-DD"T"HH24:MI'), TO_TIMESTAMP(:fecha_llegada, 'YYYY-MM-DD"T"HH24:MI'), :id_avion, 'PROGRAMADO')`,
      { codigo_vuelo, origen, destino, fecha_salida, fecha_llegada, id_avion },
      { autoCommit: true }
    );

    res.status(201).json({ mensaje: 'Vuelo creado en Oracle Cloud.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.post('/api/pasajeros', async (req, res) => {
  let conn;
  try {
    conn = await oracledb.getConnection(oracleConfig);
    const { pasaporte_dni, nombre, apellido, email, categoria_fidelidad } = req.body;

    await conn.execute(
      `INSERT INTO pasajeros (id_pasajero, pasaporte_dni, nombre, apellido, email, categoria_fidelidad)
       VALUES (seq_pasajeros.NEXTVAL, :pasaporte_dni, :nombre, :apellido, :email, :categoria_fidelidad)`,
      { pasaporte_dni, nombre, apellido, email, categoria_fidelidad },
      { autoCommit: true }
    );

    res.status(201).json({ mensaje: 'Pasajero registrado en Oracle Cloud.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

// =========================================================================
// 6. OPERACIÓN HÍBRIDA: ORACLE CLOUD + AUDITORÍA EN MONGODB ATLAS
// =========================================================================
app.patch('/api/vuelos/:id/estado', async (req, res) => {
  let conn;
  try {
    const id_vuelo = Number(req.params.id);
    const { estado_vuelo } = req.body;

    conn = await oracledb.getConnection(oracleConfig);
    const prev = await conn.execute(
      `SELECT codigo_vuelo, estado_vuelo FROM vuelos WHERE id_vuelo = :id`,
      { id: id_vuelo }
    );
    if (!prev.rows.length) return res.status(404).json({ error: 'Vuelo no encontrado en Oracle' });

    const { CODIGO_VUELO, ESTADO_VUELO: estadoAnterior } = prev.rows[0];

    await conn.execute(
      `UPDATE vuelos SET estado_vuelo = :estado_vuelo WHERE id_vuelo = :id`,
      { estado_vuelo, id: id_vuelo },
      { autoCommit: true }
    );

    const totalDocs = await AuditoriaMongo.countDocuments();
    await AuditoriaMongo.create({
      id_auditoria: totalDocs + 1,
      id_vuelo,
      codigo_vuelo: CODIGO_VUELO,
      accion: 'CAMBIO_ESTADO',
      usuario_oracle: oracleConfig.user,
      detalle: `[Oracle -> MongoDB] Estado anterior: ${estadoAnterior} | Nuevo estado: ${estado_vuelo}`
    });

    res.json({ mensaje: 'Vuelo actualizado en Oracle y auditado en MongoDB Atlas.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  } finally {
    if (conn) await conn.close();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor Híbrido escuchando en el puerto ${PORT}`);
});