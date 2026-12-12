let categoriaActual = {
    archivoPartidos: '',
    archivoClasificacion: '',
    subtitulo: '',
    urlFvbcv: '',
    tipo: 'senior'
};
let vistaActual = 'partidos'; // 'partidos', 'clasificacion' o 'metricas'

window.addEventListener('DOMContentLoaded', () => {
    cargarProximosPartidosGlobales();
    inicializarMenuCircular();
    document.querySelectorAll('.category-card').forEach(hacerAccesible);
});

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

function obtenerClaseCategoria(archivo) {
    if (archivo.includes('femenino')) return 'categoria-femenino';
    if (archivo.includes('infantil')) return 'categoria-infantil';
    if (archivo.includes('cadete')) return 'categoria-cadete';
    return 'categoria-senior';
}

function obtenerColorHex(tipo) {
    switch (tipo) {
        case 'femenino': return '#ec4899'; // Rosa Juvenil
        case 'infantil': return '#8b5cf6'; // Morado Infantil
        case 'cadete': return '#f59e0b';   // Amarillo Cadete
        case 'senior': default: return '#10b981'; // Verde Senior
    }
}

// Inicialización de eventos del Menú Circular Flotante
function inicializarMenuCircular() {
    const menuWrapper = document.getElementById('circularMenuWrapper');
    const menuToggleBtn = document.getElementById('menuToggleBtn');
    const bottomNavBar = document.getElementById('bottom-nav-bar');

    if (menuToggleBtn && menuWrapper) {
        menuToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            menuWrapper.classList.toggle('active');
            if (bottomNavBar) bottomNavBar.classList.toggle('expanded', menuWrapper.classList.contains('active'));
        });

        menuWrapper.addEventListener('mouseenter', () => {
            if (window.matchMedia('(hover: hover)').matches) {
                menuWrapper.classList.add('active');
                if (bottomNavBar) bottomNavBar.classList.add('expanded');
            }
        });

        menuWrapper.addEventListener('mouseleave', () => {
            if (window.matchMedia('(hover: hover)').matches) {
                menuWrapper.classList.remove('active');
                if (bottomNavBar) bottomNavBar.classList.remove('expanded');
            }
        });

        document.addEventListener('click', (e) => {
            if (!menuWrapper.contains(e.target)) {
                cerrarMenuCircular();
            }
        });
    }
}

