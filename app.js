const API_URL = 'https://aerolineasbbdd.onrender.com/api';
const SYSDATE_SIMULADO = new Date('2026-11-15T18:00:00');
let backendConectado = false;

// Datos iniciales de respaldo (idénticos a poblar_tablas_aerolineas.sql)
const DATOS_INICIALES = {
  aviones: [
    { id_avion: 1, matricula: 'CC-LAA', modelo: 'Airbus A320neo', capacidad_pasajeros: 2, horas_vuelo_totales: 1200, ciclos_mantenimiento: 450, estado: 'OPERATIVO' },
    { id_avion: 2, matricula: 'CC-LAB', modelo: 'Boeing 787-9', capacidad_pasajeros: 250, horas_vuelo_totales: 4800, ciclos_mantenimiento: 1200, estado: 'OPERATIVO' },
    { id_avion: 3, matricula: 'CC-LAC', modelo: 'Airbus A321neo', capacidad_pasajeros: 220, horas_vuelo_totales: 8500, ciclos_mantenimiento: 2100, estado: 'MANTENIMIENTO' }
  ],
  tripulacion: [
    { id_tripulante: 1, nombre: 'Carlos', apellido: 'Mendoza', cargo: 'PILOTO', licencia: 'LIC-PL-9982', horas_vuelo_mes: 45, fecha_venc_licencia: '2027-12-31' },
    { id_tripulante: 2, nombre: 'Elena', apellido: 'Rostova', cargo: 'COPILOTO', licencia: 'LIC-CP-4412', horas_vuelo_mes: 60, fecha_venc_licencia: '2028-06-15' },
    { id_tripulante: 3, nombre: 'Javier', apellido: 'Silva', cargo: 'CABIN_CREW', licencia: 'LIC-CC-1021', horas_vuelo_mes: 80, fecha_venc_licencia: '2026-08-01' }
  ],
  vuelos: [
    { id_vuelo: 1, codigo_vuelo: 'LA500', origen: 'SCL', destino: 'MIA', fecha_salida: '2026-10-10T08:00', fecha_llegada: '2026-10-10T16:30', id_avion: 1, estado_vuelo: 'PROGRAMADO' },
    { id_vuelo: 2, codigo_vuelo: 'LA600', origen: 'SCL', destino: 'JFK', fecha_salida: '2026-10-12T22:00', fecha_llegada: '2026-10-13T07:15', id_avion: 2, estado_vuelo: 'PROGRAMADO' }
  ],
  asignaciones: [
    { id_asignacion: 1, id_vuelo: 1, id_tripulante: 1, rol_en_vuelo: 'Comandante de Vuelo' },
    { id_asignacion: 2, id_vuelo: 1, id_tripulante: 2, rol_en_vuelo: 'Primer Oficial' }
  ],
  pasajeros: [
    { id_pasajero: 1, pasaporte_dni: 'PAS-991283', nombre: 'Andres', apellido: 'Gomez', email: 'andres.gomez@email.com', categoria_fidelidad: 'GOLD' },
    { id_pasajero: 2, pasaporte_dni: 'PAS-445129', nombre: 'Maria', apellido: 'Fernandez', email: 'maria.fernandez@email.com', categoria_fidelidad: 'PLATINUM' },
    { id_pasajero: 3, pasaporte_dni: 'PAS-778210', nombre: 'Lucas', apellido: 'Torres', email: 'lucas.torres@email.com', categoria_fidelidad: 'STANDARD' }
  ],
  reservas: [
    { id_reserva: 1, codigo_reserva: 'PNR-001', id_vuelo: 1, id_pasajero: 1, numero_asiento: '1A', precio_billete: 850.00, estado_reserva: 'PAGADO' },
    { id_reserva: 2, codigo_reserva: 'PNR-002', id_vuelo: 1, id_pasajero: 2, numero_asiento: '1B', precio_billete: 850.00, estado_reserva: 'PAGADO' }
  ],
  equipajes: [
    { id_equipaje: 1, codigo_etiqueta: 'BAG-LA500-01', id_reserva: 1, peso_kg: 21.50, estado_ubicacion: 'EN_BODEGA' },
    { id_equipaje: 2, codigo_etiqueta: 'BAG-LA500-02', id_reserva: 2, peso_kg: 18.20, estado_ubicacion: 'CHECK_IN' }
  ],
  auditoria: []
};

let db = JSON.parse(JSON.stringify(DATOS_INICIALES));

// =========================================================================
// SINCRONIZACIÓN CON BACKEND NODE.JS (ORACLE / MONGODB)
// =========================================================================
function keysToLower(rows) {
  return (rows || []).map(row =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]))
  );
}

function actualizarBadgeEstado(conectado) {
  backendConectado = conectado;
  const dot = document.getElementById('api-status-dot');
  const text = document.getElementById('api-status-text');
  if (conectado) {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
    text.textContent = 'API Conectada (Render)';
    text.className = 'text-emerald-300 font-semibold';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400';
    text.textContent = 'Modo Local (API Offline)';
    text.className = 'text-amber-300 font-medium';
  }
}

