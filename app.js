// Las 4 ligas, definidas una sola vez. Para añadir o cambiar una (archivos, enlace de la
// federación...) solo hay que tocar aquí; index.html llama a cargarCategoria('<tipo>').
const CATEGORIAS = {
    senior:    { nombre: 'Senior Masculino',  subtitulo: 'Voleibol Senior Masculino',  archivoPartidos: 'partidos.json',          archivoClasificacion: 'clasificacion.json',          urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1825' },
    femenino:  { nombre: 'Juvenil Femenino',  subtitulo: 'Voleibol Juvenil Femenino',  archivoPartidos: 'partidos_femenino.json', archivoClasificacion: 'clasificacion_femenino.json', urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1812' },
    infantil:  { nombre: 'Infantil Femenino', subtitulo: 'Voleibol Infantil Femenino', archivoPartidos: 'partidos_infantil.json',  archivoClasificacion: 'clasificacion_infantil.json',  urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1850' },
    cadete:    { nombre: 'Cadete Femenino',   subtitulo: 'Voleibol Cadete Femenino',   archivoPartidos: 'partidos_cadete.json',    archivoClasificacion: 'clasificacion_cadete.json',    urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1801' }
};

let categoriaActual = { ...CATEGORIAS.senior, tipo: 'senior' };
let vistaActual = 'partidos'; // 'partidos', 'clasificacion' o 'metricas'

window.addEventListener('DOMContentLoaded', () => {
    cargarProximosPartidosGlobales();
    inicializarMenuCircular();
    document.querySelectorAll('.category-card').forEach(hacerAccesible);
});

function esPendiente(p) {
    const estado = p.estado ? p.estado.toLowerCase().trim() : '';
    return estado === 'pendiente' || estado === 'programado';
}

// Hace que un elemento clicable se pueda usar también con teclado (Tab + Enter/Espacio)
function hacerAccesible(el) {
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            el.click();
        }
    });
}

function parsearFecha(strFecha) {
    if (!strFecha || !strFecha.includes('/')) return null;
    const partes = strFecha.split('/');
    if (partes.length !== 3) return null;
    return new Date(`${partes[2]}-${partes[1]}-${partes[0]}`);
}

// El color de cada liga se define una sola vez, en style.css (variables --liga).
// Esta función lo lee de ahí; solo hace falta para las gráficas, que no usan CSS.
function obtenerColorHex() {
    const color = getComputedStyle(document.body).getPropertyValue('--liga').trim();
    return color || '#10b981';
}

// Inicialización de eventos del Menú Circular Flotante
function inicializarMenuCircular() {
    const menuWrapper = document.getElementById('circularMenuWrapper');
    const menuToggleBtn = document.getElementById('menuToggleBtn');
    const puedeHover = () => window.matchMedia('(hover: hover)').matches;

    menuToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Con ratón el menú ya se abrió al pasar por encima, así que el clic no debe cerrarlo.
        // Con el dedo o el teclado (e.detail === 0) el botón alterna abrir/cerrar.
        const conRaton = puedeHover() && e.detail > 0;
        establecerMenuAbierto(conRaton || !menuWrapper.classList.contains('active'));
    });

    // En ordenador el menú también se abre al pasar el ratón
    menuWrapper.addEventListener('mouseenter', () => { if (puedeHover()) establecerMenuAbierto(true); });
    menuWrapper.addEventListener('mouseleave', () => { if (puedeHover()) establecerMenuAbierto(false); });

    // Se cierra al pulsar fuera o con Escape
    document.addEventListener('click', (e) => {
        if (!menuWrapper.contains(e.target)) cerrarMenuCircular();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') cerrarMenuCircular();
    });
}

// Abre o cierra el menú: la clase "active" lo muestra y aria-expanded lo anuncia a lectores de pantalla
function establecerMenuAbierto(abierto) {
    document.getElementById('circularMenuWrapper').classList.toggle('active', abierto);
    const boton = document.getElementById('menuToggleBtn');
    boton.setAttribute('aria-expanded', abierto);
    // El icono pasa de hamburguesa a ✕ mientras el menú está abierto
    boton.querySelector('i').className = abierto ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
}

function cerrarMenuCircular() {
    establecerMenuAbierto(false);
}

// Selección de sección desde el menú circular
function seleccionarOpcionMenu(seccion) {
    cerrarMenuCircular();
    if (seccion === 'partidos') {
        vistaActual = 'partidos';
        renderizarVistaActual();
    } else if (seccion === 'clasificacion') {
        vistaActual = 'clasificacion';
        renderizarVistaActual();
    } else if (seccion === 'metricas') {
        cambiarAVistaMetricas();
    }
}

function actualizarEstadoMenuActivo() {
    // El color lo pone el CSS: el botón Menú y la sección activa usan el color de la liga
    document.querySelectorAll('.circular-option-btn').forEach(btn => {
        btn.classList.toggle('active-section', btn.getAttribute('data-section') === vistaActual);
    });
}