function cerrarMenuCircular() {
    const menuWrapper = document.getElementById('circularMenuWrapper');
    const bottomNavBar = document.getElementById('bottom-nav-bar');
    if (menuWrapper) {
        menuWrapper.classList.remove('active');
    }
    if (bottomNavBar) {
        bottomNavBar.classList.remove('expanded');
    }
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
    const colorHex = obtenerColorHex(categoriaActual.tipo);
    const menuToggleBtn = document.getElementById('menuToggleBtn');
    
    if (menuToggleBtn) {
        menuToggleBtn.style.backgroundColor = colorHex;
    }

    const botonesOpciones = document.querySelectorAll('.circular-option-btn');
    botonesOpciones.forEach(btn => {
        const seccionBtn = btn.getAttribute('data-section');
        if (seccionBtn === vistaActual) {
            btn.classList.add('active-section');
            btn.style.color = colorHex;
        } else {
            btn.classList.remove('active-section');
            btn.style.color = '#94a3b8';
        }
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
    const equipos = [
        { nombre: 'Senior Masculino', archivo: 'partidos.json', archivoClasif: 'clasificacion.json', subtitulo: 'Voleibol Senior Masculino', urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1825', tipo: 'senior' },
        { nombre: 'Juvenil Femenino', archivo: 'partidos_femenino.json', archivoClasif: 'clasificacion_femenino.json', subtitulo: 'Voleibol Juvenil Femenino', urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1812', tipo: 'femenino' },
        { nombre: 'Infantil Femenino', archivo: 'partidos_infantil.json', archivoClasif: 'clasificacion_infantil.json', subtitulo: 'Voleibol Infantil Femenino', urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1850', tipo: 'infantil' },
        { nombre: 'Cadete Femenino', archivo: 'partidos_cadete.json', archivoClasif: 'clasificacion_cadete.json', subtitulo: 'Voleibol Cadete Femenino', urlFvbcv: 'https://fvbcv.com/exportar_competiciones.php?idens=1801', tipo: 'cadete' }
    ];

    const contenedorPreviews = document.getElementById('global-previews-container');
    contenedorPreviews.innerHTML = '';
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const tiempoHoy = hoy.getTime();

    for (const eq of equipos) {
        try {
            const res = await fetch(`${eq.archivo}?t=${new Date().getTime()}`);
            if (!res.ok) continue;
            const partidos = await res.json();

            let proximoPartido = null;
            let menorDif = Infinity;

            partidos.forEach(p => {
                const estadoLimpio = p.estado ? p.estado.toLowerCase().trim() : '';
                if (estadoLimpio === 'pendiente' || estadoLimpio === 'programado') {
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

                let claseColorCard = '';
                if (eq.tipo === 'femenino') claseColorCard = 'femenino';
                else if (eq.tipo === 'infantil') claseColorCard = 'infantil';
                else if (eq.tipo === 'cadete') claseColorCard = 'cadete';

                const cardMini = document.createElement('div');
                cardMini.className = `global-preview-card ${claseColorCard}`;
                cardMini.onclick = () => cargarCategoria(eq.archivo, eq.archivoClasif, eq.subtitulo, eq.urlFvbcv, eq.tipo);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cargarCategoria(archivoJson, archivoClasif, subtituloTexto, urlFvbcv, tipoCategoria = 'senior') {
    categoriaActual = {
        archivoPartidos: archivoJson,
        archivoClasificacion: archivoClasif,
        subtitulo: subtituloTexto,
        urlFvbcv: urlFvbcv,
        tipo: tipoCategoria
    };
    vistaActual = 'partidos';

    document.getElementById('selector-screen').style.display = 'none';
    
    const navBar = document.getElementById('bottom-nav-bar');
    navBar.className = `bottom-nav-bar categoria-${tipoCategoria}`;
    navBar.style.display = 'flex';

    document.getElementById('fvbcv-link').href = urlFvbcv;
    document.getElementById('main-subtitle').innerText = subtituloTexto;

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
    
    const claseCat = obtenerClaseCategoria(archivoJson);
    const colorHex = obtenerColorHex(categoriaActual.tipo);

    try {
        const respuesta = await fetch(`${archivoJson}?t=${new Date().getTime()}`);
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
            card.className = `card ${claseCat}`;
            const p = mapaPartidos[i];

            if (!p) {
                card.className = `card descanso-card ${claseCat}`;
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
                            <span class="sets-text" style="color: ${colorHex}">${sets}</span>
                        </div>
                    `;
                }

                const esLocalBiarense = p.local.toUpperCase().includes('BIARENSE');
                const esVisBiarense = p.visitante.toUpperCase().includes('BIARENSE');

                card.innerHTML = `
                    <div class="card-header">
                        <span class="jornada-badge" style="color: ${colorHex}">${p.jornada}</span>
                        <span class="status-badge ${estadoClass}">${p.estado}</span>
                    </div>
                    <div class="match-info">
                        <div class="team-row">
                            <span class="team ${esLocalBiarense ? 'highlight' : ''}" style="${esLocalBiarense ? `color: ${colorHex};` : ''}">${p.local}</span>
                            <span class="score-pill">${resLoc}</span>
                        </div>
                        <div class="team-row">
                            <span class="team ${esVisBiarense ? 'highlight' : ''}" style="${esVisBiarense ? `color: ${colorHex};` : ''}">${p.visitante}</span>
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
                        <div class="location-box" style="background: ${colorHex}10; border: 1px solid ${colorHex}30; color: ${colorHex}; margin-bottom: 4px;">
                            <span style="font-size:0.78rem; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"><i class="fa-solid fa-location-dot" style="color: ${colorHex}"></i> <strong style="color: ${colorHex}">Ubicación:</strong> ${p.ubicacion}</span>
                        </div>
                        <div class="actions-row">
                            <button class="calendar-btn" title="Añadir a Google Calendar" style="color: ${colorHex}; border-color: ${colorHex}40;">
                                <i class="fa-regular fa-calendar-plus"></i> <span style="font-size: 0.8rem;">Añadir al Calendario</span>
                            </button>
                            <a href="${mapsUrl}" target="_blank" class="calendar-btn maps-btn" style="background: ${colorHex}; color: #fff; border-color: ${colorHex}; justify-content: center; text-decoration: none;">
                                <i class="fa-solid fa-map-location-dot"></i> <span style="font-size: 0.8rem;">Maps</span>
                            </a>
                        </div>
                    </div>
                `;

                const btnCalendar = card.querySelector('.calendar-btn');
                if (btnCalendar) {
                    btnCalendar.onclick = () => abrirGoogleCalendar(p, categoriaActual.subtitulo);
                }

                const estadoLimpio = p.estado ? p.estado.toLowerCase().trim() : '';
                if (estadoLimpio === 'pendiente' || estadoLimpio === 'programado') {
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
    
    const claseCat = obtenerClaseCategoria(archivoJson);
    const colorCat = obtenerColorHex(categoriaActual.tipo);

    try {
        const respuesta = await fetch(`${archivoJson}?t=${new Date().getTime()}`);
        if (!respuesta.ok) throw new Error("No hay datos de clasificación disponibles todavía.");
        const filas = await respuesta.json();

        let html = `
            <div class="table-responsive">
                <table class="standings-table ${claseCat}">
                    <thead>
                        <tr>
                            <th style="color: ${colorCat}; background: ${colorCat}20;">POS</th>
                            <th style="text-align: left; color: ${colorCat}; background: ${colorCat}20;">EQUIPO</th>
                            <th style="color: ${colorCat}; background: ${colorCat}20;">PJ</th>
                            <th style="color: ${colorCat}; background: ${colorCat}20;">PTOS</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        filas.forEach(f => {
            const esBiarense = f.equipo.toUpperCase().includes('BIARENSE');
            const rowClass = esBiarense ? 'biarense-row' : '';
            const estiloFila = esBiarense ? `style="background: ${colorCat}25; font-weight: 700; color: #fff;"` : '';
            html += `
                <tr class="${rowClass}" ${estiloFila}>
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