"use strict";

function renderProductos() {
  const categorias = [...new Set(leerDatos().productos.map(p => p.categoria))];
  porId("vista").innerHTML = cabecera("Gestión de Productos", "Administrar catálogo de productos",
    `<button id="nuevo">${icono("mas")}Nuevo Producto</button>`) +
    tarjeta("Filtros", `<div class="dos">${buscador("buscar-producto", "Buscar productos...")}
      <select id="categoria" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>
      ${categorias.map(cat => `<option>${escapar(cat)}</option>`).join("")}</select></div>`) +
    tarjeta("Listado de Productos", '<div id="lista-productos"></div>', '<span id="cuenta-productos"></span>');
  porId("buscar-producto").oninput = listarProductos;
  porId("categoria").onchange = listarProductos;
  porId("nuevo").onclick = () => formularioProducto();
  porId("lista-productos").onclick = evento => {
    const boton = evento.target.closest("[data-editar]");
    if (boton) formularioProducto(leerDatos().productos.find(p => p.codigo === boton.dataset.editar));
  };
  listarProductos();
}

function listarProductos() {
  const categoria = porId("categoria").value;
  const filas = leerDatos().productos.filter(p => coincide(p, porId("buscar-producto").value) && (!categoria || p.categoria === categoria));
  porId("cuenta-productos").textContent = filas.length + " producto(s) encontrado(s)";
  porId("lista-productos").innerHTML = tabla(["Código","Nombre","Categoría","Marca","Precio","Stock","Descuento","Estado","Acciones"],
    filas.map(p => [`<code>${escapar(p.codigo)}</code>`, `<b>${escapar(p.nombre)}</b>`, escapar(p.categoria), escapar(p.marca), dinero(p.precio),
      `<span class="${p.stock < 50 ? "naranja" : ""}">${p.stock}</span>`, p.descuento + "%",
      `<span class="badge ${p.activo ? "" : "inactivo"}">${p.activo ? "activo" : "inactivo"}</span>`,
      `<button class="fantasma pequeno" data-editar="${escapar(p.codigo)}" aria-label="Editar ${escapar(p.nombre)}" title="Editar producto">${icono("editar")}</button>`]));
}

function formularioProducto(producto) {
  if (usuario?.rol !== "administrador") return;
  const dialogo = porId("producto-dialog");
  const titulo = producto ? "Editar Producto" : "Nuevo Producto";
  dialogo.innerHTML = `<header><h2 id="dialog-titulo">${titulo}</h2><p>${producto ? "Modificar información del producto" : "Agregar un nuevo producto al catálogo"}</p>
    <button type="button" class="fantasma cerrar" aria-label="Cerrar">${icono("cerrar")}</button></header>
    <form class="pila"><div class="dos"><label>Código de Producto *<input name="codigo" required ${producto ? "disabled" : ""}></label>
      <label>Nombre *<input name="nombre" required></label></div>
    <div class="dos"><label>Categoría *<input name="categoria" required></label><label>Marca *<input name="marca" required></label></div>
    <div class="tres"><label>Precio Unitario *<input type="number" name="precio" min="0" step=".01" required></label>
      <label>Stock Disponible *<input type="number" name="stock" min="0" step="1" required></label>
      <label>Descuento (%)<input type="number" name="descuento" min="0" max="100" step="0.01"></label></div>
    <div class="dos"><label>Fecha de Ingreso *<input type="date" name="ingreso" required></label>
      <label>Fecha de Vencimiento<input type="date" name="vencimiento"></label></div>
    <label>Estado<select name="estado"><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label>
    <p class="error" role="alert" hidden></p><div class="acciones"><button type="button" class="borde cancelar">Cancelar</button>
    <button>${producto ? "Actualizar" : "Guardar"} Producto</button></div></form>`;
  const form = dialogo.querySelector("form");
  const campos = form.elements;
  const valores = producto || { precio: 0, stock: 0, descuento: 0, ingreso: fechaDia(), activo: true };
  for (const campo of ["codigo","nombre","categoria","marca","stock","descuento","ingreso","vencimiento"]) campos[campo].value = valores[campo] ?? "";
  campos.precio.value = valores.precio / 100;
  campos.estado.value = valores.activo ? "activo" : "inactivo";
  dialogo.querySelector(".cerrar").onclick = dialogo.querySelector(".cancelar").onclick = () => dialogo.close();
  form.onsubmit = async evento => {
    evento.preventDefault();
    const guardar = form.querySelector("button:not([type])");
    guardar.disabled = true;
    try {
      await modificarDatos(datos => {
        const admin = exigirCuenta(datos,true);
        const codigo = campos.codigo.value.trim();
        const cambios = {
          codigo, nombre: campos.nombre.value.trim(), categoria: campos.categoria.value.trim(), marca: campos.marca.value.trim(),
          precio: Math.round(campos.precio.valueAsNumber * 100), stock: campos.stock.valueAsNumber,
          descuento: Number(campos.descuento.value), ingreso: campos.ingreso.value, vencimiento: campos.vencimiento.value,
          activo: campos.estado.value === "activo"
        };
        if (![codigo,cambios.nombre,cambios.categoria,cambios.marca].every(Boolean)) throw new Error("Completa los campos obligatorios.");
        const actual = datos.productos.find(p => p.codigo === codigo);
        if (producto) {
          if (!actual || JSON.stringify(actual) !== JSON.stringify(producto)) throw new Error("El producto cambió. Vuelve a abrirlo para editar la versión actual.");
          Object.assign(actual, cambios, { actualizado: fechaDia() });
        } else {
          if (actual) throw new Error("El código de producto ya existe");
          datos.productos.push({ ...cambios, minimo: 20, maximo: 500, ubicacion: "Sin asignar", actualizado: fechaDia() });
        }
        registrarEvento(datos,admin.usuario,producto ? "Producto editado" : "Producto creado",codigo+" · "+cambios.nombre);
      });
      dialogo.close();
      renderProductos();
      avisar(producto ? "Producto actualizado exitosamente" : "Producto agregado exitosamente");
    } catch (error) {
      const mensaje = form.querySelector('[role="alert"]');
      mensaje.textContent = error.message;
      mensaje.hidden = false;
    } finally { guardar.disabled = false; }
  };
  dialogo.showModal();
  (producto ? campos.nombre : campos.codigo).focus();
}

