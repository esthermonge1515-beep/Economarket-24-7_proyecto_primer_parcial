"use strict";

function resumirPeriodo(periodo) {
  const inicio = new Date();
  if (periodo === "semanal") inicio.setDate(inicio.getDate() - 7);
  if (periodo === "mensual") inicio.setMonth(inicio.getMonth() - 1);
  const desde = fechaDia(inicio);
  const hasta = fechaDia();
  const ventas = leerDatos().ventas.filter(v => {
    const fecha = fechaDia(new Date(v.fecha));
    return fecha >= desde && fecha <= hasta;
  });
  const dias = new Map();
  const productos = new Map();
  let total = 0;
  for (const v of ventas) {
    const fecha = fechaDia(new Date(v.fecha));
    const dia = dias.get(fecha) || {fecha, monto:0, ventas:0};
    dia.monto += v.total/100;
    dia.ventas++;
    dias.set(fecha,dia);
    total += v.total;
    for (const linea of v.lineas) {
      const item = productos.get(linea.codigo) || {producto:linea.nombre, cantidad:0, total:0};
      item.cantidad += linea.cantidad;
      item.total += linea.total/100;
      productos.set(linea.codigo,item);
    }
  }
  return { desde, hasta, ventas, total, promedio:ventas.length ? total/ventas.length : 0,
    dias:[...dias.values()].sort((a,b)=>a.fecha.localeCompare(b.fecha)),
    ranking:[...productos.values()].sort((a,b)=>b.cantidad-a.cantidad).slice(0,10) };
}

// Una escala por serie permite comparar montos y cantidades en el mismo gráfico.
function grafico(filas, campoEtiqueta, series, barras = false) {
  const ancho = 800, izquierda = 50, derecha = 748, arriba = 16, abajo = barras ? 180 : 235;
  const maximos = series.map(serie => Math.max(1,...filas.map(f=>Math.ceil(f[serie.campo]))));
  const posicionX = i => izquierda+(i+.5)*(derecha-izquierda)/filas.length;
  const posicionY = (v, max) => abajo-v/max*(abajo-arriba);
  let contenido = "";
  for (let i=0; i<=4; i++) {
    const y = posicionY(i/4,1);
    contenido += `<path d="M${izquierda} ${y}H${derecha}" stroke="#ddd" stroke-dasharray="3 3"/>`;
    maximos.forEach((max,indice) => {
      const x = indice ? derecha+6 : izquierda-6;
      contenido += `<text x="${x}" y="${y+4}" text-anchor="${indice ? "start" : "end"}">${Number((max*i/4).toFixed(2))}</text>`;
    });
  }
  filas.forEach((fila,i) => {
    const x = posicionX(i), y = abajo+18;
    if (barras || i % Math.ceil(filas.length / 7) === 0) contenido += `<text x="${x}" y="${y}" text-anchor="${barras ? "end" : "middle"}" transform="rotate(${barras ? -45 : 0} ${x} ${y})">${escapar(fila[campoEtiqueta])}</text>`;
  });
  series.forEach((serie, indice) => {
    const puntos = filas.map((f,i) => [posicionX(i),posicionY(f[serie.campo],maximos[indice])]);
    if (!barras) contenido += `<polyline points="${puntos.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${serie.color}" stroke-width="2"/>`;
    puntos.forEach(([x,y],i) => {
      const titulo = `<title>${escapar(filas[i][campoEtiqueta])} · ${serie.nombre}: ${Number(filas[i][serie.campo].toFixed(2))}</title>`;
      const w = Math.min(100,(derecha-izquierda)/filas.length*.8);
      contenido += barras ? `<rect x="${x-w/2}" y="${y}" width="${w}" height="${abajo-y}" fill="${serie.color}">${titulo}</rect>` :
        `<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="${serie.color}">${titulo}</circle>`;
    });
    contenido += `<text x="${ancho/2+(indice-(series.length-1)/2)*145}" y="294" text-anchor="middle" fill="${serie.color}">■ ${serie.nombre}</text>`;
  });
  return `<svg class="chart" role="img" aria-label="${series.map(s=>s.nombre).join(" y ")}" viewBox="0 0 800 300" font-size="14" fill="#666">${contenido}</svg>`;
}