// Función para abrir Google Calendar directamente en una pestaña nueva con los datos del partido
function abrirGoogleCalendar(p, categoriaTexto) {
    if (!p.fecha) return;
    const partesFecha = p.fecha.split('/');
    if (partesFecha.length !== 3) return;

    const anio = partesFecha[2];
    const mes = partesFecha[1];
    const dia = partesFecha[0];

    let horaStr = "10:00";
    if (p.hora && p.hora.includes(':')) {
        horaStr = p.hora.trim();
    }
    const [h, m] = horaStr.split(':');
    
    const fechaInicio = new Date(anio, parseInt(mes) - 1, dia, parseInt(h), parseInt(m));
    const fechaFin = new Date(fechaInicio.getTime() + (2 * 60 * 60 * 1000)); // 2 horas de duración por defecto

    const formatearGCalDate = (date) => {
        return date.toISOString().replace(/-|:|\.\d\d\d/g, "");
    };

    const dStart = formatearGCalDate(fechaInicio);
    const dEnd = formatearGCalDate(fechaFin);

    const titulo = encodeURIComponent(`Voleibol: ${p.local} vs ${p.visitante} (${categoriaTexto})`);
    const descripcion = encodeURIComponent(`Partido de Liga - ${p.jornada}\nCondición: ${p.condicion}\nCategoría: ${categoriaTexto}`);
    const ubicacion = encodeURIComponent(p.ubicacion || 'Pab. Mun. Biar');

    const urlGCal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titulo}&dates=${dStart}/${dEnd}&details=${descripcion}&location=${ubicacion}`;
    
    window.open(urlGCal, '_blank');
}

async function cargarProximosPartidosGlobales() {
    const contenedorPreviews = document.getElementById('global-previews-container');
    contenedorPreviews.innerHTML = '';
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const tiempoHoy = hoy.getTime();

    for (const [tipo, eq] of Object.entries(CATEGORIAS)) {
        try {
            const res = await fetch(`${eq.archivoPartidos}?t=${Date.now()}`);
            if (!res.ok) continue;
            const partidos = await res.json();

            let proximoPartido = null;
            let menorDif = Infinity;

            partidos.forEach(p => {
                if (esPendiente(p)) {
                    const f = parsearFecha(p.fecha);
                    if (f) {
                        const tiempoPartido = f.getTime();
                        if (tiempoPartido >= tiempoHoy) {
                            const dif = tiempoPartido - tiempoHoy;
                            if (dif < menorDif) {
                                menorDif = dif;
                                proximoPartido = p;
                            }
                        }
                    } else if (!proximoPartido) {
                        proximoPartido = p;
                    }
                }
            });

            if (!proximoPartido) {
                proximoPartido = partidos.find(p => p.estado && p.estado.toLowerCase().trim() === 'pendiente');
            }

            if (proximoPartido) {
                const esCasa = proximoPartido.condicion === 'Casa';
                const rival = esCasa ? proximoPartido.visitante : proximoPartido.local;
                const iconoCond = esCasa ? '<i class="fa-solid fa-house"></i>' : '<i class="fa-solid fa-car"></i>';

                const cardMini = document.createElement('div');
                cardMini.className = `global-preview-card ${tipo}`;
                cardMini.onclick = () => cargarCategoria(tipo);
                cardMini.innerHTML = `
                    <div class="gp-info">
                        <span class="gp-team-name">${eq.nombre}</span>
                        <span class="gp-matchup">${iconoCond} vs ${rival}</span>
                    </div>
                    <div class="gp-meta">
                        <span class="gp-date">${proximoPartido.fecha}</span>
                        <span class="gp-time"><i class="fa-regular fa-clock"></i> ${proximoPartido.hora || 'Por definir'}</span>
                    </div>
                `;
                hacerAccesible(cardMini);
                contenedorPreviews.appendChild(cardMini);
            }
        } catch (e) {
            console.error(`Error cargando resumen para ${eq.nombre}:`, e);
        }
    }

    if (contenedorPreviews.children.length === 0) {
        contenedorPreviews.innerHTML = '<p style="text-align:center; color:var(--text-muted); font-size: 0.8rem;">No hay partidos pendientes próximamente.</p>';
    }
}

function volverAlSelector() {
    cerrarMenuCircular();
    document.getElementById('partidos-container').style.display = 'none';
    document.getElementById('clasificacion-container').style.display = 'none';
    document.getElementById('metrics-container').style.display = 'none';
    document.getElementById('selector-screen').style.display = 'flex';
    document.getElementById('bottom-nav-bar').style.display = 'none';
    document.getElementById('main-subtitle').innerText = '';
    delete document.body.dataset.liga; // la portada vuelve a los colores por defecto
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cargarCategoria(tipo) {
    categoriaActual = { ...CATEGORIAS[tipo], tipo };
    vistaActual = 'partidos';

    // Activa el color de la liga en todo el sitio (variables --liga de style.css)
    document.body.dataset.liga = tipo;

    document.getElementById('selector-screen').style.display = 'none';
    document.getElementById('bottom-nav-bar').style.display = 'flex';

    document.getElementById('fvbcv-link').href = categoriaActual.urlFvbcv;
    document.getElementById('main-subtitle').innerText = categoriaActual.subtitulo;

    renderizarVistaActual();
}

function cambiarAVistaMetricas() {
    vistaActual = 'metricas';
    document.getElementById('partidos-container').style.display = 'none';
    document.getElementById('clasificacion-container').style.display = 'none';
    actualizarEstadoMenuActivo();
    cargarVistaMetricas();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderizarVistaActual() {
    const contenedorPartidos = document.getElementById('partidos-container');
    const contenedorClasif = document.getElementById('clasificacion-container');
    const contenedorMetricas = document.getElementById('metrics-container');

    contenedorMetricas.style.display = 'none';
    actualizarEstadoMenuActivo();

    if (vistaActual === 'partidos') {
        contenedorClasif.style.display = 'none';
        contenedorPartidos.style.display = 'flex';
        cargarPartidos(categoriaActual.archivoPartidos);
    } else if (vistaActual === 'clasificacion') {
        contenedorPartidos.style.display = 'none';
        contenedorClasif.style.display = 'flex';
        contenedorClasif.innerHTML = '';
        cargarClasificacion(categoriaActual.archivoClasificacion);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function cargarPartidos(archivoJson) {
    const contenedor = document.getElementById('partidos-container');
    contenedor.innerHTML = '<p style="text-align:center; color:var(--text-muted); padding: 20px;">Cargando partidos...</p>';

    try {
        const respuesta = await fetch(`${archivoJson}?t=${Date.now()}`);
        const partidosGuardados = await respuesta.json();
        contenedor.innerHTML = '';

        const mapaPartidos = {};
        let maxJornada = 0;

        partidosGuardados.forEach(p => {
            const numJ = parseInt(p.jornada.replace(/\D/g, ''));
            if (numJ) {
                mapaPartidos[numJ] = p;
                if (numJ > maxJornada) maxJornada = numJ;
            }
        });

        const totalJornadas = maxJornada > 0 ? maxJornada : 26;
        let mejorCardParaScroll = null;
        let menorDiferenciaTiempo = Infinity;
        
        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);
        const tiempoHoy = hoy.getTime();

        for (let i = 1; i <= totalJornadas; i++) {
            const card = document.createElement('div');
            card.className = 'card';
            const p = mapaPartidos[i];

            if (!p) {
                card.className = 'card descanso-card';
                card.innerHTML = `
                    <span class="jornada-badge">JORNADA ${i}</span>
                    <div class="descanso-title"><i class="fa-solid fa-mug-hot"></i> DESCANSO</div>
                    <p style="font-size: 0.82rem; color: var(--text-muted);">Sin encuentro programado.</p>
                `;
            } else {
                const estadoClass = `status-${p.estado.toLowerCase().trim()}`;
                const esCasa = p.condicion === 'Casa';
                const iconoCondicion = esCasa ? '<i class="fa-solid fa-house"></i> Casa' : '<i class="fa-solid fa-car"></i> Fuera';
                const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.ubicacion)}`;

                let resLoc = '-';
                let resVis = '-';
                if (p.resultado && p.resultado.includes('-')) {
                    const partes = p.resultado.split('-');
                    resLoc = partes[0].trim();
                    resVis = partes[1].trim();
                }

                let parcialesHTML = '';
                if (p.parciales) {
                    const sets = p.parciales.split('/').map(s => s.trim()).filter(Boolean).join('  •  ');
                    parcialesHTML = `
                        <div class="parciales-container">
                            <span style="font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); font-weight: 700;"><i class="fa-solid fa-chart-simple"></i> Parciales por Set</span>
                            <span class="sets-text">${sets}</span>
                        </div>
                    `;
                }

                const esLocalBiarense = p.local.toUpperCase().includes('BIARENSE');
                const esVisBiarense = p.visitante.toUpperCase().includes('BIARENSE');

                card.innerHTML = `
                    <div class="card-header">
                        <span class="jornada-badge">${p.jornada}</span>
                        <span class="status-badge ${estadoClass}">${p.estado}</span>
                    </div>
                    <div class="match-info">
                        <div class="team-row">
                            <span class="team ${esLocalBiarense ? 'highlight' : ''}">${p.local}</span>
                            <span class="score-pill">${resLoc}</span>
                        </div>
                        <div class="team-row">
                            <span class="team ${esVisBiarense ? 'highlight' : ''}">${p.visitante}</span>
                            <span class="score-pill">${resVis}</span>
                        </div>
                    </div>
                    ${parcialesHTML}
                    <div class="details">
                        <div class="details-row">
                            <div class="detail-item"><i class="fa-regular fa-calendar"></i> <span>${p.fecha}</span></div>
                            <div class="detail-item"><i class="fa-regular fa-clock"></i> <span>${p.hora || 'Por definir'}</span></div>
                            <div class="detail-item"><span>${iconoCondicion}</span></div>
                        </div>
                        <div class="location-box">
                            <span style="font-size:0.78rem; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"><i class="fa-solid fa-location-dot"></i> <strong>Ubicación:</strong> ${p.ubicacion}</span>
                        </div>
                        <div class="actions-row">
                            <button class="calendar-btn" title="Añadir a Google Calendar">
                                <i class="fa-regular fa-calendar-plus"></i> <span style="font-size: 0.8rem;">Añadir al Calendario</span>
                            </button>
                            <a href="${mapsUrl}" target="_blank" class="calendar-btn maps-btn">
                                <i class="fa-solid fa-map-location-dot"></i> <span style="font-size: 0.8rem;">Maps</span>
                            </a>
                        </div>
                    </div>
                `;

                const btnCalendar = card.querySelector('.calendar-btn');
                if (btnCalendar) {
                    btnCalendar.onclick = () => abrirGoogleCalendar(p, categoriaActual.subtitulo);
                }

                if (esPendiente(p)) {
                    const fechaPartido = parsearFecha(p.fecha);
                    if (fechaPartido) {
                        const tiempoPartido = fechaPartido.getTime();
                        if (tiempoPartido >= tiempoHoy) {
                            const diferencia = tiempoPartido - tiempoHoy;
                            if (diferencia < menorDiferenciaTiempo) {
                                menorDiferenciaTiempo = diferencia;
                                if (mejorCardParaScroll) mejorCardParaScroll.classList.remove('next-match');
                                mejorCardParaScroll = card;
                                card.classList.add('next-match');
                            }
                        }
                    } else if (!mejorCardParaScroll) {
                        mejorCardParaScroll = card;
                        card.classList.add('next-match');
                    }
                }
            }
            contenedor.appendChild(card);
        }

        if (!mejorCardParaScroll) {
            const cardPendiente = contenedor.querySelector('.status-pendiente');
            if (cardPendiente) {
                mejorCardParaScroll = cardPendiente.closest('.card');
                if (mejorCardParaScroll) mejorCardParaScroll.classList.add('next-match');
            }
        }

        setTimeout(() => {
            if (mejorCardParaScroll) mejorCardParaScroll.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);

    } catch (error) {
        console.error('Error al cargar partidos:', error);
        contenedor.innerHTML = '<p style="text-align:center; color:#ef4444; padding:20px;">Error cargando los partidos.</p>';
    }
}

