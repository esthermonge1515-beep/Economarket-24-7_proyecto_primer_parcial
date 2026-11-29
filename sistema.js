"use strict";

const modulos = [
  {id:"dashboard", nombre:"Dashboard", icono:"panel", abrir:renderDashboard},
  {id:"ventas", nombre:"Punto de Venta", icono:"carrito", abrir:renderVentas},
  {id:"productos", nombre:"Productos", icono:"caja", admin:true, abrir:renderProductos},
  {id:"inventario", nombre:"Inventario", icono:"inventario", abrir:renderInventario},
  {id:"reportes", nombre:"Reportes", icono:"reporte", admin:true, abrir:renderReportes},
  {id:"usuarios", nombre:"Usuarios", icono:"usuarios", admin:true, abrir:renderUsuarios},
  {id:"auditoria", nombre:"Auditoría", icono:"auditoria", admin:true, abrir:renderAuditoria},
  {id:"configuracion", nombre:"Configuración", icono:"ajustes", admin:true, abrir:renderConfiguracion}
];
let usuario;
let moduloActivo;
function menuMovil(abierto) {
  porId("lateral").classList.toggle("abierto",abierto);
  porId("sombra").hidden = !abierto;
  porId("menu").setAttribute("aria-expanded",String(abierto));
  porId("menu").setAttribute("aria-label",abierto ? "Cerrar menú" : "Abrir menú");
  porId("menu").innerHTML = icono(abierto ? "cerrar" : "menu");
}
function abrirModulo(id) {
  const permitidos = modulos.filter(m => !m.admin || usuario?.rol === "administrador");
  const modulo = permitidos.find(m => m.id === id) || modulos[0];
  moduloActivo = modulo.id;
  porId("modulos").innerHTML = permitidos.map(m => `<button data-modulo="${m.id}" ${m===modulo ? 'aria-current="page"' : 'class="fantasma"'}>${icono(m.icono)}${m.nombre}</button>`).join("");
  menuMovil(false);
  modulo.abrir();
  window.scrollTo(0,0);
}

function mostrarSesion() {
  const id = localStorage.getItem(CLAVE_SESION) || sessionStorage.getItem(CLAVE_SESION);
  const cuentas = leerDatos().usuarios;
  usuario = cuentas.find(c=>c.id===id && c.activo);
  if (usuario) localStorage.setItem(CLAVE_SESION,usuario.id);
  else localStorage.removeItem(CLAVE_SESION);
  sessionStorage.removeItem(CLAVE_SESION);
  porId("acceso").hidden = !!usuario;
  porId("sistema").hidden = !usuario;
  porId("aviso").hidden = true;
  if (porId("producto-dialog").open) porId("producto-dialog").close();
  if (porId("usuario-dialog").open) porId("usuario-dialog").close();
  if (!usuario) {
    const demo = usuariosIniciales();
    for (const boton of document.querySelectorAll("[data-cuenta]")) {
      const original = demo.find(c => c.id === boton.dataset.cuenta);
      boton.hidden = !cuentas.some(c => c.id === original.id && c.usuario === original.usuario && c.rol === original.rol &&
        c.activo && c.verificador === original.verificador);
    }
    document.querySelector(".credenciales").hidden = !document.querySelector("[data-cuenta]:not([hidden])");
    porId("vista").replaceChildren();
    porId("modulos").replaceChildren();
    window.scrollTo(0,0);
    return;
  }
  porId("persona").textContent = porId("nombre-lateral").textContent = usuario.nombre;
  porId("rol").textContent = usuario.rol;
  porId("turno").textContent = usuario.rol+" - "+usuario.turno;
  abrirModulo("dashboard");
}

function refrescarCuenta() {
  const cuenta = leerDatos().usuarios.find(c => c.id === localStorage.getItem(CLAVE_SESION) && c.activo);
  if (!usuario || JSON.stringify(cuenta) !== JSON.stringify(usuario)) mostrarSesion();
}

