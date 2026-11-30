"use strict";

// Medidas en puntos. El contenido fluye entre los márgenes de una página A4.
async function prepararPDF(titulo, referencia) {
  const { PDFDocument, PageSizes, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  doc.setTitle(titulo + " · " + referencia);
  doc.setAuthor("Economarket 24/7");
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  const [ancho, alto] = PageSizes.A4;
  const margen = 42, pie = 54, util = ancho - 2 * margen;
  const tinta = rgb(.09,.09,.15), indigo = rgb(.29,.20,.81), gris = rgb(.33,.34,.39);
  const fondo = rgb(.94,.94,.99);
  let pagina, y;
  const pendientes = [];
  const codificables = new Set(normal.getCharacterSet());
  const contexto = document.createElement("canvas").getContext("2d");
  function esLatino(texto) {
    return Array.from(texto).every(c => codificables.has(c.codePointAt(0)));
  }
  function medir(texto, fuente, size) {
    if (esLatino(texto)) return fuente.widthOfTextAtSize(texto, size);
    contexto.font = (fuente === negrita ? "bold " : "") + size + "px sans-serif";
    return contexto.measureText(texto).width;
  }
  function escribir(texto, x, base, size = 10, fuente = normal, color = tinta) {
    if (esLatino(texto)) {
      pagina.drawText(texto, { x, y: base, size, font: fuente, color });
      return;
    }
    // Las fuentes estándar del PDF no contienen todos los alfabetos que admite el catálogo.
    const destino = pagina;
    const lienzo = document.createElement("canvas");
    const anchoTexto = Math.ceil(medir(texto, fuente, size)) + 2;
    const altoTexto = Math.ceil(size * 1.6);
    lienzo.width = anchoTexto * 3;
    lienzo.height = altoTexto * 3;
    const ctx = lienzo.getContext("2d");
    ctx.scale(3,3);
    ctx.font = (fuente === negrita ? "bold " : "") + size + "px sans-serif";
    ctx.fillStyle = "rgb(" + [color.red,color.green,color.blue].map(n => Math.round(n*255)).join(",") + ")";
    ctx.fillText(texto,0,size);
    pendientes.push(doc.embedPng(lienzo.toDataURL()).then(imagen => {
      destino.drawImage(imagen, { x, y: base + size - altoTexto, width: anchoTexto, height: altoTexto });
    }));
  }
  function nuevaPagina() {
    pagina = doc.addPage(PageSizes.A4);
    escribir("Economarket 24/7", margen, alto-48, 13, negrita, indigo);
    escribir(titulo, margen, alto-81, 22, negrita);
    escribir(referencia, margen, alto-101, 10, normal, gris);
    y = alto-130;
  }
  function espacio(puntos) {
    if (y-puntos < pie) nuevaPagina();
  }
  function seccion(texto) {
    espacio(72);
    escribir(texto, margen, y, 13, negrita, indigo);
    y -= 18;
  }
  function ajustar(texto, limite, size, fuente) {
    const lineas = [];
    let linea = "";
    for (const palabra of String(texto).normalize("NFC").trim().split(/\s+/)) {
      const candidata = linea ? linea+" "+palabra : palabra;
      if (medir(candidata,fuente,size) <= limite) { linea = candidata; continue; }
      if (linea) lineas.push(linea);
      linea = "";
      for (const letra of palabra) {
        if (linea && medir(linea+letra,fuente,size) > limite) { lineas.push(linea); linea = ""; }
        linea += letra;
      }
    }
    lineas.push(linea);
    return lineas;
  }
  function parrafo(texto) {
    for (const linea of ajustar(texto, util, 10, normal)) {
      espacio(16);
      escribir(linea, margen, y, 10);
      y -= 16;
    }
    y -= 4;
  }
  function tablaPDF(columnas, proporciones, filas) {
    const anchos = proporciones.map(p => util*p);
    function cabecera() {
      pagina.drawRectangle({ x:margen, y:y-14, width:util, height:20, color:fondo });
      let x = margen;
      columnas.forEach((etiqueta,i) => {
        escribir(etiqueta,x+5,y-7,9,negrita);
        x += anchos[i];
      });
      y -= 27;
    }
    espacio(50);
    cabecera();
    for (const fila of filas) {
      const celdas = fila.map((valor,i) => ajustar(valor, anchos[i]-10, 9, normal));
      const altoFila = Math.max(...celdas.map(c=>c.length));
      if (y - Math.min(altoFila * 13 + 7, alto-220) < pie) { nuevaPagina(); cabecera(); }
      for (let linea = 0; linea < altoFila; linea++) {
        if (y < pie+6) { nuevaPagina(); cabecera(); }
        let x = margen;
        celdas.forEach((celda,i) => {
          if (celda[linea]) escribir(celda[linea], x+5, y, 9);
          x += anchos[i];
        });
        y -= 13;
      }
      pagina.drawLine({start:{x:margen,y:y+4},end:{x:margen+util,y:y+4},thickness:.5,color:fondo});
      y -= 7;
    }
    y -= 14;
  }
  async function descargar(nombre) {
    const paginas = doc.getPages();
    paginas.forEach((p,i) => p.drawText("Página "+(i+1)+" de "+paginas.length, {
      x:margen,y:28,size:9,font:normal,color:gris
    }));
    await Promise.all(pendientes);
    const contenido = await doc.save();
    const url = URL.createObjectURL(new Blob([contenido],{type:"application/pdf"}));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  nuevaPagina();
  return { seccion, parrafo, tablaPDF, descargar };
}

async function descargarFacturaPDF(factura) {
  const pdf = await prepararPDF("Factura de venta",factura.numero);
  pdf.parrafo("Fecha de emisión: " + new Date(factura.fecha).toLocaleString("es-EC"));
  pdf.parrafo("Cliente: " + factura.cliente);
  pdf.parrafo("Atendido por: " + factura.empleado);
  pdf.seccion("Productos facturados");
  pdf.tablaPDF(["Producto / código","Cant.","P. unitario","Descuento","Subtotal"],
    [.45,.08,.15,.16,.16], factura.lineas.map(l => [
      l.nombre + " · " + l.codigo,l.cantidad,dinero(l.precio),dinero(l.descuento),dinero(l.base)
    ]));
  pdf.seccion("Resumen de la factura");
  pdf.tablaPDF(["Concepto","Importe"],[.74,.26],[
    ["Subtotal antes de descuentos",dinero(factura.bruto)],["Descuentos","-"+dinero(factura.descuento)],
    ["Subtotal con descuentos",dinero(factura.base)],[factura.ivaPorcentaje == null ? "IVA" : `IVA (${factura.ivaPorcentaje} %)`,dinero(factura.iva)],["Total",dinero(factura.total)]
  ]);
  await pdf.descargar(factura.numero+".pdf");
}

async function descargarReportePDF(periodo, reporte) {
  const hoy = fechaDia();
  const pdf = await prepararPDF("Reporte de ventas","Periodo "+periodo+" · "+reporte.desde+" al "+reporte.hasta);
  pdf.seccion("Resumen del periodo");
  pdf.tablaPDF(["Total de ventas","Facturas emitidas","Promedio por venta"],[.36,.30,.34],[
    [dinero(reporte.total),reporte.ventas.length,dinero(reporte.promedio)]
  ]);
  if (reporte.ventas.length) {
    pdf.seccion("Ventas por día");
    pdf.tablaPDF(["Fecha","Facturas","Importe"],[.45,.25,.30],
      reporte.dias.map(d => [d.fecha,d.ventas,dinero(d.monto*100)]));
    pdf.seccion("Productos más vendidos");
    pdf.tablaPDF(["Producto","Unidades","Total vendido"],[.55,.20,.25],
      reporte.ranking.map(p=>[p.producto,p.cantidad,dinero(p.total*100)]));
    pdf.seccion("Detalle de facturas");
    pdf.tablaPDF(["Factura","Fecha y hora","Subtotal","IVA","Total"],[.24,.31,.15,.14,.16],
      reporte.ventas.map(v=>[v.numero,new Date(v.fecha).toLocaleString("es-EC"),dinero(v.base),dinero(v.iva),dinero(v.total)]));
  } else {
    pdf.parrafo("No se registraron ventas en el periodo seleccionado.");
  }
  await pdf.descargar("reporte_"+periodo+"_"+hoy+".pdf");
}