async function sincronizarConBackend(silencioso = false) {
  try {
    const res = await fetch(`${API_URL}/estado-inicial`);
    if (!res.ok) throw new Error('Error de respuesta del servidor');
    const data = await res.json();

    db.aviones = keysToLower(data.aviones);
    db.tripulacion = keysToLower(data.tripulacion);
    db.vuelos = keysToLower(data.vuelos);
    db.asignaciones = keysToLower(data.asignaciones);
    db.pasajeros = keysToLower(data.pasajeros);
    db.reservas = keysToLower(data.reservas);
    db.equipajes = keysToLower(data.equipajes);
    db.auditoria = keysToLower(data.auditoria);

    actualizarBadgeEstado(true);
    renderAll();
    if (!silencioso) showToast('Sincronizado', 'Datos cargados desde la base de datos vía API REST.', 'success');
  } catch (err) {
    actualizarBadgeEstado(false);
    renderAll();
    if (!silencioso) {
      showToast('Modo Local Activo', 'No se detectó servidor en localhost:3000. Simulando triggers en memoria.', 'info');
    }
  }
}

function reiniciarBaseDatosLocal() {
  if (backendConectado) {
    sincronizarConBackend();
  } else {
    db = JSON.parse(JSON.stringify(DATOS_INICIALES));
    renderAll();
    showToast('Base de Datos Reiniciada', 'Se restauraron los registros iniciales en memoria.', 'info');
  }
}

// =========================================================================
// UTILIDADES VISUALES Y TOASTS
// =========================================================================
function showToast(titulo, mensaje, tipo = 'info') {
  const container = document.getElementById('toast-container');
  const colores = {
    success: 'bg-emerald-950 border-emerald-500 text-emerald-100',
    error: 'bg-rose-950 border-rose-500 text-rose-100',
    info: 'bg-slate-900 border-sky-500 text-slate-100'
  };
  const iconos = {
    success: 'fa-circle-check text-emerald-400',
    error: 'fa-triangle-exclamation text-rose-400',
    info: 'fa-circle-info text-sky-400'
  };

  const toast = document.createElement('div');
  toast.className = `toast-enter pointer-events-auto border-l-4 p-4 rounded-xl shadow-2xl flex items-start gap-3 ${colores[tipo]}`;
  toast.innerHTML = `
    <i class="fa-solid ${iconos[tipo]} mt-0.5 text-base"></i>
    <div class="flex-1 text-xs">
      <div class="font-bold text-sm mb-0.5">${titulo}</div>
      <div class="opacity-90 leading-relaxed mono">${mensaje}</div>
    </div>
  `;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 6000);
}

function badgeEstado(estado) {
  const map = {
    PROGRAMADO: 'bg-sky-100 text-sky-800',
    EN_VUELO: 'bg-indigo-100 text-indigo-800',
    AEROPUERTO: 'bg-amber-100 text-amber-800',
    FINALIZADO: 'bg-slate-200 text-slate-700',
    CANCELADO: 'bg-rose-100 text-rose-800',
    PAGADO: 'bg-emerald-100 text-emerald-800',
    CHECKED_IN: 'bg-sky-100 text-sky-800',
    RESERVADO_TEMP: 'bg-amber-100 text-amber-800',
    OPERATIVO: 'bg-emerald-100 text-emerald-800',
    MANTENIMIENTO: 'bg-amber-100 text-amber-800',
    FUERA_DE_SERVICIO: 'bg-rose-100 text-rose-800'
  };
  return `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${map[estado] || 'bg-slate-100 text-slate-700'}">${estado}</span>`;
}

function formatearFecha(fechaStr) {
  if (!fechaStr) return '';
  const d = new Date(fechaStr);
  if (isNaN(d.getTime())) return String(fechaStr);
  return d.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}

// =========================================================================
// NAVEGACIÓN POR PESTAÑAS Y MODALES
// =========================================================================
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.remove('tab-active');
      b.classList.add('text-slate-300');
    });
    btn.classList.add('tab-active');
    btn.classList.remove('text-slate-300');

    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-content').forEach(sec => sec.classList.add('hidden'));
    document.getElementById(`tab-${target}`).classList.remove('hidden');
  });
});

function abrirModal(id) {
  const el = document.getElementById(id);
  el.classList.remove('hidden');
  el.classList.add('flex');
}

function cerrarModal(id) {
  const el = document.getElementById(id);
  el.classList.add('hidden');
  el.classList.remove('flex');
}

function abrirModalPruebas() {
  abrirModal('modal-pruebas');
}