function renderReportes() {
  let periodo = "diario";
  let tab = "graficos";
  const opciones = [["graficos","Gráficos"],["productos","Productos Más Vendidos"],["facturas","Detalle de Facturas"]];
  function pintar() {
    const r = resumirPeriodo(periodo);
    const fechas = '<div class="acciones"><select id="periodo" aria-label="Periodo" style="width:180px">'+
      ["diario","semanal","mensual"].map(p=>`<option value="${p}" ${p === periodo ? "selected" : ""}>${p[0].toUpperCase()+p.slice(1)}</option>`).join("")+
      '</select><button id="exportar" class="borde">'+icono("descargar")+'Exportar PDF</button></div>';
    let contenido;
    if (tab === "graficos") {
      contenido = tarjeta("Ventas por Día", r.dias.length ? grafico(r.dias,"fecha",[
        {campo:"monto",nombre:"Monto ($)",color:"#8b5cf6"},{campo:"ventas",nombre:"Núm. Ventas",color:"#3b82f6"}]) : '<p class="vacio">No hay datos para el periodo seleccionado</p>',
        "Evolución de ventas en el periodo seleccionado") +
        tarjeta("Top 10 Productos por Cantidad", r.ranking.length ? grafico(r.ranking,"producto",[{campo:"cantidad",nombre:"Cantidad Vendida",color:"#3b82f6"}],true) :
          '<p class="vacio">No hay datos para mostrar</p>',"Productos más vendidos por unidades");
    } else if (tab === "productos") {
      contenido = tarjeta("Productos Más Vendidos",tabla(["#","Producto","Cantidad Vendida","Total Vendido"],
        r.ranking.map((p,i)=>[i+1,escapar(p.producto),p.cantidad+" unidades",dinero(p.total*100)])),"Ranking de productos por cantidad y monto");
    } else {
      contenido = tarjeta("Detalle de Facturas",tabla(["ID Factura","Fecha","Hora","Items","Subtotal","IVA","Total"],
        r.ventas.map(v=>[escapar(v.numero),fechaDia(new Date(v.fecha)),new Date(v.fecha).toLocaleTimeString("es-EC"),v.lineas.length,
          dinero(v.base),dinero(v.iva),dinero(v.total)])),"Listado de todas las facturas del periodo");
    }
    porId("vista").innerHTML = cabecera("Reportes y Estadísticas","Análisis de ventas e inventario",fechas) +
      indicadores([["Total Ventas",dinero(r.total),"dinero","","Periodo "+periodo],["Número de Ventas",r.ventas.length,"bolsa","","Facturas emitidas"],
        ["Promedio por Venta",dinero(r.promedio),"tendencia","","Ticket promedio"]])+
      `<div class="pila"><nav class="tabs" aria-label="Vistas de reportes">${opciones.map(([id,nombre])=>
        `<button data-tab="${id}" aria-pressed="${id===tab}">${nombre}</button>`).join("")}</nav>${contenido}</div>`;
    porId("periodo").onchange = e => { periodo = e.target.value; pintar(); porId("periodo").focus(); };
    porId("vista").querySelector(".tabs").onclick = e => {
      if (e.target.dataset.tab) { tab = e.target.dataset.tab; pintar(); porId("vista").querySelector('[aria-pressed="true"]').focus(); }
    };
    porId("exportar").onclick = async evento => {
      const boton = evento.currentTarget;
      boton.disabled = true;
      try {
        await descargarReportePDF(periodo, r);
        avisar("Se inició la descarga del reporte en PDF.");
      } catch {
        avisar("No se pudo generar el PDF. Vuelve a pulsar Exportar PDF.", true);
      } finally {
        boton.disabled = false;
      }
    };
  }
  pintar();
}
