"use strict";

// Trazos de los iconos de la interfaz, en la cuadrícula de 24 unidades del prototipo.
const trazos = {
  usuarios: '<circle cx="9" cy="8" r="3"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v2"/>',
  auditoria: '<path d="M5 3h14v18H5zM8 8l1 1 2-2m2 1h3M8 14l1 1 2-2m2 1h3"/>',
  ajustes: '<path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h7m4 0h5"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>',
  carrito: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h3l2.6 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 7H6"/>',
  panel: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  caja: '<path d="m12 3 9 5v9l-9 5-9-5V8zM3 8l9 5 9-5M12 13v9M7.5 5.5l9 5"/>',
  inventario: '<path d="M2 21V7l10-5 10 5v14H2zM6 21V10h12v11M6 14h12M6 18h12"/>',
  reporte: '<path d="M6 2h8l5 5v15H6zM14 2v6h5M9 12h7M9 16h7"/>',
  salir: '<path d="M9 3H4v18h5M8 12h13m-5-5 5 5-5 5"/>',
  reset: '<path d="M3 12a9 9 0 0 1 15-7l3 3m0-5v5h-5M21 12a9 9 0 0 1-15 7l-3-3m0 5v-5h5"/>',
  buscar: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  editar: '<path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M16 4l4 4m-12 8 4-1L22 5l-4-4L8 11z"/>',
  mas: '<path d="M5 12h14M12 5v14"/>', cerrar: '<path d="m6 6 12 12M6 18 18 6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  dinero: '<path d="M12 2v20m5-17H9a3.5 3.5 0 0 0 0 7h6a3.5 3.5 0 0 1 0 7H6"/>',
  alerta: '<path d="M10.3 4 2.1 18a2 2 0 0 0 1.7 3h16.4a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0zM12 9v4m0 3h.01"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  quitar: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  recibo: '<path d="M4 3l3 2 2-2 3 2 3-2 2 2 3-2v18l-3-2-2 2-3-2-3 2-2-2-3 2zM8 9h8m-8 4h8"/>',
  descargar: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  bolsa: '<path d="M4 7h16v14H4zM4 7l3-5h10l3 5M8 10a4 4 0 0 0 8 0"/>',
  tendencia: '<path d="m2 17 7-7 5 5 8-10m-6 0h6v6"/>'
};
function icono(nombre) {
  return `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${trazos[nombre]}</svg>`;
}
const porId = id => document.getElementById(id);
const dinero = centavos => "$" + (centavos / 100).toFixed(2);
function fechaDia(fecha = new Date()) {
  return [fecha.getFullYear(), String(fecha.getMonth()+1).padStart(2,"0"), String(fecha.getDate()).padStart(2,"0")].join("-");
}
function cabecera(nombre, descripcion, accion = "") {
  return `<header class="encabezado"><div><h2>${nombre}</h2><p>${descripcion}</p></div>${accion}</header>`;
}
function tarjeta(nombre, contenido, descripcion = "") {
  return `<section class="tarjeta"><header><h3>${nombre}</h3>${descripcion ? "<p>"+descripcion+"</p>" : ""}</header><div class="contenido">${contenido}</div></section>`;
}
function indicadores(items) {
  return `<div class="indicadores n${items.length}">${items.map(([nombre, valor, imagen, clase, nota]) =>
    `<article class="tarjeta indicador"><header><h3>${nombre}</h3><span class="indicador-icono ${clase}">${icono(imagen)}</span></header>
     <div class="contenido"><div class="numero">${valor}</div>${nota ? "<small>"+nota+"</small>" : ""}</div></article>`).join("")}</div>`;
}
function tabla(titulos, filas) {
  return `<div class="tabla-scroll"><table><thead><tr>${titulos.map(t=>"<th scope='col'>"+t+"</th>").join("")}</tr></thead><tbody>${filas.map(fila=>"<tr>"+fila.map(celda=>"<td>"+celda+"</td>").join("")+"</tr>").join("")}</tbody></table></div>`;
}
function buscador(id, texto) {
  return `<div class="buscador">${icono("buscar")}<input type="search" id="${id}" placeholder="${texto}" aria-label="${texto}"></div>`;
}
let temporizadorAviso;
function avisar(mensaje, error = false) {
  const nodo = porId("aviso");
  nodo.hidden = false;
  nodo.textContent = mensaje;
  nodo.classList.toggle("fallo", error);
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { nodo.hidden = true; }, 4000);
}