// =========================================================================
// LÓGICA DE NEGOCIO (API REST CON FALLBACK A TRIGGERS LOCALES)
// =========================================================================
async function insertarReserva(datos) {
  if (backendConectado) {
    const res = await fetch(`${API_URL}/reservas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    await sincronizarConBackend(true);
    return json.mensaje;
  } else {
    // Simulación Trigger trg_verificar_capacidad_vuelo
    const vuelo = db.vuelos.find(v => v.id_vuelo === Number(datos.id_vuelo));
    const avion = db.aviones.find(a => a.id_avion === vuelo.id_avion);
    const ocupados = db.reservas.filter(r =>
      r.id_vuelo === vuelo.id_vuelo && ['RESERVADO_TEMP', 'PAGADO', 'CHECKED_IN'].includes(r.estado_reserva)
    ).length;

    if (ocupados >= avion.capacidad_pasajeros) {
      throw new Error(`ORA-20001: No se puede emitir la reserva: El vuelo ${vuelo.id_vuelo} ha alcanzado la capacidad máxima permitida (${avion.capacidad_pasajeros} pasajeros).`);
    }
    if (db.reservas.some(r => r.id_vuelo === vuelo.id_vuelo && r.numero_asiento === datos.numero_asiento)) {
      throw new Error(`ORA-00001: restricción única (UK_VUELO_ASIENTO) violada. El asiento ${datos.numero_asiento} ya está ocupado.`);
    }

    const nuevoId = db.reservas.length ? Math.max(...db.reservas.map(r => r.id_reserva)) + 1 : 1;
    db.reservas.push({
      id_reserva: nuevoId,
      codigo_reserva: datos.codigo_reserva,
      id_vuelo: Number(datos.id_vuelo),
      id_pasajero: Number(datos.id_pasajero),
      numero_asiento: datos.numero_asiento,
      precio_billete: Number(datos.precio_billete),
      estado_reserva: datos.estado_reserva
    });
    renderAll();
    return `Reserva ${datos.codigo_reserva} insertada en asiento ${datos.numero_asiento}.`;
  }
}

async function ejecutarCheckIn(id_reserva, id_pasajero) {
  if (backendConectado) {
    const res = await fetch(`${API_URL}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_reserva: Number(id_reserva), id_pasajero: Number(id_pasajero) })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    await sincronizarConBackend(true);
    return json.mensaje;
  } else {
    // Simulación Package pkg_gestion_aerolinea.pr_procesar_checkin
    const reserva = db.reservas.find(r => r.id_reserva === Number(id_reserva) && r.id_pasajero === Number(id_pasajero));
    if (!reserva) {
      throw new Error('ORA-20004: Error: No se encontró la reserva indicada para ese pasajero.');
    }
    if (reserva.estado_reserva !== 'PAGADO') {
      throw new Error('ORA-20003: Error: La reserva debe estar en estado PAGADO para hacer Check-in.');
    }
    reserva.estado_reserva = 'CHECKED_IN';
    renderAll();
    return `Check-in realizado con éxito para la reserva: ${reserva.codigo_reserva} (ID ${reserva.id_reserva})`;
  }
}

async function asignarTripulante(datos) {
  if (backendConectado) {
    const res = await fetch(`${API_URL}/asignaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    await sincronizarConBackend(true);
    return json.mensaje;
  } else {
    // Simulación Trigger trg_validar_licencia_tripulante + fn_validar_licencia
    const trip = db.tripulacion.find(t => t.id_tripulante === Number(datos.id_tripulante));
    const fechaVenc = new Date(trip.fecha_venc_licencia);
    if (fechaVenc < SYSDATE_SIMULADO) {
      throw new Error(`ORA-20002: Operación rechazada: El tripulante ID ${trip.id_tripulante} (${trip.nombre} ${trip.apellido}) tiene la licencia vencida.`);
    }
    if (db.asignaciones.some(a => a.id_vuelo === Number(datos.id_vuelo) && a.id_tripulante === trip.id_tripulante)) {
      throw new Error(`ORA-00001: restricción única (UK_VUELO_TRIPULANTE) violada.`);
    }

    const nuevoId = db.asignaciones.length ? Math.max(...db.asignaciones.map(a => a.id_asignacion)) + 1 : 1;
    db.asignaciones.push({
      id_asignacion: nuevoId,
      id_vuelo: Number(datos.id_vuelo),
      id_tripulante: trip.id_tripulante,
      rol_en_vuelo: datos.rol_en_vuelo
    });
    renderAll();
    return `Tripulante ${trip.nombre} ${trip.apellido} asignado como ${datos.rol_en_vuelo}.`;
  }
}

async function cambiarEstadoVuelo(id_vuelo, estado_vuelo) {
  if (backendConectado) {
    const res = await fetch(`${API_URL}/vuelos/${id_vuelo}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado_vuelo })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    await sincronizarConBackend(true);
    return json.mensaje;
  } else {
    // Simulación Trigger trg_auditoria_cambio_vuelo
    const vuelo = db.vuelos.find(v => v.id_vuelo === Number(id_vuelo));
    const estadoAnterior = vuelo.estado_vuelo;
    if (estadoAnterior === estado_vuelo) return 'Sin cambios de estado.';

    vuelo.estado_vuelo = estado_vuelo;
    const nuevoIdAud = db.auditoria.length ? Math.max(...db.auditoria.map(a => a.id_auditoria)) + 1 : 1;
    db.auditoria.unshift({
      id_auditoria: nuevoIdAud,
      id_vuelo: vuelo.id_vuelo,
      accion: 'CAMBIO_ESTADO',
      usuario_oracle: 'AERO_ADMIN',
      fecha_registro: new Date().toISOString(),
      detalle: `Estado anterior: ${estadoAnterior} | Nuevo estado: ${estado_vuelo}`
    });
    renderAll();
    return `Estado actualizado a ${estado_vuelo}. Trigger trg_auditoria_cambio_vuelo ejecutado.`;
  }
}

