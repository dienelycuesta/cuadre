import type { Datos, Factura, FichaCliente, Linea, Pago, Producto } from '../tipos';
import { saldoDe, siguienteEncf } from './calculos';
import { sumarDias } from './formato';

export const nuevoId = () => Math.random().toString(36).slice(2, 10);

/** Suma o resta del inventario lo que llevan unas líneas. */
function moverInventario(productos: Producto[], lineas: Linea[], signo: 1 | -1): Producto[] {
  return productos.map((p) => {
    if (p.existencia === null) return p;
    const cantidad = lineas.filter((l) => l.productoId === p.id).reduce((s, l) => s + l.cantidad, 0);
    return cantidad ? { ...p, existencia: p.existencia + signo * cantidad } : p;
  });
}

/** Primer producto que no alcanza para la venta. */
export function sinExistencia(productos: Producto[], lineas: Linea[]): Producto | undefined {
  return moverInventario(productos, lineas, -1).find((p) => p.existencia !== null && p.existencia < 0 && lineas.some((l) => l.productoId === p.id));
}

/** Busca al cliente en la lista y, si es nuevo, lo agrega. */
function ficharCliente<T extends { cliente: Factura['cliente'] }>(clientes: FichaCliente[], doc: T): [FichaCliente[], T] {
  const { nombre, documento } = doc.cliente;
  if (!nombre) return [clientes, { ...doc, cliente: { nombre, documento } }];
  const conocido =
    clientes.find((c) => c.id === doc.cliente.id) ??
    clientes.find((c) => (documento ? c.documento === documento : c.nombre.toLowerCase() === nombre.toLowerCase()));
  const ficha = conocido ?? { id: nuevoId(), nombre, documento, telefono: '', correo: '' };
  return [conocido ? clientes : [...clientes, ficha], { ...doc, cliente: { id: ficha.id, nombre, documento } }];
}

export function emitirFactura(datos: Datos, factura: Factura, cotizacion?: string): Datos {
  const [clientes, lista] = ficharCliente(datos.clientes, factura);
  return {
    ...datos,
    clientes,
    productos: moverInventario(datos.productos, factura.lineas, -1),
    facturas: [lista, ...datos.facturas],
    cotizaciones: datos.cotizaciones.map((c) => (c.numero === cotizacion ? { ...c, factura: factura.encf } : c)),
  };
}

export function guardarCotizacion(datos: Datos, cotizacion: Datos['cotizaciones'][number]): Datos {
  const [clientes, lista] = ficharCliente(datos.clientes, cotizacion);
  return { ...datos, clientes, cotizaciones: [lista, ...datos.cotizaciones] };
}

export const pasoElPlazo = (emitida: string, hoy: string) => sumarDias(emitida, 30) < hoy;

/** Una factura emitida no se borra: se corrige con una nota de crédito y lo vendido vuelve al inventario. */
export function anularFactura(datos: Datos, encf: string, fecha: string): Datos {
  const factura = datos.facturas.find((f) => f.encf === encf);
  if (!factura || factura.tipo === '34' || factura.estado === 'anulada') return datos;
  const { vence: _, pagos: __, ecf: ___, ...resto } = factura;
  const nota: Factura = {
    ...resto,
    encf: siguienteEncf('34', datos.facturas),
    tipo: '34',
    fecha,
    estado: 'pagada',
    modifica: encf,
    fechaModifica: factura.fecha,
    // Pasados 30 días se devuelve el precio, pero ya no el ITBIS (Informe Técnico e-CF, sección 10)
    lineas: pasoElPlazo(factura.fecha, fecha) ? factura.lineas.map((l) => ({ ...l, tasa: 0 })) : factura.lineas,
  };
  return {
    ...datos,
    productos: moverInventario(datos.productos, factura.lineas, 1),
    facturas: [nota, ...datos.facturas.map((f) => (f.encf === encf ? { ...f, estado: 'anulada' as const } : f))],
  };
}

/** Anota un abono. Cuando ya no se debe nada, la factura queda pagada. */
export function registrarPago(datos: Datos, encf: string, pago: Pago): Datos {
  return {
    ...datos,
    facturas: datos.facturas.map((f) => {
      const saldo = saldoDe(f);
      if (f.encf !== encf || pago.monto <= 0 || pago.monto > saldo) return f;
      return { ...f, pagos: [...(f.pagos ?? []), pago], estado: pago.monto === saldo ? 'pagada' : 'pendiente' };
    }),
  };
}

/** Suma lo que llegó al inventario. Si se dice cuánto se pagó, lo anota como gasto y calcula el costo de cada unidad. */
export function recibirMercancia(datos: Datos, productoId: string, cantidad: number, pagado: number, fecha: string): Datos {
  const producto = datos.productos.find((p) => p.id === productoId);
  if (!producto || producto.existencia === null || cantidad <= 0) return datos;
  const nuevo: Producto = { ...producto, existencia: producto.existencia + cantidad, ...(pagado > 0 && { costo: Math.round(pagado / cantidad) }) };
  return {
    ...datos,
    productos: datos.productos.map((p) => (p.id === productoId ? nuevo : p)),
    gastos: pagado > 0 ? [...datos.gastos, { id: nuevoId(), fecha, descripcion: `${cantidad} ${producto.nombre}`, categoria: 'Mercancía', monto: pagado }] : datos.gastos,
  };
}
