import type { Datos } from '../tipos';
import { POCAS } from './asistente';
import { esVenta, pendientesDeCobro, resumenDelMes, saldoDe, totalDe, ultimosMeses } from './calculos';
import { dinero, sumarDias } from './formato';

export const DIAS_COTIZACION = 15;

/** Compara el mes con los mismos días del mes anterior: el día 10 se compara con el día 10. */
export function comparar(datos: Datos, hoy: string) {
  const [anterior, mes] = ultimosMeses(hoy.slice(0, 7), 2);
  const corte = `${anterior}-${hoy.slice(8)}`;
  const hasta = <T extends { fecha: string }>(lista: T[]) => lista.filter((x) => x.fecha <= corte);
  return { ahora: resumenDelMes(datos, mes), antes: resumenDelMes({ facturas: hasta(datos.facturas), gastos: hasta(datos.gastos) }, anterior) };
}

export function ventasYGastos(datos: Datos, mes: string, cuantos: number) {
  const suma = (lista: { fecha: string }[], m: string, monto: (x: never) => number) =>
    lista.filter((x) => x.fecha.startsWith(m)).reduce((s, x) => s + monto(x as never), 0);
  return ultimosMeses(mes, cuantos).map((m) => ({
    mes: m,
    ventas: suma(datos.facturas.filter(esVenta), m, totalDe),
    gastos: suma(datos.gastos, m, (g: { monto: number }) => g.monto),
  }));
}

/** Lo que deben los clientes, según cuándo toca cobrarlo. */
export function porCobrar(datos: Datos, hoy: string) {
  const { lista, total } = pendientesDeCobro(datos.facturas);
  const semana = sumarDias(hoy, 7);
  const suma = (pasa: (vence: string) => boolean) => lista.filter((f) => pasa(f.vence ?? hoy)).reduce((s, f) => s + saldoDe(f), 0);
  return { lista, total, vencido: suma((v) => v < hoy), semana: suma((v) => v >= hoy && v <= semana), despues: suma((v) => v > semana) };
}

export interface Pendiente {
  texto: string;
  detalle: string;
  enlace: string;
  accion: string;
  urgente?: boolean;
}

/** Lo que conviene hacer hoy, de lo más urgente a lo menos. */
export function pendientes(datos: Datos, hoy: string): Pendiente[] {
  const tareas: Pendiente[] = [];
  for (const f of datos.facturas) {
    if (f.ecf?.estado === 'rechazado') tareas.push({ texto: `Corregir la factura ${f.encf}`, detalle: f.ecf.motivos?.[0] ?? 'La rechazaron', enlace: f.encf, accion: 'Corregir', urgente: true });
  }
  for (const f of porCobrar(datos, hoy).lista) {
    const nombre = f.cliente.nombre || 'Consumidor final';
    if (f.vence && f.vence < hoy) tareas.push({ texto: `Cobrarle a ${nombre}`, detalle: `Debe ${dinero(saldoDe(f))}, ya venció`, enlace: f.encf, accion: 'Cobrar', urgente: true });
    else if (f.vence && f.vence <= sumarDias(hoy, 3)) tareas.push({ texto: `Recordarle a ${nombre}`, detalle: `${dinero(saldoDe(f))} vence pronto`, enlace: f.encf, accion: 'Recordar' });
  }
  for (const p of datos.productos) {
    if (p.existencia !== null && p.existencia <= POCAS) tareas.push({ texto: `Reponer ${p.nombre}`, detalle: p.existencia <= 0 ? 'Agotado' : `Quedan ${p.existencia}`, enlace: 'productos', accion: 'Ver', urgente: p.existencia <= 0 });
  }
  for (const c of datos.cotizaciones) {
    if (!c.factura && sumarDias(c.fecha, DIAS_COTIZACION) >= hoy) tareas.push({ texto: `Dar seguimiento a ${c.cliente.nombre || c.numero}`, detalle: `Cotización de ${dinero(totalDe(c))}`, enlace: c.numero, accion: 'Abrir' });
  }
  return tareas.sort((a, b) => Number(!!b.urgente) - Number(!!a.urgente));
}
