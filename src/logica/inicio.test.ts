import { describe, expect, it } from 'vitest';
import type { Datos } from '../tipos';
import { datosDeMuestra, datosVacios } from './datos';
import { hoy, sumarDias } from './formato';
import { comparar, pendientes, porCobrar, ventasYGastos } from './inicio';

const datos = datosDeMuestra();

describe('inicio', () => {
  it('compara con los mismos días del mes anterior', () => {
    const gasto = (fecha: string, monto: number) => ({ id: fecha, fecha, descripcion: '', categoria: '', monto });
    const d: Datos = { ...datosVacios(), gastos: [gasto('2026-11-05', 100), gasto('2026-11-25', 900), gasto('2026-12-02', 300)] };
    const { ahora, antes } = comparar(d, '2026-12-10');
    expect([ahora.gastado, antes.gastado]).toEqual([300, 100]);
  });
  it('en marzo 31 cuenta todo febrero', () => {
    const d: Datos = { ...datosVacios(), gastos: [{ id: 'a', fecha: '2026-02-28', descripcion: '', categoria: '', monto: 50 }] };
    expect(comparar(d, '2026-03-31').antes.gastado).toBe(50);
  });
  it('reparte lo que deben sin perder nada', () => {
    const c = porCobrar(datos, hoy());
    expect(c.vencido + c.semana + c.despues).toBe(c.total);
    expect(c.vencido).toBeGreaterThan(0);
  });
  it('pone lo urgente primero', () => {
    const lista = pendientes(datos, hoy());
    expect(lista[0]).toMatchObject({ texto: 'Cobrarle a Café La Esquina', urgente: true });
    expect(lista.map((p) => p.accion)).toEqual(expect.arrayContaining(['Ver', 'Abrir']));
    expect(pendientes({ ...datos, facturas: [], productos: [] }, sumarDias(hoy(), 60))).toEqual([]);
  });
  it('un negocio vacío no falla', () => {
    expect(pendientes(datosVacios(), hoy())).toEqual([]);
    expect(ventasYGastos(datosVacios(), '2026-12', 6)).toHaveLength(6);
  });
});