// =========================================================================
// RENDERIZADO DE INTERFAZ
// =========================================================================
function renderAll() {
  renderVuelosCards();
  renderTablaReservas();
  renderCheckInSelects();
  renderTablaEquipajes();
  renderOperacionesVuelos();
  renderTripulacionYFlota();
  renderAuditoria();
  ejecutarBloqueAnonimoPLSQL();
}

function renderVuelosCards() {
  const container = document.getElementById('lista-vuelos-cards');
  container.innerHTML = db.vuelos.map(v => {
    const avion = db.aviones.find(a => a.id_avion === v.id_avion) || { modelo: 'N/A', matricula: 'N/A', capacidad_pasajeros: 0 };
    const reservasActivas = db.reservas.filter(r => r.id_vuelo === v.id_vuelo && ['RESERVADO_TEMP', 'PAGADO', 'CHECKED_IN'].includes(r.estado_reserva));
    const pct = avion.capacidad_pasajeros > 0 ? Math.min(100, Math.round((reservasActivas.length / avion.capacidad_pasajeros) * 100)) : 0;
    const lleno = reservasActivas.length >= avion.capacidad_pasajeros;

    return `
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col justify-between space-y-4 hover:shadow-md transition">
        <div class="flex items-start justify-between">
          <div>
            <div class="flex items-center gap-2">
              <span class="mono font-bold text-base text-sky-700">${v.codigo_vuelo}</span>
              ${badgeEstado(v.estado_vuelo)}
            </div>
            <div class="text-xl font-bold text-slate-800 mt-1 flex items-center gap-2">
              <span>${v.origen}</span>
              <i class="fa-solid fa-plane text-slate-400 text-sm"></i>
              <span>${v.destino}</span>
            </div>
          </div>
          <div class="text-right text-xs text-slate-500">
            <div class="font-semibold text-slate-700">${avion.modelo}</div>
            <div class="mono">${avion.matricula}</div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg text-xs text-slate-600">
          <div><span class="text-slate-400 block">Salida:</span> <strong class="text-slate-800">${formatearFecha(v.fecha_salida)}</strong></div>
          <div><span class="text-slate-400 block">Llegada:</span> <strong class="text-slate-800">${formatearFecha(v.fecha_llegada)}</strong></div>
        </div>

        <div class="space-y-1.5">
          <div class="flex justify-between text-xs font-medium">
            <span class="text-slate-600">Ocupación del Avión</span>
            <span class="mono font-bold ${lleno ? 'text-rose-600' : 'text-emerald-700'}">
              ${reservasActivas.length} / ${avion.capacidad_pasajeros} asientos (${pct}%)
            </span>
          </div>
          <div class="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
            <div class="h-2 rounded-full ${lleno ? 'bg-rose-500' : 'bg-sky-500'}" style="width: ${pct}%"></div>
          </div>
        </div>

        <button onclick="abrirModalReserva(${v.id_vuelo})"
          class="w-full py-2.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-2 ${lleno ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'}">
          <i class="fa-solid fa-ticket"></i>
          <span>${lleno ? 'Intentar Reservar (Probar ORA-20001)' : 'Reservar Pasaje en este Vuelo'}</span>
        </button>
      </div>
    `;
  }).join('');
}

function renderTablaReservas() {
  const tbody = document.getElementById('tabla-reservas-body');
  tbody.innerHTML = db.reservas.map(r => {
    const vuelo = db.vuelos.find(v => v.id_vuelo === r.id_vuelo) || { codigo_vuelo: '?' };
    const pas = db.pasajeros.find(p => p.id_pasajero === r.id_pasajero) || { nombre: '?', apellido: '', categoria_fidelidad: 'STANDARD' };
    return `
      <tr class="hover:bg-slate-50">
        <td class="py-3 px-4 mono font-bold text-slate-800">${r.codigo_reserva}</td>
        <td class="py-3 px-4 mono text-sky-700 font-semibold">${vuelo.codigo_vuelo}</td>
        <td class="py-3 px-4 font-medium">${pas.nombre} ${pas.apellido}</td>
        <td class="py-3 px-4"><span class="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">${pas.categoria_fidelidad}</span></td>
        <td class="py-3 px-4 mono font-semibold">${r.numero_asiento}</td>
        <td class="py-3 px-4 mono">$${Number(r.precio_billete).toFixed(2)}</td>
        <td class="py-3 px-4">${badgeEstado(r.estado_reserva)}</td>
      </tr>
    `;
  }).join('');
}

