"use strict";

const rolesCuenta = ["administrador", "cajero"];
const formatoUsuario = /^[a-z0-9._-]{1,48}$/;

function registrarEvento(datos, actor, accion, detalle) {
  datos.auditoria.push({ fecha:new Date().toISOString(), actor, accion, detalle });
}

function exigirCuenta(datos, soloAdmin = false) {
  const id = localStorage.getItem(CLAVE_SESION);
  const cuenta = datos.usuarios.find(c => c.id === id && c.activo);
  if (!cuenta || usuario?.id !== id || (soloAdmin && cuenta.rol !== "administrador")) {
    throw new Error("La sesión ya no tiene permiso para esta operación.");
  }
  return cuenta;
}

function hexadecimal(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
}

async function verificarClave(clave, sal) {
  const llave = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
  const bytesSal = Uint8Array.from(sal.match(/../g), par => parseInt(par,16));
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2", salt:bytesSal, iterations:210000, hash:"SHA-256"}, llave, 256);
  return hexadecimal(new Uint8Array(bits));
}

async function autenticar(nombre, clave) {
  const login = nombre.trim().toLowerCase();
  const cuenta = leerDatos().usuarios.find(c => c.usuario === login && c.activo);
  const huella = cuenta && await verificarClave(clave, cuenta.sal);
  return modificarDatos(datos => {
    const actual = datos.usuarios.find(c => c.id === cuenta?.id && c.usuario === login && c.activo && c.verificador === huella);
    registrarEvento(datos, login || "Desconocido", actual ? "Inicio de sesión" : "Acceso rechazado", actual ? actual.rol : "Credenciales inválidas o cuenta inhabilitada");
    return actual;
  });
}

function renderAuditoria() {
  exigirCuenta(leerDatos(),true);
  porId("vista").innerHTML = cabecera("Auditoría","Consulta quién realizó cada operación y cuándo.") +
    tarjeta("Historial de actividad", '<div class="pila">'+buscador("filtro-auditoria","Buscar por usuario, acción o detalle...")+'<div id="eventos"></div></div>');
  const filtro = porId("filtro-auditoria");
  function listar() {
    const consulta = normalizar(filtro.value);
    const eventos = leerDatos().auditoria.filter(e => normalizar([e.actor,e.accion,e.detalle].join(" ")).includes(consulta)).reverse();
    porId("eventos").innerHTML = eventos.length ? tabla(["Fecha y hora","Usuario","Acción","Detalle"],
      eventos.map(e => [new Date(e.fecha).toLocaleString("es-EC"),escapar(e.actor),escapar(e.accion),escapar(e.detalle)])) :
      '<p class="silencio">No hay eventos para esta búsqueda.</p>';
  }
  filtro.oninput = listar;
  listar();
}

function renderUsuarios() {
  const datos = leerDatos();
  exigirCuenta(datos,true);
  const vista = porId("vista");
  vista.innerHTML = cabecera("Gestión de Usuarios","Administra las cuentas y sus permisos de acceso.",
    '<button id="crear-usuario">'+icono("mas")+'Nuevo Usuario</button>') +
    tarjeta("Usuarios del sistema",tabla(["Usuario","Nombre","Rol","Turno","Estado","Acciones"], datos.usuarios.map(c => [
      escapar(c.usuario),escapar(c.nombre),escapar(c.rol),escapar(c.turno),
      '<span class="badge '+(c.activo ? "" : "inactivo")+'">'+(c.activo ? "Activo" : "Inhabilitado")+'</span>',
      `<div class="acciones"><button class="borde pequeno" data-editar-cuenta="${escapar(c.id)}">Editar</button>
      <button class="borde pequeno" data-estado-cuenta="${escapar(c.id)}">${c.activo ? "Inhabilitar" : "Habilitar"}</button></div>`
    ])));
  porId("crear-usuario").onclick = () => editarCuenta();
  for (const boton of vista.querySelectorAll("[data-editar-cuenta]")) {
    boton.onclick = () => editarCuenta(datos.usuarios.find(c => c.id === boton.dataset.editarCuenta));
  }
  for (const boton of vista.querySelectorAll("[data-estado-cuenta]")) {
    const previa = datos.usuarios.find(c => c.id === boton.dataset.estadoCuenta);
    boton.onclick = async () => {
      boton.disabled = true;
      try {
        await modificarDatos(actual => {
          const admin = exigirCuenta(actual,true);
          const cuenta = actual.usuarios.find(c => c.id === previa.id);
          if (!cuenta || cuenta.activo !== previa.activo) throw new Error("La cuenta cambió. Actualiza la lista.");
          cuenta.activo = !previa.activo;
          comprobarAdministrador(actual);
          registrarEvento(actual,admin.usuario,cuenta.activo ? "Usuario habilitado" : "Usuario inhabilitado",cuenta.usuario);
        });
        refrescarCuenta();
        if (usuario?.rol === "administrador") renderUsuarios();
        avisar("Estado de la cuenta actualizado.");
      } catch (error) { boton.disabled = false; avisar(error.message,true); }
    };
  }
}

