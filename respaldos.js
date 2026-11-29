"use strict";

function validarRespaldo(archivo) {
  if (archivo?.aplicacion !== "Economarket 24/7" || archivo.version !== 1) {
    throw new Error("Selecciona un respaldo JSON de Economarket compatible.");
  }
  const datos = archivo.datos;
  const texto = v => typeof v === "string";
  const numero = v => Number.isFinite(v) && v >= 0;
  const entero = v => Number.isSafeInteger(v) && v >= 0;
  const fecha = v => texto(v) && Number.isFinite(Date.parse(v));
  const campos = (obj, nombres, valida) => nombres.every(k => valida(obj[k]));
  function coleccion(nombre, valida) {
    if (!Array.isArray(datos?.[nombre]) || !datos[nombre].every(v=>v && typeof v === "object" && valida(v))) {
      throw new Error("El respaldo contiene datos inválidos en "+nombre+".");
    }
  }
  function unicos(lista, campo) {
    if (new Set(lista.map(v=>v[campo])).size !== lista.length) throw new Error("Hay identificadores duplicados en el respaldo.");
  }
  coleccion("productos", p => campos(p,["codigo","nombre","categoria","marca","ubicacion"],texto) &&
    p.codigo.trim() && p.nombre.trim() && campos(p,["precio","stock","minimo","maximo"],entero) && p.maximo > 0 &&
    numero(p.descuento) && p.descuento <= 100 && typeof p.activo === "boolean" &&
    fecha(p.ingreso) && fecha(p.actualizado) && (p.vencimiento === "" || fecha(p.vencimiento)));
  coleccion("usuarios", c => campos(c,["id","nombre","usuario","turno","sal","verificador"],texto) && c.id && c.nombre.trim() &&
    formatoUsuario.test(c.usuario) && rolesCuenta.includes(c.rol) && typeof c.activo === "boolean" &&
    /^[0-9a-f]{32}$/.test(c.sal) && /^[0-9a-f]{64}$/.test(c.verificador));
  const importes = ["bruto","descuento","base","iva","total"];
  coleccion("ventas", v => campos(v,["numero","cliente","empleado"],texto) && fecha(v.fecha) && campos(v,importes,numero) &&
    Array.isArray(v.lineas) && v.lineas.length && v.lineas.every(l => l && campos(l,["codigo","nombre"],texto) &&
      entero(l.cantidad) && l.cantidad > 0 && numero(l.precio) && campos(l,importes,numero)));
  coleccion("mensajes", m => campos(m,["nombre","correo","mensaje"],texto) && fecha(m.fecha));
  coleccion("auditoria", a => campos(a,["actor","accion","detalle"],texto) && fecha(a.fecha));
  unicos(datos.usuarios,"id");
  unicos(datos.usuarios,"usuario");
  unicos(datos.productos,"codigo");
  unicos(datos.ventas,"numero");
  comprobarAdministrador(datos);
  return datos;
}

function renderConfiguracion() {
  exigirCuenta(leerDatos(),true);
  porId("vista").innerHTML = cabecera("Configuración","Respaldo y recuperación de datos del sistema.") +
    tarjeta("Respaldo de datos",'<button id="crear-respaldo">'+icono("descargar")+'Descargar respaldo JSON</button>',
      "Incluye productos, inventario, facturas, usuarios, mensajes e historial de auditoría.") +
    tarjeta("Recuperación de datos",`<div class="pila"><label>Archivo de respaldo<input type="file" id="archivo-respaldo" accept=".json,application/json"></label>
      <p id="resumen-respaldo" role="status" class="secundario">Selecciona un archivo para revisar su contenido.</p>
      <button id="restaurar" disabled>Confirmar y restaurar datos</button></div>`,
      "La restauración reemplaza los datos actuales, conserva el historial de auditoría y cierra las sesiones abiertas.");
  porId("crear-respaldo").onclick = async e => {
    const boton = e.currentTarget;
    boton.disabled = true;
    try {
      const copia = await modificarDatos(datos => {
        const admin = exigirCuenta(datos,true);
        registrarEvento(datos,admin.usuario,"Respaldo generado","Copia completa en JSON");
        return {aplicacion:"Economarket 24/7",version:1,fecha:new Date().toISOString(),datos};
      });
      const url = URL.createObjectURL(new Blob([JSON.stringify(copia,null,2)],{type:"application/json"}));
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = "economarket-respaldo-"+copia.fecha.replace(/[:.]/g,"-")+".json";
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      avisar("Se inició la descarga del respaldo.");
    } catch (error) { avisar(error.message,true); }
    finally { boton.disabled = false; }
  };
  const entrada = porId("archivo-respaldo"), resumen = porId("resumen-respaldo"), restaurar = porId("restaurar");
  let respaldo;
  entrada.onchange = async () => {
    const archivo = entrada.files[0];
    respaldo = null;
    restaurar.disabled = true;
    resumen.textContent = archivo ? "Revisando respaldo…" : "Selecciona un archivo.";
    if (!archivo) return;
    try {
      const contenido = validarRespaldo(JSON.parse(await archivo.text()));
      if (entrada.files[0] !== archivo) return;
      respaldo = contenido;
      resumen.textContent = archivo.name+" · "+respaldo.productos.length+" productos · "+respaldo.ventas.length+" facturas · "+
        respaldo.usuarios.length+" usuarios · "+respaldo.mensajes.length+" mensajes · "+respaldo.auditoria.length+" eventos.";
      restaurar.disabled = false;
    } catch (error) {
      if (entrada.files[0] === archivo) resumen.textContent = error instanceof SyntaxError ? "El archivo no es un JSON válido." : error.message;
    }
  };
  restaurar.onclick = async () => {
    if (!respaldo) return;
    entrada.disabled = restaurar.disabled = true;
    try {
      await modificarDatos(datos => {
        const admin = exigirCuenta(datos,true);
        const eventos = new Map();
        for (const evento of [...datos.auditoria,...respaldo.auditoria]) {
          eventos.set(JSON.stringify([evento.fecha,evento.actor,evento.accion,evento.detalle]),evento);
        }
        for (const campo of ["productos","ventas","usuarios","mensajes"]) datos[campo] = respaldo[campo];
        datos.auditoria = [...eventos.values()].sort((a,b)=>Date.parse(a.fecha)-Date.parse(b.fecha));
        registrarEvento(datos,admin.usuario,"Respaldo restaurado",entrada.files[0].name);
      });
      localStorage.removeItem(CLAVE_SESION);
      sessionStorage.removeItem(CLAVE_SESION);
      mostrarSesion();
      avisar("Respaldo restaurado. Inicia sesión con una cuenta del respaldo.");
    } catch (error) {
      entrada.disabled = restaurar.disabled = false;
      avisar(error.message,true);
    }
  };
}