function renderCheckInSelects() {
  const resSelect = document.getElementById('checkin-reserva-select');
  const pasSelect = document.getElementById('checkin-pasajero-select');

  resSelect.innerHTML = db.reservas.map(r => {
    const pas = db.pasajeros.find(p => p.id_pasajero === r.id_pasajero);
    return `<option value="${r.id_reserva}">${r.codigo_reserva} — ${pas ? pas.nombre + ' ' + pas.apellido : ''} [${r.estado_reserva}]</option>`;
  }).join('');

  pasSelect.innerHTML = db.pasajeros.map(p =>
    `<option value="${p.id_pasajero}">ID ${p.id_pasajero}: ${p.nombre} ${p.apellido} (${p.pasaporte_dni})</option>`
  ).join('');
}

function renderTablaEquipajes() {
  const tbody = document.getElementById('tabla-equipajes-body');
  tbody.innerHTML = db.equipajes.map(eq => {
    const res = db.reservas.find(r => r.id_reserva === eq.id_reserva) || { codigo_reserva: '?', id_pasajero: 0 };
    const pas = db.pasajeros.find(p => p.id_pasajero === res.id_pasajero) || { nombre: '', apellido: '' };
    return `
      <tr class="hover:bg-slate-50">
        <td class="py-3 px-4 mono font-bold text-slate-800">${eq.codigo_etiqueta}</td>
        <td class="py-3 px-4"><span class="mono font-semibold text-sky-700">${res.codigo_reserva}</span> — ${pas.nombre} ${pas.apellido}</td>
        <td class="py-3 px-4 mono">${Number(eq.peso_kg).toFixed(2)} kg</td>
        <td class="py-3 px-4"><span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">${eq.estado_ubicacion}</span></td>
        <td class="py-3 px-4">
          <select onchange="cambiarUbicacionEquipaje(${eq.id_equipaje}, this.value)" class="border border-slate-300 rounded px-2 py-1 text-xs">
            ${['CHECK_IN', 'CLASIFICACION', 'EN_BODEGA', 'ENTREGADO', 'PERDIDO'].map(st =>
              `<option value="${st}" ${eq.estado_ubicacion === st ? 'selected' : ''}>${st}</option>`
            ).join('')}
          </select>
        </td>
      </tr>
    `;
  }).join('');
}

function cambiarUbicacionEquipaje(id, estado) {
  const eq = db.equipajes.find(e => e.id_equipaje === id);
  if (eq) {
    eq.estado_ubicacion = estado;
    renderTablaEquipajes();
    showToast('Equipaje Actualizado', `Etiqueta ${eq.codigo_etiqueta} movida a ${estado}.`, 'info');
  }
}

function renderOperacionesVuelos() {
  const tbody = document.getElementById('tabla-operaciones-vuelos');
  tbody.innerHTML = db.vuelos.map(v => {
    const avion = db.aviones.find(a => a.id_avion === v.id_avion) || { matricula: 'N/A' };
    return `
      <tr class="hover:bg-slate-50">
        <td class="py-3 px-4 mono font-bold text-sky-700">${v.codigo_vuelo}</td>
        <td class="py-3 px-4 font-semibold">${v.origen} → ${v.destino}</td>
        <td class="py-3 px-4 mono text-xs">${avion.matricula}</td>
        <td class="py-3 px-4 text-xs">${formatearFecha(v.fecha_salida)}</td>
        <td class="py-3 px-4">${badgeEstado(v.estado_vuelo)}</td>
        <td class="py-3 px-4">
          <select onchange="manejarCambioEstadoVuelo(${v.id_vuelo}, this.value)" class="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white">
            ${['PROGRAMADO', 'EN_VUELO', 'AEROPUERTO', 'FINALIZADO', 'CANCELADO'].map(st =>
              `<option value="${st}" ${v.estado_vuelo === st ? 'selected' : ''}>${st}</option>`
            ).join('')}
          </select>
        </td>
      </tr>
    `;
  }).join('');
}

async function manejarCambioEstadoVuelo(id_vuelo, nuevoEstado) {
  try {
    const msg = await cambiarEstadoVuelo(id_vuelo, nuevoEstado);
    showToast('Trigger Auditoría Ejecutado', msg, 'success');
  } catch (err) {
    showToast('Error SQL', err.message, 'error');
  }
}

