"use strict";

function renderVentas() {
  const carrito = new Map();
  const vista = porId("vista");
  vista.innerHTML = cabecera("Punto de Venta","Registrar nueva venta y generar factura") +
    `<div class="venta"><div class="pila">${tarjeta("Buscar Productos",buscador("buscar-venta","Buscar por nombre, código o categoría...") + '<div id="resultados-venta"></div>')}
      ${tarjeta("Carrito de Compras",'<div id="carrito"></div>')}</div>
      <div class="pila">${tarjeta("Cliente",`<select id="cliente" aria-label="Cliente">${CLIENTES.map(c => "<option>"+escapar(c)+"</option>").join("")}</select>`)}
      ${tarjeta("Resumen de Venta",`<div id="totales" class="suma"></div><button class="ancho facturar" id="facturar">${icono("recibo")}Generar Factura</button>
        <button type="button" class="borde ancho reset" id="descargar-factura" hidden>${icono("descargar")}Descargar última factura PDF</button>`)}</div></div>`;
  const buscar = porId("buscar-venta");
  const resultados = porId("resultados-venta");
  const cesta = porId("carrito");
  const facturar = porId("facturar");
  const descargar = porId("descargar-factura");
  let ultimaFactura;
  async function descargarUltimaFactura() {
    descargar.disabled = true;
    try {
      await descargarFacturaPDF(ultimaFactura);
      avisar("Se inició la descarga de la factura " + ultimaFactura.numero + ".");
    } catch {
      avisar("La venta está registrada. Pulsa Descargar última factura PDF para reintentar.", true);
    } finally {
      descargar.disabled = false;
    }
  }
  descargar.onclick = descargarUltimaFactura;

  function buscarProductos() {
    const termino = normalizar(buscar.value);
    const lista = termino ? leerDatos().productos.filter(p => p.activo && (coincide(p,termino) || normalizar(p.categoria).includes(termino))) : [];
    resultados.innerHTML = lista.map(p => `<button class="resultado" data-codigo="${escapar(p.codigo)}">
      <span>${escapar(p.nombre)}<small>${escapar(p.codigo)} - ${escapar(p.categoria)}</small></span>
      <span>${dinero(p.precio)}<small>Stock: ${p.stock}</small></span></button>`).join("");
  }
  function mostrarTotales() {
    const suma = sumarVenta([...carrito.values()]);
    porId("totales").innerHTML = `<p class="reparto"><span class="secundario">Subtotal:</span><b>${dinero(suma.base)}</b></p>
      <p class="reparto"><span class="secundario">Descuentos:</span><b class="verde">-${dinero(suma.descuento)}</b></p>
      <p class="reparto"><span class="secundario">IVA (${IVA_PORCENTAJE}%):</span><b>${dinero(suma.iva)}</b></p>
      <hr><p class="reparto"><span>Total:</span><strong>${dinero(suma.total)}</strong></p>`;
    facturar.disabled = carrito.size === 0;
  }
  function mostrarCarrito() {
    cesta.innerHTML = carrito.size ? tabla(["Producto","Precio","Cantidad","Desc.","Subtotal",""],
      [...carrito.values()].map(({producto:p,cantidad}) => [`<b>${escapar(p.nombre)}</b><p class="secundario">${escapar(p.codigo)}</p>`,
        dinero(p.precio),`<input aria-label="Cantidad de ${escapar(p.nombre)}" class="cantidad" type="number" min="1" max="${p.stock}" step="1" data-cantidad="${escapar(p.codigo)}" value="${cantidad}">`,
        p.descuento+"%",dinero(calcularLinea(p,cantidad).base),`<button class="fantasma pequeno" data-quitar="${escapar(p.codigo)}" aria-label="Quitar ${escapar(p.nombre)}"><span class="rojo">${icono("quitar")}</span></button>`])) :
      '<div class="vacio">'+icono("carrito")+"<p>El carrito está vacío</p></div>";
    mostrarTotales();
  }
  buscar.oninput = buscarProductos;
  resultados.onclick = evento => {
    const codigo = evento.target.closest("[data-codigo]")?.dataset.codigo;
    if (!codigo) return;
    const producto = leerDatos().productos.find(p => p.activo && p.codigo === codigo);
    const cantidad = (carrito.get(codigo)?.cantidad || 0) + 1;
    if (!producto || cantidad > producto.stock) return avisar("No hay suficiente stock disponible",true);
    carrito.set(codigo, {producto,cantidad});
    buscar.value = "";
    resultados.replaceChildren();
    mostrarCarrito();
    buscar.focus();
  };
  cesta.onclick = evento => {
    const boton = evento.target.closest("[data-quitar]");
    if (boton) { carrito.delete(boton.dataset.quitar); mostrarCarrito(); }
  };
  cesta.oninput = evento => {
    const campo = evento.target;
    if (!campo.matches("[data-cantidad]")) return;
    const item = carrito.get(campo.dataset.cantidad);
    const n = campo.valueAsNumber;
    if (!Number.isInteger(n) || n < 1 || n > item.producto.stock) {
      facturar.disabled = true;
      campo.reportValidity();
      return;
    }
    item.cantidad = n;
    campo.closest("tr").cells[4].textContent = dinero(calcularLinea(item.producto,n).base);
    mostrarTotales();
    if (cesta.querySelector("input:invalid") || [...cesta.querySelectorAll("input")].some(i=>!i.value)) facturar.disabled = true;
  };
  cesta.onchange = evento => {
    const campo = evento.target;
    if (campo.matches("[data-cantidad]") && (!campo.value || !campo.validity.valid)) {
      avisar("Cantidad inválida o superior al stock disponible",true);
      mostrarCarrito();
    }
  };
  facturar.onclick = async () => {
    if (facturar.disabled || !carrito.size) return;
    facturar.disabled = true;
    const cliente = porId("cliente").value;
    try {
      ultimaFactura = await modificarDatos(datos => {
        const cuenta = exigirCuenta(datos);
        const items = [...carrito.values()];
        for (const {producto,cantidad} of items) {
          const actual = datos.productos.find(p => p.codigo === producto.codigo);
          if (!actual?.activo || actual.stock < cantidad || actual.precio !== producto.precio || actual.descuento !== producto.descuento) {
            throw new Error("Cambió el precio o el stock de " + producto.nombre + ". Quita el producto y vuelve a buscarlo.");
          }
          actual.stock -= cantidad;
          actual.actualizado = fechaDia();
        }
        const fecha = new Date();
        const factura = { numero: "FAC"+fecha.getTime(), fecha: fecha.toISOString(), cliente, empleado: cuenta.nombre, ...sumarVenta(items) };
        datos.ventas.push(factura);
        registrarEvento(datos,cuenta.usuario,"Factura generada",factura.numero+" · "+dinero(factura.total));
        return factura;
      });
      carrito.clear();
      porId("cliente").selectedIndex = 0;
      mostrarCarrito();
      descargar.hidden = false;
      await descargarUltimaFactura();
    } catch (error) { avisar(error.message,true); facturar.disabled = false; }
  };
  mostrarCarrito();
}

const IVA_PORCENTAJE = 16;

function calcularLinea(producto, cantidad) {
  const bruto = producto.precio * cantidad;
  const tasaDescuento = Math.round(producto.descuento * 100);
  const descuento = Math.round(bruto * tasaDescuento / 10000);
  const base = bruto - descuento;
  const iva = Math.round(base * IVA_PORCENTAJE / 100);
  return { codigo:producto.codigo, nombre:producto.nombre, precio:producto.precio, cantidad, bruto, descuento, base, iva, total:base+iva };
}

function sumarVenta(items) {
  const lineas = items.map(({producto,cantidad}) => calcularLinea(producto,cantidad));
  const suma = { bruto:0, descuento:0, base:0, iva:0, total:0 };
  for (const linea of lineas) for (const campo of Object.keys(suma)) suma[campo] += linea[campo];
  return { ...suma, lineas, ivaPorcentaje: IVA_PORCENTAJE };
}