async function cargarClasificacion(archivoJson) {
    const contenedor = document.getElementById('clasificacion-container');
    contenedor.innerHTML = '<p style="text-align:center; color:var(--text-muted); padding: 20px;">Cargando clasificación...</p>';

    try {
        const respuesta = await fetch(`${archivoJson}?t=${Date.now()}`);
        if (!respuesta.ok) throw new Error("No hay datos de clasificación disponibles todavía.");
        const filas = await respuesta.json();

        let html = `
            <div class="table-responsive">
                <table class="standings-table">
                    <thead>
                        <tr>
                            <th>POS</th>
                            <th style="text-align: left;">EQUIPO</th>
                            <th>PJ</th>
                            <th>PTOS</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        filas.forEach(f => {
            const esBiarense = f.equipo.toUpperCase().includes('BIARENSE');
            const rowClass = esBiarense ? 'biarense-row' : '';
            html += `
                <tr class="${rowClass}">
                    <td><strong>${f.posicion}</strong></td>
                    <td style="text-align: left;">${f.equipo}</td>
                    <td>${f.pj}</td>
                    <td><strong>${f.ptos}</strong></td>
                </tr>
            `;
        });

        html += `
                    </tbody>
                </table>
            </div>
        `;
        contenedor.innerHTML = html;

    } catch (error) {
        console.error('Error al cargar clasificación:', error);
        contenedor.innerHTML = `
            <div class="card" style="text-align:center; padding: 30px;">
                <i class="fa-solid fa-triangle-exclamation" style="font-size: 2rem; color: #f59e0b; margin-bottom: 10px;"></i>
                <h3 style="font-size: 1rem; margin-bottom: 6px;">Clasificación no disponible</h3>
                <p style="font-size: 0.8rem; color: var(--text-muted);">Próximamente se generará automáticamente el archivo de clasificación desde los PDFs de la federación.</p>
            </div>
        `;
    }
}