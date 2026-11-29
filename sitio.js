"use strict";

function tarjeta(producto) {
  return `<article class="card"><p class="category">${escapar(producto.categoria)}</p>
    <h3>${escapar(producto.nombre)}</h3><p class="price">${moneda(producto.precio)}</p>
    <details name="productos"><summary>Ver detalles</summary>
      <p>Marca: ${escapar(producto.marca)}</p><p>Código: ${escapar(producto.codigo)}</p>
      <p>${producto.stock ? producto.stock + " unidades disponibles" : "Agotado"}</p>
      ${producto.descuento ? `<p>Descuento en caja: ${producto.descuento}%</p>` : ""}
    </details></article>`;
}

const catalogo = document.querySelector("#catalogo");
if (catalogo) {
  const buscar = document.querySelector("#buscar");
  const categoria = document.querySelector("#categoria");
  const resultados = document.querySelector("#resultados");
  const productos = leerDatos().productos.filter(p => p.activo);
  for (const nombre of [...new Set(productos.map(p => p.categoria))].sort((a, b) => a.localeCompare(b, "es"))) {
    categoria.add(new Option(nombre, nombre));
  }

  function filtrar() {
    const filtrados = productos.filter(p => coincide(p, buscar.value) && (!categoria.value || p.categoria === categoria.value));
    resultados.textContent = filtrados.length === 1 ? "1 producto" : filtrados.length + " productos";
    catalogo.innerHTML = filtrados.map(tarjeta).join("") || "<p>No hay productos para esta búsqueda.</p>";
  }

  buscar.addEventListener("input", filtrar);
  categoria.addEventListener("change", filtrar);
  filtrar();
}

const formulario = document.querySelector("#contacto");
if (formulario) {
  formulario.addEventListener("input", evento => {
    evento.target.setCustomValidity("");
    mostrarEstado(document.querySelector("#contacto-estado"), "");
  });
  formulario.addEventListener("submit", async evento => {
    evento.preventDefault();
    const campos = formulario.elements;
    for (const [campo, minimo] of [[campos.nombre, 2], [campos.mensaje, 10]]) {
      const valido = campo.value.trim().length >= minimo;
      campo.setCustomValidity(valido ? "" : "Escribe al menos " + minimo + " caracteres sin contar los espacios de los extremos.");
    }
    if (!formulario.reportValidity()) return;

    const estado = document.querySelector("#contacto-estado");
    try {
      await modificarDatos(datos => {
        datos.mensajes.push({
          nombre: campos.nombre.value.trim(), correo: campos.correo.value.trim(),
          mensaje: campos.mensaje.value.trim(), fecha: new Date().toISOString()
        });
      });
      formulario.reset();
      mostrarEstado(estado, "Tu mensaje quedó registrado en este navegador.");
    } catch {
      mostrarEstado(estado, "No se pudo guardar el mensaje. Revisa el almacenamiento del navegador.", true);
    }
  });
}