function comprobarAdministrador(datos) {
  if (!datos.usuarios.some(c => c.activo && c.rol === "administrador")) {
    throw new Error("El sistema necesita al menos un administrador activo.");
  }
}

function editarCuenta(previa) {
  const dialogo = porId("usuario-dialog");
  dialogo.innerHTML = `<header><h2 id="usuario-titulo">${previa ? "Editar Usuario" : "Nuevo Usuario"}</h2></header>
    <form class="pila"><label>Nombre completo<input name="nombre" maxlength="100" required></label>
    <label>Usuario<input name="usuario" maxlength="48" required autocomplete="off"></label>
    <div class="dos"><label>Rol<select name="rol"><option value="cajero">Cajero</option><option value="administrador">Administrador</option></select></label>
    <label>Turno<input name="turno" maxlength="60" required></label></div>
    <label>${previa ? "Nueva contraseña (opcional)" : "Contraseña"}<input name="clave" type="password" autocomplete="new-password" ${previa ? "" : "required"}></label>
    <p role="alert" class="error" hidden></p><div class="acciones"><button class="borde" type="button">Cancelar</button><button>Guardar Usuario</button></div></form>`;
  const form = dialogo.querySelector("form"), campos = form.elements;
  if (previa) for (const campo of ["nombre","usuario","turno","rol"]) campos[campo].value = previa[campo];
  else campos.turno.value = "Todo el día";
  form.querySelector('[type="button"]').onclick = () => dialogo.close();
  form.onsubmit = async e => {
    e.preventDefault();
    const guardar = form.querySelector("button:not([type])");
    guardar.disabled = true;
    try {
      const cambios = { nombre:campos.nombre.value.trim(), usuario:campos.usuario.value.trim().toLowerCase(),
        rol:campos.rol.value, turno:campos.turno.value.trim() };
      if (!cambios.nombre || !cambios.turno || !rolesCuenta.includes(cambios.rol)) throw new Error("Completa nombre, rol y turno.");
      if (!formatoUsuario.test(cambios.usuario)) throw new Error("Usa letras sin tildes, números, puntos o guiones en el usuario.");
      if (campos.clave.value) {
        cambios.sal = hexadecimal(crypto.getRandomValues(new Uint8Array(16)));
        cambios.verificador = await verificarClave(campos.clave.value,cambios.sal);
      }
      await modificarDatos(datos => {
        const admin = exigirCuenta(datos,true).usuario;
        if (datos.usuarios.some(c => c.usuario === cambios.usuario && c.id !== previa?.id)) throw new Error("Ese usuario ya existe.");
        if (previa) {
          const actual = datos.usuarios.find(c=>c.id === previa.id);
          if (JSON.stringify(actual) !== JSON.stringify(previa)) throw new Error("La cuenta cambió. Vuelve a abrirla.");
          Object.assign(actual,cambios);
        } else {
          datos.usuarios.push({id:crypto.randomUUID(), activo:true, ...cambios});
        }
        comprobarAdministrador(datos);
        registrarEvento(datos,admin,previa ? "Usuario editado" : "Usuario creado",cambios.usuario+" · "+cambios.rol);
      });
      dialogo.close();
      refrescarCuenta();
      if (usuario?.rol === "administrador") renderUsuarios();
      avisar("Usuario guardado.");
    } catch (error) {
      const mensaje = form.querySelector('[role="alert"]');
      mensaje.textContent = error.message;
      mensaje.hidden = false;
    } finally { guardar.disabled = false; }
  };
  dialogo.showModal();
  campos.nombre.focus();
}
