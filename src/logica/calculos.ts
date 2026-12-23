import type { Cotizacion, Datos, Documento, Factura, Linea, Tasa, TipoComprobante } from '../tipos';

export const NOMBRE_TIPO: Record<TipoComprobante, string> = {
  '31': 'Factura de Crédito Fiscal Electrónica',
  '32': 'Factura de Consumo Electrónica',
  '34': 'Nota de Crédito Electrónica',
};

export interface Totales {
  bruto: number;
  descuento: number;
  subtotal: number;
  itbis: { tasa: Tasa; base: number; monto: number }[];
  total: number;
}

const sumar = <T,>(lista: T[], valor: (x: T) => number) => lista.reduce((s, x) => s + valor(x), 0);

export const importe = (linea: Linea) => Math.round(linea.cantidad * linea.precio);

/** Todo se calcula en centavos. El ITBIS se aplica después del descuento. */
export function calcular(lineas: Linea[], descuento: number): Totales {
  const bases = new Map<Tasa, number>();
  let bruto = 0;
  for (const linea of lineas) {
    const monto = importe(linea);
    bruto += monto;
    const neto = monto - Math.round((monto * descuento) / 100);
    bases.set(linea.tasa, (bases.get(linea.tasa) ?? 0) + neto);
  }
  const itbis = [...bases]
    .sort(([a], [b]) => b - a)
    .map(([tasa, base]) => ({ tasa, base, monto: Math.round((base * tasa) / 100) }));
  const subtotal = sumar(itbis, (g) => g.base);
  return { bruto, descuento: bruto - subtotal, subtotal, itbis, total: subtotal + sumar(itbis, (g) => g.monto) };
}

export const totalDe = (d: Documento) => calcular(d.lineas, d.descuento).total;

/** Lo que falta por cobrar de una factura, después de los abonos. */
export function saldoDe(f: Factura): number {
  if (f.tipo === '34' || f.estado !== 'pendiente') return 0;
  return totalDe(f) - sumar(f.pagos ?? [], (p) => p.monto);
}

export const estaVencida = (f: Factura, hoy: string) => f.tipo !== '34' && f.estado === 'pendiente' && !!f.vence && f.vence < hoy;

/** Facturas que cuentan como venta: ni anuladas ni notas de crédito. */
export const esVenta = (f: Factura) => f.tipo !== '34' && f.estado !== 'anulada';

/** e-NCF: la letra E, dos dígitos del tipo y diez de secuencia. */
export function siguienteEncf(tipo: TipoComprobante, facturas: Factura[]): string {
  const ultima = facturas.filter((f) => f.tipo === tipo).reduce((mayor, f) => Math.max(mayor, Number(f.encf.slice(3))), 0);
  return `E${tipo}${String(ultima + 1).padStart(10, '0')}`;
}

export function siguienteCotizacion(cotizaciones: Cotizacion[]): string {
  const ultima = cotizaciones.reduce((mayor, c) => Math.max(mayor, Number(c.numero.slice(4))), 0);
  return `COT-${String(ultima + 1).padStart(4, '0')}`;
}

export function resumenDelMes({ facturas, gastos }: Pick<Datos, 'facturas' | 'gastos'>, mes: string) {
  const ventas = facturas.filter((f) => esVenta(f) && f.fecha.startsWith(mes));
  const facturado = sumar(ventas, totalDe);
  const sinItbis = sumar(ventas, (f) => calcular(f.lineas, f.descuento).subtotal);
  const gastado = sumar(gastos.filter((g) => g.fecha.startsWith(mes)), (g) => g.monto);
  return {
    cantidad: ventas.length,
    facturado,
    itbis: facturado - sinItbis,
    cobrado: facturado - sumar(ventas, saldoDe),
    gastado,
    ganancia: sinItbis - gastado,
  };
}

export function pendientesDeCobro(facturas: Factura[]) {
  const lista = facturas.filter((f) => saldoDe(f) > 0).sort((a, b) => (a.vence ?? a.fecha).localeCompare(b.vence ?? b.fecha));
  return { lista, total: sumar(lista, saldoDe) };
}

/** Las facturas viejas no tienen id de cliente; esas se reconocen por el nombre. */
export const facturasDe = (cliente: { id: string; nombre: string }, facturas: Factura[]) =>
  facturas.filter((f) => (f.cliente.id ? f.cliente.id === cliente.id : f.cliente.nombre === cliente.nombre));

export function resumenDeCliente(cliente: { id: string; nombre: string }, facturas: Factura[]) {
  const suyas = facturasDe(cliente, facturas);
  return { total: sumar(suyas.filter(esVenta), totalDe), debe: sumar(suyas, saldoDe) };
}

/** Ventas de los últimos meses, del más viejo al actual. */
export function ventasPorMes(facturas: Factura[], mesActual: string, cuantos: number) {
  return ultimosMeses(mesActual, cuantos).map((mes) => ({
    mes,
    total: sumar(facturas.filter((f) => esVenta(f) && f.fecha.startsWith(mes)), totalDe),
  }));
}

export function ultimosMeses(mesActual: string, cuantos: number): string[] {
  const [anio, mes] = mesActual.split('-').map(Number);
  return Array.from({ length: cuantos }, (_, i) => new Date(Date.UTC(anio, mes - cuantos + i, 1)).toISOString().slice(0, 7));
}

/** Unidades vendidas de cada producto en un mes. */
export function vendidosEnElMes(facturas: Factura[], mes: string): Map<string, number> {
  const vendidos = new Map<string, number>();
  for (const f of facturas) {
    if (!esVenta(f) || !f.fecha.startsWith(mes)) continue;
    for (const l of f.lineas) if (l.productoId) vendidos.set(l.productoId, (vendidos.get(l.productoId) ?? 0) + l.cantidad);
  }
  return vendidos;
}

/** Agrupa y ordena de mayor a menor. */
function agrupar<T>(lista: T[], clave: (x: T) => string, monto: (x: T) => number, cantidad: (x: T) => number = () => 1) {
  const grupos = new Map<string, { nombre: string; cantidad: number; total: number }>();
  for (const x of lista) {
    const g = grupos.get(clave(x)) ?? { nombre: clave(x), cantidad: 0, total: 0 };
    g.cantidad += cantidad(x);
    g.total += monto(x);
    grupos.set(clave(x), g);
  }
  return [...grupos.values()].sort((a, b) => b.total - a.total);
}

export function reporte(datos: Pick<Datos, 'facturas' | 'gastos'>, mes: string) {
  const ventas = datos.facturas.filter((f) => esVenta(f) && f.fecha.startsWith(mes));
  const lineas = ventas.flatMap((f) => f.lineas.map((l) => ({ ...l, neto: importe(l) - Math.round((importe(l) * f.descuento) / 100) })));
  return {
    ...resumenDelMes(datos, mes),
    productos: agrupar(lineas, (l) => l.descripcion, (l) => l.neto, (l) => l.cantidad),
    clientes: agrupar(ventas, (f) => f.cliente.nombre || 'Consumidor final', (f) => calcular(f.lineas, f.descuento).subtotal),
    gastos: agrupar(datos.gastos.filter((g) => g.fecha.startsWith(mes)), (g) => g.categoria, (g) => g.monto),
  };
}
