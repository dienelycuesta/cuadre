import type { Cliente, Datos, Factura, FichaCliente, Linea, Producto, Tasa } from '../tipos';
import { siguienteEncf, totalDe } from './calculos';
import { aISO, sumarDias } from './formato';
import { anularFactura, emitirFactura, guardarCotizacion, nuevoId, registrarPago } from './operaciones';

const CLAVE = 'cuadre-v2';

export const nuevaLinea = (descripcion = '', cantidad = 1, precio = 0, tasa: Tasa = 18): Linea => ({ id: nuevoId(), descripcion, cantidad, precio, tasa });

export const lineaDe = (p: Producto, cantidad = 1): Linea => ({ ...nuevaLinea(p.nombre, cantidad, p.precio, p.tasa), productoId: p.id, ...(p.existencia === null && { servicio: true }) });

/** Datos ficticios. Los RNC empiezan por 9 para no coincidir con empresas reales. */
export function datosDeMuestra(): Datos {
  const hoy = aISO(new Date());
  const haceDias = (n: number) => sumarDias(hoy, -n);
  const haceMeses = (n: number) => {
    const f = new Date();
    return aISO(new Date(f.getFullYear(), f.getMonth() - n, 12));
  };

  const cafe: FichaCliente = { id: 'cafe', nombre: 'Café La Esquina', documento: '9-00-00001-1', telefono: '809-555-0171', correo: 'compras@cafelaesquina.example' };
  const eventos: FichaCliente = { id: 'eventos', nombre: 'Eventos Quisqueya', documento: '9-00-00002-1', telefono: '829-555-0126', correo: 'hola@eventosquisqueya.example' };
  const ana: FichaCliente = { id: 'ana', nombre: 'Ana Martínez', documento: '', telefono: '849-555-0109', correo: '' };

  const producto = (id: string, nombre: string, precio: number, existencia: number | null, costo?: number): Producto => ({ id, nombre, precio, tasa: 18, existencia, ...(costo && { costo }) });
  const galletas = producto('galletas', 'Galletas de avena', 45_00, 700, 18_00);
  const pan = producto('pan', 'Pan de batata', 280_00, 70, 130_00);
  const bizcocho = producto('bizcocho', 'Bizcocho dominicano de 5 libras', 3200_00, 7, 1450_00);
  const cupcakes = producto('cupcakes', 'Caja de 12 cupcakes', 1150_00, 15, 480_00);
  const velas = producto('velas', 'Velas decorativas', 95_00, 40, 40_00);
  const flan = producto('flan', 'Flan de coco', 450_00, 12, 190_00);
  const mesa = producto('mesa', 'Mesa de dulces para 80 personas', 18500_00, null);

  let datos: Datos = {
    muestra: true,
    negocio: {
      nombre: 'Dulce Antojo',
      actividad: 'Repostería artesanal',
      rnc: '9-00-00003-8',
      direccion: 'Calle Las Flores 12, Santo Domingo',
      telefono: '809-555-0142',
    },
    clientes: [ana, cafe, eventos],
    productos: [galletas, pan, bizcocho, cupcakes, velas, flan, mesa],
    facturas: [],
    cotizaciones: [],
    gastos: [
      { id: 'g1', fecha: haceDias(1), descripcion: 'Harina, azúcar y mantequilla', categoria: 'Materia prima', monto: 6850_00 },
      { id: 'g2', fecha: haceDias(4), descripcion: 'Cajas y empaques', categoria: 'Empaques', monto: 2400_00 },
      { id: 'g3', fecha: haceDias(8), descripcion: 'Factura de luz', categoria: 'Servicios', monto: 3150_00 },
      { id: 'g4', fecha: haceMeses(1), descripcion: 'Harina y huevos', categoria: 'Materia prima', monto: 5900_00 },
      { id: 'g5', fecha: haceMeses(2), descripcion: 'Harina, azúcar y cajas', categoria: 'Materia prima', monto: 8700_00 },
      { id: 'g6', fecha: haceMeses(3), descripcion: 'Harina y batata', categoria: 'Materia prima', monto: 4300_00 },
      { id: 'g7', fecha: haceMeses(4), descripcion: 'Decoración y dulces', categoria: 'Materia prima', monto: 7600_00 },
      { id: 'g8', fecha: haceMeses(5), descripcion: 'Avena y mantequilla', categoria: 'Materia prima', monto: 3900_00 },
    ],
  };

  // De la más vieja a la más nueva, para que los números salgan en orden
  const vender = (fecha: string, ficha: FichaCliente | null, lineas: Linea[], opciones: { credito?: number; descuento?: number } = {}) => {
    const cliente: Cliente = ficha ? { id: ficha.id, nombre: ficha.nombre, documento: ficha.documento } : { nombre: '', documento: '' };
    const tipo = cliente.documento ? '31' : '32';
    const encf = siguienteEncf(tipo, datos.facturas);
    const { credito, descuento = 0 } = opciones;
    datos = emitirFactura(datos, {
      encf, tipo, fecha, cliente, lineas, descuento,
      formaPago: tipo === '31' ? 'Transferencia' : 'Efectivo',
      estado: credito ? 'pendiente' : 'pagada',
      ...(credito && { vence: sumarDias(fecha, credito) }),
    });
    return encf;
  };
  vender(haceMeses(5), cafe, [lineaDe(galletas, 200)]);
  vender(haceMeses(4), eventos, [lineaDe(mesa)]);
  vender(haceMeses(3), cafe, [lineaDe(pan, 40)]);
  vender(haceMeses(2), eventos, [lineaDe(mesa), lineaDe(cupcakes, 3)]);
  const conAbono = vender(haceMeses(1), cafe, [lineaDe(galletas, 300), lineaDe(pan, 5)], { credito: 5 });
  datos = registrarPago(datos, conAbono, { fecha: sumarDias(haceMeses(1), 3), monto: 10000_00, forma: 'Transferencia' });
  const equivocada = vender(haceDias(6), null, [lineaDe(flan, 2)]);
  datos = anularFactura(datos, equivocada, haceDias(6));
  vender(haceDias(3), cafe, [lineaDe(galletas, 60), lineaDe(pan, 12)], { credito: 15 });
  vender(haceDias(1), ana, [lineaDe(cupcakes), lineaDe(velas, 2)]);
  vender(hoy, eventos, [lineaDe(mesa), lineaDe(bizcocho, 2)], { credito: 30, descuento: 5 });

  datos = guardarCotizacion(datos, {
    numero: 'COT-0001', fecha: haceDias(2), descuento: 0,
    cliente: { id: ana.id, nombre: ana.nombre, documento: '' },
    lineas: [lineaDe(bizcocho), lineaDe(velas, 4)],
  });
  return datos;
}

