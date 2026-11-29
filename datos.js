"use strict";

const CLAVE_DATOS = "economarket24-datos-v1";
const CLAVE_SESION = "economarket24-sesion-v1";
const CUENTAS = [
  { usuario: "admin", clave: "admin123", nombre: "Admin Sistema", rol: "administrador" },
  { usuario: "cajero1", clave: "cajero123", nombre: "Esther González", rol: "cajero" },
  { usuario: "cajero2", clave: "cajero123", nombre: "Carlos Ramírez", rol: "cajero" }
];
const CLIENTES = ["Consumidor Final", "Juan Pérez", "Ana Martínez"];

function usuariosIniciales() {
  // Verificadores PBKDF2 de las tres cuentas de demostración.
  const credenciales = [
    ["64824dd34bc89aca00bb4883dafc1eb7","dc7a7a8ee636eab97b0fd6b7a95ad6ed1994c86398a58b475188cf9c64e7df03"],
    ["298ed82cab2c04068a885705a4405f91","eb4510a89e0c7ccd86e946601c6b73987df9f60ae232980762995163d46c6723"],
    ["74d98776db3b7d0f558ad88c20dc2fda","596defaeef7e5a2b76d7f3d73b71a28559db85e5cd8d67f09b492c82380f5122"]
  ];
  return CUENTAS.map(({usuario,nombre,rol},i) => ({
    id:usuario,usuario,nombre,rol,activo:true,turno:["Todo el día","Mañana","Tarde"][i],
    sal:credenciales[i][0], verificador:credenciales[i][1]
  }));
}

function crearDatos() {
  const ingresos = ["01-15", "02-01", "01-20", "01-10", "01-25", "01-18", "02-01", "01-28", "02-02", "01-22"];
  const vencimientos = ["2026-06-15", "2026-02-10", "2026-03-01", "", "", "2027-01-18", "", "", "2026-02-15", ""];
  const productos = [
    ["Coca Cola 2L", "Bebidas", "Coca Cola", 250, 150, 0],
    ["Pan Blanco", "Panadería", "Supán", 120, 80, 0],
    ["Leche Entera 1L", "Lácteos", "La Lechera", 180, 200, 0],
    ["Arroz 1kg", "Granos", "Arroz Rico", 150, 300, 5],
    ["Aceite Vegetal 1L", "Aceites", "Girasol", 320, 120, 0],
    ["Atún Enlatado", "Enlatados", "Van Camps", 180, 250, 0],
    ["Papel Higiénico 4 rollos", "Higiene", "Scott", 280, 180, 0],
    ["Jabón de Tocador", "Higiene", "Protex", 90, 400, 10],
    ["Huevos x12", "Lácteos", "Granja Feliz", 350, 90, 0],
    ["Detergente 1kg", "Limpieza", "Deja", 450, 100, 0]
  ].map(([nombre, categoria, marca, precio, stock, descuento], indice) => ({
    codigo: "PROD" + String(indice + 1).padStart(3, "0"),
    nombre, categoria, marca, precio, stock, descuento, activo: true, minimo: 20,
    ingreso: "2026-" + ingresos[indice], vencimiento: vencimientos[indice],
    actualizado: new Date().toLocaleDateString("sv-SE"), maximo: 500,
    ubicacion: "Pasillo " + (Math.floor(indice / 3) + 1) + ", Estante " + (indice % 3 + 1)
  }));
  return { productos, ventas: [], mensajes: [], usuarios:usuariosIniciales(), auditoria:[] };
}

function leerDatos() {
  const guardado = localStorage.getItem(CLAVE_DATOS);
  if (!guardado) return crearDatos();
  const datos = JSON.parse(guardado);
  datos.usuarios ??= usuariosIniciales();
  datos.auditoria ??= [];
  const iniciales = crearDatos().productos;
  for (const p of datos.productos) {
    const inicial = iniciales.find(item => item.codigo === p.codigo);
    p.ingreso ??= inicial?.ingreso ?? new Date().toLocaleDateString("sv-SE");
    p.vencimiento ??= inicial?.vencimiento ?? "";
    p.maximo ??= 500;
    p.actualizado ??= p.ingreso;
  }
  return datos;
}

function guardarDatos(datos) {
  localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
}

const formatoUSD = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });
function moneda(centavos) {
  return formatoUSD.format(centavos / 100);
}

function escapar(valor) {
  return String(valor).replace(/[&<>"']/g, caracter => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[caracter]);
}

function mostrarEstado(elemento, mensaje, error = false) {
  elemento.textContent = mensaje;
  elemento.classList.toggle("error", error);
}

function normalizar(valor) {
  return valor.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function coincide(producto, consulta) {
  return normalizar([producto.nombre, producto.marca, producto.codigo].join(" ")).includes(normalizar(consulta));
}

const menu = document.querySelector(".menu-toggle");
menu?.addEventListener("click", () => {
  const abierto = document.querySelector("#principal").classList.toggle("abierto");
  menu.setAttribute("aria-expanded", String(abierto));
});

async function modificarDatos(cambiar) {
  function aplicar() {
    const datos = leerDatos();
    const resultado = cambiar(datos);
    guardarDatos(datos);
    return resultado;
  }
  return navigator.locks ? navigator.locks.request(CLAVE_DATOS, aplicar) : aplicar();
}