function renderTripulacionYFlota() {
  document.getElementById('asig-vuelo-select').innerHTML = db.vuelos.map(v =>
    `<option value="${v.id_vuelo}">${v.codigo_vuelo} (${v.origen}-${v.destino})</option>`
  ).join('');

  document.getElementById('asig-tripulante-select').innerHTML = db.tripulacion.map(t =>
    `<option value="${t.id_tripulante}">${t.nombre} ${t.apellido} (${t.cargo})</option>`
  ).join('');

  document.getElementById('tabla-tripulacion-body').innerHTML = db.tripulacion.map(t => {
    const vencida = new Date(t.fecha_venc_licencia) < SYSDATE_SIMULADO;
    return `
      <tr>
        <td class="py-2 px-3 font-medium">${t.nombre} ${t.apellido}</td>
        <td class="py-2 px-3 mono">${t.cargo}</td>
        <td class="py-2 px-3 mono">${String(t.fecha_venc_licencia).slice(0, 10)}</td>
        <td class="py-2 px-3">
          <span class="px-2 py-0.5 rounded-full font-semibold ${vencida ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
            ${vencida ? 'VENCIDA' : 'VIGENTE'}
          </span>
        </td>
      </tr>
    `;
  }).join('');

  document.getElementById('tabla-aviones-body').innerHTML = db.aviones.map(a => `
    <tr>
      <td class="py-2 px-3 mono font-bold">${a.matricula}</td>
      <td class="py-2 px-3">${a.modelo}</td>
      <td class="py-2 px-3 mono">${a.capacidad_pasajeros} pax</td>
      <td class="py-2 px-3 mono">${a.horas_vuelo_totales}h / ${a.ciclos_mantenimiento}c</td>
      <td class="py-2 px-3">${badgeEstado(a.estado)}</td>
    </tr>
  `).join('');

  document.getElementById('lista-asignaciones-activas').innerHTML = db.asignaciones.map(asig => {
    const v = db.vuelos.find(vl => vl.id_vuelo === asig.id_vuelo) || { codigo_vuelo: '?' };
    const t = db.tripulacion.find(tr => tr.id_tripulante === asig.id_tripulante) || { nombre: '?', apellido: '' };
    return `
      <div class="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
        <span><strong class="mono text-sky-700">${v.codigo_vuelo}</strong> — ${t.nombre} ${t.apellido}</span>
        <span class="text-slate-500 font-medium">${asig.rol_en_vuelo}</span>
      </div>
    `;
  }).join('');
}

function renderAuditoria() {
  const tbody = document.getElementById('tabla-auditoria-body');
  if (!db.auditoria.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">Aún no hay registros en AUDITORIA_VUELOS. Cambia el estado de un vuelo para disparar el trigger.</td></tr>`;
    return;
  }
  tbody.innerHTML = db.auditoria.map(a => `
    <tr class="hover:bg-slate-50">
      <td class="py-2.5 px-3 mono font-bold">${a.id_auditoria}</td>
      <td class="py-2.5 px-3 mono text-sky-700">ID ${a.id_vuelo}</td>
      <td class="py-2.5 px-3 mono font-semibold">${a.accion}</td>
      <td class="py-2.5 px-3">${a.detalle}</td>
      <td class="py-2.5 px-3 text-slate-500">${formatearFecha(a.fecha_registro)}</td>
    </tr>
  `).join('');
}