/** Para empezar con un negocio propio. */
export const datosVacios = (): Datos => ({
  negocio: { nombre: '', actividad: '', rnc: '', direccion: '', telefono: '' },
  clientes: [],
  productos: [],
  facturas: [],
  cotizaciones: [],
  gastos: [],
});

/** Completa datos de una versión anterior o de un respaldo. Devuelve null si no son de Cuadre. */
export function normalizar(x: unknown): Datos | null {
  const d = x as Partial<Datos> | null;
  if (!d || typeof d !== 'object' || typeof d.negocio?.nombre !== 'string' || !Array.isArray(d.facturas)) return null;
  try {
    for (const f of d.facturas) {
      totalDe(f);
      if (typeof f.encf !== 'string' || typeof f.cliente.nombre !== 'string') return null;
    }
  } catch {
    return null;
  }
  const lista = <T,>(valor: T[] | undefined): T[] => (Array.isArray(valor) ? valor : []);
  return {
    ...(d.muestra && { muestra: true }),
    negocio: d.negocio,
    clientes: Array.isArray(d.clientes) ? d.clientes : clientesDe(d.facturas),
    productos: lista(d.productos),
    facturas: d.facturas,
    cotizaciones: lista(d.cotizaciones),
    gastos: lista(d.gastos),
  };
}

const clientesDe = (facturas: Factura[]): FichaCliente[] => {
  const porNombre = new Map(facturas.filter((f) => f.cliente.nombre).map((f) => [f.cliente.nombre, f.cliente]));
  return [...porNombre.values()].map((c) => ({ id: nuevoId(), nombre: c.nombre, documento: c.documento, telefono: '', correo: '' }));
};

export function cargar(): Datos {
  try {
    const guardado = normalizar(JSON.parse(localStorage.getItem(CLAVE) ?? 'null'));
    if (guardado) return guardado;
  } catch {
    // Datos dañados o navegador sin almacenamiento: se empieza con la muestra
  }
  return datosDeMuestra();
}

export function guardar(datos: Datos) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    // Sin almacenamiento, la demostración sigue funcionando hasta cerrar la página
  }
}