function renderDashboard() {
  const datos = leerDatos();
  const hoy = fechaDia();
  const ventas = datos.ventas.filter(v => fechaDia(new Date(v.fecha))===hoy);
  const bajos = datos.productos.filter(p=>p.stock<=p.minimo);
  const recientes = datos.ventas.slice(-5).reverse().map(v=>`<div class="reparto reciente"><div><b>${escapar(v.numero)}</b>
    <small class="secundario">${fechaDia(new Date(v.fecha))} ${new Date(v.fecha).toLocaleTimeString("es-EC")}</small></div><b>${dinero(v.total)}</b></div>`).join("");
  const reposiciones = bajos.slice(0,5).map(p=>`<div class="reparto reciente"><div><b>${escapar(p.nombre)}</b><small class="secundario">${escapar(p.categoria)}</small></div><b class="naranja">Stock: ${p.stock}</b></div>`).join("");
  porId("vista").innerHTML = cabecera("Dashboard","Resumen general del sistema") +
    indicadores([["Ventas Hoy",ventas.length,"carrito","circulo azul"],["Total Ventas Hoy",dinero(ventas.reduce((s,v)=>s+v.total,0)),"dinero","circulo verde"],
      ["Productos Activos",datos.productos.filter(p=>p.activo).length,"caja","circulo morado"],["Stock Bajo",bajos.length,"alerta","circulo naranja"]]) +
    `<div class="dos">${tarjeta("Ventas Recientes",recientes ? '<div class="pila">'+recientes+'</div>' : '<p class="silencio">No hay ventas recientes</p>',"Últimas transacciones realizadas")}
      ${tarjeta("Productos con Stock Bajo",reposiciones ? '<div class="pila">'+reposiciones+'</div>' : '<p class="silencio">Todos los productos tienen stock suficiente</p>',"Productos que necesitan reposición")}</div>`;
}

document.querySelectorAll("[data-icono]").forEach(nodo=>{ nodo.innerHTML=icono(nodo.dataset.icono); });
for (const boton of document.querySelectorAll("[data-cuenta]")) {
  boton.onclick = () => {
    const cuenta = CUENTAS.find(c => c.usuario === boton.dataset.cuenta);
    const form = porId("login-form");
    form.elements.usuario.value = cuenta.usuario;
    form.elements.clave.value = cuenta.clave;
    porId("login-error").hidden = true;
    form.querySelector("button").focus();
  };
}
porId("login-form").onsubmit = async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const error = porId("login-error");
  const boton = form.querySelector("button");
  if (boton.disabled) return;
  boton.disabled = true;
  try {
    const cuenta = await autenticar(form.elements.usuario.value,form.elements.clave.value);
    if (!cuenta) throw new Error("Usuario o contraseña incorrectos");
    error.hidden = true;
    localStorage.setItem(CLAVE_SESION,cuenta.id);
    form.reset();
    mostrarSesion();
  } catch (fallo) {
    error.textContent = fallo.message;
    error.hidden = false;
  } finally {
    boton.disabled = false;
  }
};
porId("salir").onclick = async () => {
  try {
    await modificarDatos(datos=>registrarEvento(datos,exigirCuenta(datos).usuario,"Cierre de sesión","Salida del sistema"));
  } finally {
    localStorage.removeItem(CLAVE_SESION);
    sessionStorage.removeItem(CLAVE_SESION);
    mostrarSesion();
  }
};
porId("reset").onclick = async () => {
  const form = porId("login-form");
  const cuenta = leerDatos().usuarios.find(c => c.usuario === form.elements.usuario.value.trim().toLowerCase() && c.activo && c.rol === "administrador");
  try {
    if (!cuenta || cuenta.verificador !== await verificarClave(form.elements.clave.value,cuenta.sal)) {
      throw new Error("Introduce las credenciales de un administrador activo para resetear el sistema.");
    }
    if (!window.confirm("¿Restablecer las cuentas y los datos de demostración? Se reemplazarán los datos actuales.")) return;
    await modificarDatos(datos => {
      if (!datos.usuarios.some(c=>c.id===cuenta.id && c.activo && c.rol==="administrador" && c.verificador===cuenta.verificador)) throw new Error("La cuenta cambió.");
      const auditoria = datos.auditoria;
      Object.assign(datos,crearDatos(),{auditoria});
      registrarEvento(datos,cuenta.usuario,"Sistema restablecido","Datos de demostración");
    });
    localStorage.removeItem(CLAVE_SESION);
    sessionStorage.removeItem(CLAVE_SESION);
    location.reload();
  } catch (error) { avisar(error.message,true); }
};
porId("modulos").onclick = evento => {
  const boton = evento.target.closest("[data-modulo]");
  if (boton && (boton.dataset.modulo !== moduloActivo || porId("lateral").classList.contains("abierto"))) abrirModulo(boton.dataset.modulo);
};
porId("menu").onclick = () => menuMovil(!porId("lateral").classList.contains("abierto"));
porId("sombra").onclick = () => menuMovil(false);
document.addEventListener("keydown",e => {
  if (e.key === "Escape" && porId("lateral").classList.contains("abierto")) { menuMovil(false); porId("menu").focus(); }
});
const barra = document.querySelector(".barra");
new ResizeObserver(()=>document.documentElement.style.setProperty("--alto-barra",barra.offsetHeight+"px")).observe(barra);
window.addEventListener("storage", e => {
  if (e.key === CLAVE_SESION || e.key === null) mostrarSesion();
  else if (e.key === CLAVE_DATOS) refrescarCuenta();
});
window.addEventListener("pageshow", e => { if (e.persisted) mostrarSesion(); });
mostrarSesion();