function estadoStock(p) {
  if (p.stock <= p.minimo) return "Crítico";
  return p.stock <= p.minimo * 1.5 ? "Bajo" : "Normal";
}

function renderInventario() {
  const productos = leerDatos().productos;
  const contar = estado => productos.filter(p => estadoStock(p) === estado).length;
  porId("vista").innerHTML = cabecera("Control de Inventario", "Monitorear niveles de stock y ubicaciones") +
    indicadores([["Stock Crítico", contar("Crítico"), "alerta", "rojo", "Productos con stock mínimo o menor"],
      ["Stock Bajo", contar("Bajo"), "caja", "naranja", "Productos próximos al mínimo"],
      ["Stock Normal", contar("Normal"), "ok", "verde", "Productos con stock suficiente"]]) +
    tarjeta("Búsqueda", buscador("buscar-inventario","Buscar por producto, código o ubicación...")) +
    tarjeta("Estado del Inventario", '<div id="lista-inventario"></div>', '<span id="cuenta-inventario"></span>');
  const buscar = porId("buscar-inventario");
  function listar() {
    const lista = productos.filter(p => coincide(p,buscar.value) || normalizar(p.ubicacion).includes(normalizar(buscar.value)));
    porId("cuenta-inventario").textContent = lista.length + " producto(s) en inventario";
    porId("lista-inventario").innerHTML = tabla(["Código","Producto","Stock Actual","Stock Mínimo","Stock Máximo","Nivel de Stock","Ubicación","Última Actualización","Estado"],
      lista.map(p => {
        const estado = estadoStock(p);
        const porcentaje = Math.round(100 * p.stock / p.maximo);
        return [`<code>${escapar(p.codigo)}</code>`, `<b>${escapar(p.nombre)}</b><p class="secundario">${escapar(p.categoria)}</p>`,
          `<span class="${estado === "Crítico" ? "rojo" : estado === "Bajo" ? "naranja" : ""}">${p.stock}</span>`,p.minimo,p.maximo,
          `<progress aria-label="Nivel de stock" value="${p.stock}" max="${p.maximo}"></progress><small>${porcentaje}% de capacidad</small>`,
          escapar(p.ubicacion), escapar(p.actualizado), `<span class="badge ${normalizar(estado)}">${estado}</span>`];
      }));
  }
  buscar.oninput = listar;
  listar();
}
