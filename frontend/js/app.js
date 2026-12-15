(() => {
  // Apunta al contenedor Backend (puerto 3000) usando el mismo host desde donde se abrió el Frontend
  const API_HOST = window.location.hostname || 'localhost';
  const API_ORIGIN = `http://${API_HOST}:3000`;
  const API_URL = `${API_ORIGIN}/api/vehiculos`;
  const HEALTH_URL = `${API_ORIGIN}/api/health`;

  const ESTADOS_VALIDOS = ['Disponible', 'Vendido', 'En mantenimiento'];
  const PLACA_REGEX = /^[A-Z]{3}-\d{3,4}$/;
  const ANIO_MIN = 1950;
  const ANIO_MAX = new Date().getFullYear() + 1;

  // Referencias del DOM
  const form = document.getElementById('vehiculoForm');
  const formTitle = document.getElementById('formTitle');
  const editBadge = document.getElementById('editBadge');
  const btnSubmit = document.getElementById('btnSubmit');
  const btnCancelar = document.getElementById('btnCancelar');
  const alertBox = document.getElementById('alertBox');

  const inputId = document.getElementById('vehiculoId');
  const inputPlaca = document.getElementById('placa');
  const inputMarca = document.getElementById('marca');
  const inputModelo = document.getElementById('modelo');
  const inputAnio = document.getElementById('anio');
  const inputColor = document.getElementById('color');
  const inputPrecio = document.getElementById('precio');
  const inputEstado = document.getElementById('estado');

  const filtroBuscar = document.getElementById('filtroBuscar');
  const filtroEstado = document.getElementById('filtroEstado');
  const vehiculosBody = document.getElementById('vehiculosBody');

  const apiStatus = document.getElementById('apiStatus');
  const apiStatusText = document.getElementById('apiStatusText');

  const statTotal = document.getElementById('statTotal');
  const statDisponibles = document.getElementById('statDisponibles');
  const statVendidos = document.getElementById('statVendidos');
  const statMantenimiento = document.getElementById('statMantenimiento');

  const deleteModal = document.getElementById('deleteModal');
  const modalMessage = document.getElementById('modalMessage');
  const btnCancelDelete = document.getElementById('btnCancelDelete');
  const btnConfirmDelete = document.getElementById('btnConfirmDelete');

  let vehiculoAEliminar = null;
  let alertTimer = null;

  // Configurar año máximo dinámico en el input
  inputAnio.max = String(ANIO_MAX);

  /**
   * Formatea valores monetarios en dólares estadounidenses.
   */
  function formatearPrecio(valor) {
    return new Intl.NumberFormat('es-EC', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(Number(valor) || 0);
  }

  /**
   * Escapa caracteres HTML para evitar inyección al renderizar texto dinámico.
   */
  function escaparHtml(texto) {
    return String(texto ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Muestra una notificación temporal (éxito o error).
   */
  function mostrarAlerta(mensaje, tipo = 'success') {
    clearTimeout(alertTimer);
    alertBox.textContent = mensaje;
    alertBox.className = `alert alert-${tipo}`;
    alertTimer = setTimeout(() => {
      alertBox.classList.add('hidden');
    }, 5000);
  }

  /**
   * Limpia los mensajes de error de todos los campos del formulario.
   */
  function limpiarErroresFormulario() {
    const campos = [inputPlaca, inputMarca, inputModelo, inputAnio, inputColor, inputPrecio, inputEstado];
    campos.forEach((campo) => {
      campo.classList.remove('invalid');
      const errorSpan = document.getElementById(`error-${campo.id}`);
      if (errorSpan) errorSpan.textContent = '';
    });
  }

  function marcarError(campo, mensaje) {
    campo.classList.add('invalid');
    const errorSpan = document.getElementById(`error-${campo.id}`);
    if (errorSpan) errorSpan.textContent = mensaje;
  }

  /**
   * Validación en el Frontend antes de enviar la petición HTTP al Backend.
   */
  function validarFormulario() {
    limpiarErroresFormulario();
    let esValido = true;

    const placa = inputPlaca.value.trim().toUpperCase();
    const marca = inputMarca.value.trim();
    const modelo = inputModelo.value.trim();
    const anioStr = inputAnio.value.trim();
    const anio = Number(anioStr);
    const color = inputColor.value.trim();
    const precioStr = inputPrecio.value.trim();
    const precio = Number(precioStr);
    const estado = inputEstado.value;

    if (!placa) {
      marcarError(inputPlaca, 'La placa es obligatoria.');
      esValido = false;
    } else if (!PLACA_REGEX.test(placa)) {
      marcarError(inputPlaca, 'Formato inválido. Usa AAA-123 o AAA-1234 (ej. PBA-1234).');
      esValido = false;
    }

    if (!marca) {
      marcarError(inputMarca, 'La marca es obligatoria.');
      esValido = false;
    } else if (marca.length < 2) {
      marcarError(inputMarca, 'Mínimo 2 caracteres.');
      esValido = false;
    }

    if (!modelo) {
      marcarError(inputModelo, 'El modelo es obligatorio.');
      esValido = false;
    }

    if (!anioStr) {
      marcarError(inputAnio, 'El año es obligatorio.');
      esValido = false;
    } else if (!Number.isInteger(anio) || anio < ANIO_MIN || anio > ANIO_MAX) {
      marcarError(inputAnio, `Debe estar entre ${ANIO_MIN} y ${ANIO_MAX}.`);
      esValido = false;
    }

    if (!color) {
      marcarError(inputColor, 'El color es obligatorio.');
      esValido = false;
    } else if (color.length < 2) {
      marcarError(inputColor, 'Mínimo 2 caracteres.');
      esValido = false;
    }

    if (!precioStr) {
      marcarError(inputPrecio, 'El precio es obligatorio.');
      esValido = false;
    } else if (!Number.isFinite(precio) || precio <= 0) {
      marcarError(inputPrecio, 'Ingresa un precio mayor a 0.');
      esValido = false;
    }

    if (!ESTADOS_VALIDOS.includes(estado)) {
      marcarError(inputEstado, 'Selecciona un estado válido.');
      esValido = false;
    }

    return {
      esValido,
      datos: {
        placa,
        marca,
        modelo,
        anio,
        color,
        precio,
        estado,
      },
    };
  }

  /**
   * Restablece el formulario al modo de creación.
   */
  function resetearFormulario() {
    form.reset();
    inputId.value = '';
    limpiarErroresFormulario();
    formTitle.textContent = 'Registrar vehículo';
    editBadge.classList.add('hidden');
    btnSubmit.textContent = 'Guardar vehículo';
    btnCancelar.textContent = 'Limpiar';
  }

  /**
   * Verifica la conexión con el Backend.
   */
  async function verificarSaludApi() {
    try {
      const resp = await fetch(HEALTH_URL);
      if (!resp.ok) throw new Error('Estado no saludable');
      apiStatus.className = 'api-status online';
      apiStatusText.textContent = 'API conectada';
    } catch {
      apiStatus.className = 'api-status offline';
      apiStatusText.textContent = 'API sin conexión';
    }
  }

  /**
   * Actualiza los contadores superiores consultando el total sin filtros.
   */
  async function actualizarEstadisticas() {
    try {
      const resp = await fetch(API_URL);
      if (!resp.ok) return;
      const json = await resp.json();
      const lista = json.data || [];

      statTotal.textContent = String(lista.length);
      statDisponibles.textContent = String(lista.filter((v) => v.estado === 'Disponible').length);
      statVendidos.textContent = String(lista.filter((v) => v.estado === 'Vendido').length);
      statMantenimiento.textContent = String(
        lista.filter((v) => v.estado === 'En mantenimiento').length
      );
    } catch {
      // Silencioso; el listado principal informará si la API no responde
    }
  }

  function obtenerClaseEstado(estado) {
    if (estado === 'Disponible') return 'estado-disponible';
    if (estado === 'Vendido') return 'estado-vendido';
    return 'estado-mantenimiento';
  }

  /**
   * Renderiza las filas de la tabla de vehículos.
   */
  function renderizarTabla(vehiculos) {
    if (!vehiculos || vehiculos.length === 0) {
      vehiculosBody.innerHTML =
        '<tr><td colspan="8" class="empty-cell">No se encontraron vehículos registrados.</td></tr>';
      return;
    }

    vehiculosBody.innerHTML = vehiculos
      .map(
        (v) => `
        <tr>
          <td>#${v.id}</td>
          <td><span class="placa-tag">${escaparHtml(v.placa)}</span></td>
          <td>
            <span class="vehiculo-marca">${escaparHtml(v.marca)}</span>
            <span class="vehiculo-modelo">${escaparHtml(v.modelo)}</span>
          </td>
          <td>${v.anio}</td>
          <td>${escaparHtml(v.color)}</td>
          <td class="precio-cell">${formatearPrecio(v.precio)}</td>
          <td>
            <span class="estado-badge ${obtenerClaseEstado(v.estado)}">
              ${escaparHtml(v.estado)}
            </span>
          </td>
          <td class="col-actions">
            <div class="actions-group">
              <button type="button" class="btn btn-sm btn-edit" data-action="edit" data-id="${v.id}">
                Editar
              </button>
              <button type="button" class="btn btn-sm btn-delete" data-action="delete" data-id="${v.id}" data-label="${escaparHtml(v.placa)} (${escaparHtml(v.marca)} ${escaparHtml(v.modelo)})">
                Eliminar
              </button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  /**
   * GET /api/vehiculos - Obtiene y muestra la lista de vehículos.
   */
  async function cargarVehiculos() {
    try {
      const params = new URLSearchParams();
      if (filtroBuscar.value.trim()) params.set('buscar', filtroBuscar.value.trim());
      if (filtroEstado.value && filtroEstado.value !== 'Todos') {
        params.set('estado', filtroEstado.value);
      }

      const url = params.toString() ? `${API_URL}?${params.toString()}` : API_URL;
      const resp = await fetch(url);
      const json = await resp.json();

      if (!resp.ok) {
        throw new Error(json.mensaje || 'No se pudo obtener el listado de vehículos.');
      }

      renderizarTabla(json.data);
      actualizarEstadisticas();
    } catch (error) {
      vehiculosBody.innerHTML =
        '<tr><td colspan="8" class="empty-cell">Error al conectar con la API REST. Verifica que el servidor esté en ejecución.</td></tr>';
      mostrarAlerta(error.message || 'Error de conexión con el servidor.', 'error');
    }
  }

  /**
   * GET /api/vehiculos/:id - Carga un vehículo específico en el formulario para editarlo.
   */
  async function iniciarEdicion(id) {
    try {
      const resp = await fetch(`${API_URL}/${id}`);
      const json = await resp.json();

      if (!resp.ok) {
        throw new Error(json.mensaje || 'No se pudo cargar el vehículo seleccionado.');
      }

      const v = json.data;
      limpiarErroresFormulario();

      inputId.value = String(v.id);
      inputPlaca.value = v.placa;
      inputMarca.value = v.marca;
      inputModelo.value = v.modelo;
      inputAnio.value = String(v.anio);
      inputColor.value = v.color;
      inputPrecio.value = String(v.precio);
      inputEstado.value = v.estado;

      formTitle.textContent = `Editando vehículo #${v.id}`;
      editBadge.classList.remove('hidden');
      btnSubmit.textContent = 'Actualizar vehículo';
      btnCancelar.textContent = 'Cancelar edición';

      inputPlaca.focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      mostrarAlerta(error.message, 'error');
    }
  }

  /**
   * POST /api/vehiculos o PUT /api/vehiculos/:id
   */
  async function guardarVehiculo(event) {
    event.preventDefault();
    const { esValido, datos } = validarFormulario();
    if (!esValido) {
      mostrarAlerta('Corrige los campos resaltados antes de continuar.', 'error');
      return;
    }

    const id = inputId.value.trim();
    const esEdicion = Boolean(id);
    const url = esEdicion ? `${API_URL}/${id}` : API_URL;
    const method = esEdicion ? 'PUT' : 'POST';

    btnSubmit.disabled = true;

    try {
      const resp = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });

      const json = await resp.json();

      if (!resp.ok) {
        const detalle = Array.isArray(json.errores) ? ` ${json.errores.join(' ')}` : '';
        throw new Error((json.mensaje || 'Error al guardar el vehículo.') + detalle);
      }

      mostrarAlerta(json.mensaje || 'Operación realizada correctamente.', 'success');
      resetearFormulario();
      await cargarVehiculos();
    } catch (error) {
      mostrarAlerta(error.message, 'error');
    } finally {
      btnSubmit.disabled = false;
    }
  }

  /**
   * DELETE /api/vehiculos/:id
   */
  async function confirmarEliminacion() {
    if (!vehiculoAEliminar) return;

    btnConfirmDelete.disabled = true;
    try {
      const resp = await fetch(`${API_URL}/${vehiculoAEliminar.id}`, {
        method: 'DELETE',
      });
      const json = await resp.json();

      if (!resp.ok) {
        throw new Error(json.mensaje || 'No se pudo eliminar el vehículo.');
      }

      // Si el vehículo eliminado estaba abierto en edición, limpiar formulario
      if (inputId.value === String(vehiculoAEliminar.id)) {
        resetearFormulario();
      }

      mostrarAlerta(json.mensaje || 'Vehículo eliminado correctamente.', 'success');
      cerrarModalEliminar();
      await cargarVehiculos();
    } catch (error) {
      mostrarAlerta(error.message, 'error');
    } finally {
      btnConfirmDelete.disabled = false;
    }
  }

  function abrirModalEliminar(id, label) {
    vehiculoAEliminar = { id, label };
    modalMessage.textContent = `¿Deseas eliminar permanentemente el vehículo ${label}? Esta acción no se puede deshacer.`;
    deleteModal.classList.remove('hidden');
  }

  function cerrarModalEliminar() {
    vehiculoAEliminar = null;
    deleteModal.classList.add('hidden');
  }

  // Eventos de formulario y filtros
  form.addEventListener('submit', guardarVehiculo);
  btnCancelar.addEventListener('click', resetearFormulario);

  // Convertir placa a mayúsculas automáticamente mientras se escribe
  inputPlaca.addEventListener('input', () => {
    inputPlaca.value = inputPlaca.value.toUpperCase();
  });

  // Limpiar error individual al editar cada campo
  [inputPlaca, inputMarca, inputModelo, inputAnio, inputColor, inputPrecio, inputEstado].forEach(
    (campo) => {
      campo.addEventListener('input', () => {
        campo.classList.remove('invalid');
        const errorSpan = document.getElementById(`error-${campo.id}`);
        if (errorSpan) errorSpan.textContent = '';
      });
    }
  );

  let searchTimeout = null;
  filtroBuscar.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(cargarVehiculos, 220);
  });
  filtroEstado.addEventListener('change', cargarVehiculos);

  // Delegación de eventos para botones Editar y Eliminar en la tabla
  vehiculosBody.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;

    if (action === 'edit') {
      iniciarEdicion(id);
    } else if (action === 'delete') {
      abrirModalEliminar(id, btn.dataset.label || `#${id}`);
    }
  });

  btnCancelDelete.addEventListener('click', cerrarModalEliminar);
  btnConfirmDelete.addEventListener('click', confirmarEliminacion);
  deleteModal.addEventListener('click', (event) => {
    if (event.target === deleteModal) cerrarModalEliminar();
  });

  // Carga inicial
  verificarSaludApi();
  cargarVehiculos();
})();