// =========================================================================
// BLOQUE ANÓNIMO PL/SQL (RECORD & VARRAY)
// =========================================================================
function ejecutarBloqueAnonimoPLSQL() {
  const filtro = document.getElementById('plsql-filtro-estado').value;
  const consola = document.getElementById('consola-dbms-output');
  let out = [];

  out.push('======================================================================');
  out.push(` REPORTE DE OPERACIONES Y OCUPACIÓN DE VUELOS (ESTADO: ${filtro})`);
  out.push('======================================================================');

  const vuelosFiltrados = db.vuelos.filter(v => v.estado_vuelo === filtro);

  if (!vuelosFiltrados.length) {
    out.push(`\n[INFO] Cursor c_vuelos('${filtro}') retornó 0 filas.`);
  }

  for (const rec_vuelo of vuelosFiltrados) {
    const avion = db.aviones.find(a => a.id_avion === rec_vuelo.id_avion) || { capacidad_pasajeros: 0 };
    const pasajerosVuelo = db.reservas
      .filter(r => r.id_vuelo === rec_vuelo.id_vuelo)
      .map(r => {
        const p = db.pasajeros.find(pas => pas.id_pasajero === r.id_pasajero) || { nombre: 'N/A', apellido: '', categoria_fidelidad: 'STANDARD' };
        return {
          nombre_completo: `${p.nombre} ${p.apellido}`,
          categoria_fidelidad: p.categoria_fidelidad,
          numero_asiento: r.numero_asiento
        };
      });

    let v_contador_pasajeros = 0;
    const v_alertas_vuelo = []; // Simula VARRAY(5)

    out.push('\n--------------------------------------------------');
    out.push(`Vuelo: ${rec_vuelo.codigo_vuelo} | Ruta: ${rec_vuelo.origen} -> ${rec_vuelo.destino}`);
    out.push(`Capacidad Máxima del Avión: ${avion.capacidad_pasajeros} asientos.`);
    out.push('--------------------------------------------------');

    for (const rec_pasajero of pasajerosVuelo) {
      v_contador_pasajeros++;
      out.push(` Pasajero ${v_contador_pasajeros}: ${rec_pasajero.nombre_completo.padEnd(22)} | Asiento: ${rec_pasajero.numero_asiento.padEnd(4)} | Categoría: ${rec_pasajero.categoria_fidelidad}`);

      if (['GOLD', 'PLATINUM'].includes(rec_pasajero.categoria_fidelidad) && v_alertas_vuelo.length < 5) {
        v_alertas_vuelo.push(`Pasajero VIP (${rec_pasajero.categoria_fidelidad}): ${rec_pasajero.nombre_completo}`);
      }
    }

    const ocupacion_pct = avion.capacidad_pasajeros > 0
      ? ((v_contador_pasajeros / avion.capacidad_pasajeros) * 100).toFixed(2)
      : '0.00';

    if (v_contador_pasajeros > avion.capacidad_pasajeros) {
      out.push(`\n[ERROR USUARIO] ORA-20010: CRÍTICO: Inconsistencia de sobreventa en el vuelo ${rec_vuelo.codigo_vuelo}`);
      break;
    }

    out.push(` --> Total Pasajeros Abordo: ${v_contador_pasajeros}`);
    out.push(` --> Porcentaje de Ocupación: ${ocupacion_pct}%`);

    if (v_alertas_vuelo.length > 0) {
      out.push(' --> Atenciones Especiales (VARRAY):');
      v_alertas_vuelo.forEach((alerta, idx) => out.push(` [${idx + 1}] ${alerta}`));
    }
  }

  out.push('\n======================================================================');
  out.push(' PROCESAMIENTO FINALIZADO CON ÉXITO');
  out.push('======================================================================');
  consola.textContent = out.join('\n');
}

// =========================================================================
// MANEJADORES DE FORMULARIOS Y MODALES
// =========================================================================
function abrirModalReserva(id_vuelo) {
  const vuelo = db.vuelos.find(v => v.id_vuelo === id_vuelo);
  document.getElementById('res-id-vuelo').value = id_vuelo;
  document.getElementById('res-vuelo-info').innerHTML = `<strong>Vuelo ${vuelo.codigo_vuelo}</strong> (${vuelo.origen} → ${vuelo.destino}) • Salida: ${formatearFecha(vuelo.fecha_salida)}`;
  document.getElementById('res-codigo').value = `PNR-00${db.reservas.length + 1}`;
  document.getElementById('res-pasajero-select').innerHTML = db.pasajeros.map(p =>
    `<option value="${p.id_pasajero}">${p.nombre} ${p.apellido} (${p.categoria_fidelidad})</option>`
  ).join('');
  abrirModal('modal-reserva');
}

document.getElementById('form-nueva-reserva').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const msg = await insertarReserva({
      codigo_reserva: document.getElementById('res-codigo').value.toUpperCase(),
      id_vuelo: Number(document.getElementById('res-id-vuelo').value),
      id_pasajero: Number(document.getElementById('res-pasajero-select').value),
      numero_asiento: document.getElementById('res-asiento').value.toUpperCase(),
      precio_billete: Number(document.getElementById('res-precio').value),
      estado_reserva: document.getElementById('res-estado').value
    });
    cerrarModal('modal-reserva');
    showToast('Reserva Emitida (SQL INSERT)', msg, 'success');
  } catch (err) {
    showToast('Excepción Oracle / Trigger', err.message, 'error');
  }
});

document.getElementById('form-checkin').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const id_reserva = document.getElementById('checkin-reserva-select').value;
    const id_pasajero = document.getElementById('checkin-pasajero-select').value;
    const msg = await ejecutarCheckIn(id_reserva, id_pasajero);
    showToast('Package PL/SQL Ejecutado', msg, 'success');
  } catch (err) {
    showToast('Excepción Package Check-In', err.message, 'error');
  }
});

document.getElementById('form-asignacion').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const msg = await asignarTripulante({
      id_vuelo: Number(document.getElementById('asig-vuelo-select').value),
      id_tripulante: Number(document.getElementById('asig-tripulante-select').value),
      rol_en_vuelo: document.getElementById('asig-rol-input').value
    });
    showToast('Tripulación Asignada', msg, 'success');
  } catch (err) {
    showToast('Excepción Trigger Licencia', err.message, 'error');
  }
});

function abrirModalNuevoVuelo() {
  document.getElementById('vuelo-avion-select').innerHTML = db.aviones.map(a =>
    `<option value="${a.id_avion}">${a.matricula} — ${a.modelo} (${a.capacidad_pasajeros} pax)</option>`
  ).join('');
  abrirModal('modal-vuelo');
}

document.getElementById('form-nuevo-vuelo').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    codigo_vuelo: document.getElementById('vuelo-codigo').value.toUpperCase(),
    origen: document.getElementById('vuelo-origen').value.toUpperCase(),
    destino: document.getElementById('vuelo-destino').value.toUpperCase(),
    fecha_salida: document.getElementById('vuelo-salida').value,
    fecha_llegada: document.getElementById('vuelo-llegada').value,
    id_avion: Number(document.getElementById('vuelo-avion-select').value)
  };

  try {
    if (backendConectado) {
      const res = await fetch(`${API_URL}/vuelos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await sincronizarConBackend(true);
    } else {
      const nuevoId = db.vuelos.length ? Math.max(...db.vuelos.map(v => v.id_vuelo)) + 1 : 1;
      db.vuelos.push({ id_vuelo: nuevoId, ...payload, estado_vuelo: 'PROGRAMADO' });
      renderAll();
    }
    cerrarModal('modal-vuelo');
    showToast('Vuelo Creado', `Vuelo ${payload.codigo_vuelo} programado exitosamente.`, 'success');
  } catch (err) {
    showToast('Error al Crear Vuelo', err.message, 'error');
  }
});

function abrirModalNuevoPasajero() {
  abrirModal('modal-pasajero');
}

document.getElementById('form-nuevo-pasajero').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    pasaporte_dni: document.getElementById('pas-dni').value.toUpperCase(),
    nombre: document.getElementById('pas-nombre').value,
    apellido: document.getElementById('pas-apellido').value,
    email: document.getElementById('pas-email').value,
    categoria_fidelidad: document.getElementById('pas-fidelidad').value
  };

  try {
    if (backendConectado) {
      const res = await fetch(`${API_URL}/pasajeros`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await sincronizarConBackend(true);
    } else {
      const nuevoId = db.pasajeros.length ? Math.max(...db.pasajeros.map(p => p.id_pasajero)) + 1 : 1;
      db.pasajeros.push({ id_pasajero: nuevoId, ...payload });
      renderAll();
    }
    cerrarModal('modal-pasajero');
    showToast('Pasajero Registrado', `${payload.nombre} ${payload.apellido} agregado a la base de datos.`, 'success');
  } catch (err) {
    showToast('Error al Registrar Pasajero', err.message, 'error');
  }
});

function abrirModalNuevoEquipaje() {
  document.getElementById('eq-reserva-select').innerHTML = db.reservas.map(r =>
    `<option value="${r.id_reserva}">${r.codigo_reserva} (Asiento ${r.numero_asiento})</option>`
  ).join('');
  document.getElementById('eq-etiqueta').value = `BAG-LA-${100 + db.equipajes.length + 1}`;
  abrirModal('modal-equipaje');
}

document.getElementById('form-nuevo-equipaje').addEventListener('submit', e => {
  e.preventDefault();
  const nuevoId = db.equipajes.length ? Math.max(...db.equipajes.map(eq => eq.id_equipaje)) + 1 : 1;
  db.equipajes.push({
    id_equipaje: nuevoId,
    codigo_etiqueta: document.getElementById('eq-etiqueta').value.toUpperCase(),
    id_reserva: Number(document.getElementById('eq-reserva-select').value),
    peso_kg: Number(document.getElementById('eq-peso').value),
    estado_ubicacion: 'CHECK_IN'
  });
  cerrarModal('modal-equipaje');
  renderTablaEquipajes();
  showToast('Equipaje Registrado', 'Etiqueta generada en estado CHECK_IN.', 'success');
});

// =========================================================================
// SUITE DE PRUEBAS RÁPIDAS (script_prueba_y_verificacion_triggers_packages.sql)
// =========================================================================
async function ejecutarPruebaSQL(numPrueba) {
  cerrarModal('modal-pruebas');
  try {
    if (numPrueba === 1) {
      await insertarReserva({
        codigo_reserva: 'PNR-003',
        id_vuelo: 1,
        id_pasajero: 3,
        numero_asiento: '1C',
        precio_billete: 850.00,
        estado_reserva: 'PAGADO'
      });
    } else if (numPrueba === 2) {
      await asignarTripulante({
        id_vuelo: 1,
        id_tripulante: 3,
        rol_en_vuelo: 'Jefe de Cabina'
      });
    } else if (numPrueba === 3) {
      const msg = await cambiarEstadoVuelo(1, 'EN_VUELO');
      showToast('PRUEBA 3 Exitosa', msg, 'success');
    } else if (numPrueba === 4) {
      const msg = await ejecutarCheckIn(1, 1);
      showToast('PRUEBA 4 Exitosa', msg, 'success');
    }
  } catch (err) {
    showToast(`PRUEBA ${numPrueba} — Error Esperado Capturado`, err.message, 'error');
  }
}

// Inicialización al cargar la página
window.addEventListener('DOMContentLoaded', () => {
  sincronizarConBackend(true);
});