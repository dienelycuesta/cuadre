import { describe, expect, it } from 'vitest';
import type { Datos, Factura, Linea } from '../tipos';
import { facturasACSV } from './archivos';
import { calcular, estaVencida, pendientesDeCobro, reporte, resumenDeCliente, resumenDelMes, saldoDe, siguienteCotizacion, siguienteEncf, ventasPorMes } from './calculos';
import { datosDeMuestra, normalizar } from './datos';
import { anularFactura, emitirFactura, guardarCotizacion, recibirMercancia, registrarPago, sinExistencia } from './operaciones';
import { cedulaValida, formatoDocumento, rncValido, validar } from './validaciones';

const linea = (precio: number, cantidad = 1, tasa: Linea['tasa'] = 18): Linea => ({ id: 'a', descripcion: 'x', cantidad, precio, tasa });
const factura = (datos: Partial<Factura> = {}): Factura => ({
  encf: 'E320000000001', tipo: '32', fecha: '2026-12-10', cliente: { nombre: '', documento: '' },
  lineas: [linea(100_00)], descuento: 0, formaPago: 'Efectivo', estado: 'pendiente', ...datos,
});
const base = (cambios: Partial<Datos> = {}): Datos => ({
  negocio: { nombre: 'N', actividad: '', rnc: '', direccion: '', telefono: '' },
  clientes: [], productos: [{ id: 'p', nombre: 'Pan', precio: 100_00, tasa: 18, existencia: 10 }],
  facturas: [], cotizaciones: [], gastos: [], ...cambios,
});
const dePan = (cantidad: number) => [{ ...linea(100_00, cantidad), productoId: 'p' }];

describe('calcular', () => {
  it('suma el ITBIS de 18 %', () => expect(calcular([linea(1000_00, 2)], 0).total).toBe(2360_00));
  it('separa las tasas y lo exento', () => {
    const t = calcular([linea(100_00), linea(100_00, 1, 16), linea(100_00, 1, 0)], 0);
    expect(t.itbis.map((g) => g.monto)).toEqual([18_00, 16_00, 0]);
    expect(t.total).toBe(334_00);
  });
  it('aplica el ITBIS después del descuento', () => {
    const t = calcular([linea(1000_00)], 10);
    expect([t.descuento, t.subtotal, t.total]).toEqual([100_00, 900_00, 1062_00]);
  });
  it('no pierde centavos', () => expect(calcular([linea(10, 3, 0)], 0).total).toBe(30));
  it('admite una factura vacía', () => expect(calcular([], 0).total).toBe(0));
});

describe('numeración', () => {
  it('empieza en 1 y tiene 13 caracteres', () => {
    expect(siguienteEncf('31', [])).toBe('E310000000001');
    expect(siguienteEncf('31', [])).toHaveLength(13);
  });
  it('lleva una secuencia por tipo', () => {
    const lista = [factura({ encf: 'E320000000009' })];
    expect(siguienteEncf('32', lista)).toBe('E320000000010');
    expect(siguienteEncf('31', lista)).toBe('E310000000001');
  });
  it('numera las cotizaciones', () => expect(siguienteCotizacion([])).toBe('COT-0001'));
});

describe('inventario', () => {
  it('baja al vender y vuelve al anular', () => {
    const vendida = emitirFactura(base(), factura({ lineas: dePan(4) }));
    expect(vendida.productos[0].existencia).toBe(6);
    expect(anularFactura(vendida, 'E320000000001', '2026-12-11').productos[0].existencia).toBe(10);
  });
  it('avisa si no alcanza, sumando líneas repetidas', () => {
    expect(sinExistencia(base().productos, dePan(10))).toBeUndefined();
    expect(sinExistencia(base().productos, [...dePan(6), ...dePan(5)])?.nombre).toBe('Pan');
  });
});

describe('anular', () => {
  it('crea la nota de crédito', () => {
    const [nota, original] = anularFactura(base({ facturas: [factura()] }), 'E320000000001', '2026-12-11').facturas;
    expect(nota).toMatchObject({ encf: 'E340000000001', modifica: 'E320000000001' });
    expect(original.estado).toBe('anulada');
  });
  it('no anula dos veces', () => {
    const d = base({ facturas: [factura({ estado: 'anulada' })] });
    expect(anularFactura(d, 'E320000000001', '2026-12-11')).toBe(d);
  });
});

describe('abonos', () => {
  const pagar = (d: Datos, monto: number) => registrarPago(d, 'E320000000001', { fecha: '2026-12-12', monto, forma: 'Efectivo' });
  it('baja el saldo y la marca pagada al completar', () => {
    const conAbono = pagar(base({ facturas: [factura()] }), 100_00);
    expect(saldoDe(conAbono.facturas[0])).toBe(18_00);
    expect(conAbono.facturas[0].estado).toBe('pendiente');
    expect(pagar(conAbono, 18_00).facturas[0].estado).toBe('pagada');
  });
  it('no acepta más de lo que se debe', () => expect(pagar(base({ facturas: [factura()] }), 500_00).facturas[0].pagos).toBeUndefined());
  it('reconoce una vencida', () => {
    expect(estaVencida(factura({ vence: '2026-12-15' }), '2026-12-16')).toBe(true);
    expect(estaVencida(factura({ vence: '2026-12-15' }), '2026-12-15')).toBe(false);
  });
});

describe('clientes y cotizaciones', () => {
  it('agrega al cliente nuevo una sola vez', () => {
    const cliente = { nombre: 'Ana', documento: '' };
    const d = emitirFactura(emitirFactura(base(), factura({ cliente })), factura({ cliente, encf: 'E320000000002' }));
    expect(d.clientes).toHaveLength(1);
    expect(resumenDeCliente(d.clientes[0], d.facturas)).toEqual({ total: 236_00, debe: 236_00 });
  });
  it('la cotización no toca el inventario y queda ligada a su factura', () => {
    const cot = guardarCotizacion(base(), { numero: 'COT-0001', fecha: '2026-12-10', cliente: { nombre: '', documento: '' }, lineas: dePan(3), descuento: 0 });
    expect(cot.productos[0].existencia).toBe(10);
    expect(emitirFactura(cot, factura({ lineas: dePan(3) }), 'COT-0001').cotizaciones[0].factura).toBe('E320000000001');
  });
});

describe('reportes', () => {
  const facturas = [factura(), factura({ estado: 'anulada' }), factura({ tipo: '34' }), factura({ fecha: '2026-11-01', estado: 'pagada' })];
  const gastos = [{ id: 'g', fecha: '2026-12-05', descripcion: 'Harina', categoria: 'Materia prima', monto: 40_00 }];
  it('cuenta solo ventas del mes y resta los gastos sin contar el ITBIS', () =>
    expect(resumenDelMes({ facturas, gastos }, '2026-12')).toEqual({ cantidad: 1, facturado: 118_00, itbis: 18_00, cobrado: 0, gastado: 40_00, ganancia: 60_00 }));
  it('suma lo pendiente de cualquier mes', () => expect(pendientesDeCobro(facturas).total).toBe(118_00));
  it('agrupa por producto', () => expect(reporte({ facturas, gastos }, '2026-12').productos).toEqual([{ nombre: 'x', cantidad: 1, total: 100_00 }]));
  it('las ventas por mes cruzan el año', () =>
    expect(ventasPorMes([factura({ fecha: '2026-12-31' })], '2027-01', 2)).toEqual([{ mes: '2026-12', total: 118_00 }, { mes: '2027-01', total: 0 }]));
  it('el archivo de Excel no ejecuta fórmulas', () =>
    expect(facturasACSV([factura({ cliente: { nombre: '=1+1', documento: '' } })])).toContain("'=1+1"));
});

describe('datos guardados', () => {
  it('la muestra es coherente y se puede respaldar', () => {
    const d = datosDeMuestra();
    expect(normalizar(JSON.parse(JSON.stringify(d)))).toEqual(d);
    expect(d.productos.every((p) => p.existencia === null || p.existencia >= 0)).toBe(true);
  });
  it('completa los datos de la versión anterior', () => {
    const d = normalizar({ negocio: base().negocio, facturas: [factura({ cliente: { nombre: 'Ana', documento: '' } })] });
    expect(d?.clientes[0].nombre).toBe('Ana');
    expect(d?.gastos).toEqual([]);
  });
  it('rechaza un archivo que no es de Cuadre', () => {
    expect(normalizar({ hola: 1 })).toBeNull();
    expect(normalizar({ negocio: { nombre: 'x' }, facturas: [{}] })).toBeNull();
  });
});

describe('validaciones', () => {
  it('comprueba el RNC', () => {
    expect(rncValido('9-00-00001-1')).toBe(true);
    expect(rncValido('9-00-00001-2')).toBe(false);
  });
  it('comprueba la cédula', () => {
    expect(cedulaValida('000-0000001-8')).toBe(true);
    expect(cedulaValida('000-0000001-9')).toBe(false);
  });
  it('da formato', () => expect(formatoDocumento('900000011')).toBe('9-00-00001-1'));
  it('exige documento en crédito fiscal', () => {
    expect(validar('31', { nombre: 'Ana', documento: '' }, [linea(1)], 1).documento).toBeTruthy();
    expect(validar('32', { nombre: '', documento: '' }, [linea(1)], 1)).toEqual({});
  });
  it('exige identificar al cliente desde RD$250,000', () =>
    expect(validar('32', { nombre: '', documento: '' }, [linea(1)], 25_000_000).documento).toBeTruthy());
  it('rechaza artículos incompletos', () => expect(validar('32', { nombre: '', documento: '' }, [linea(0)], 0).lineas).toBeTruthy());
});

describe('entrada de mercancía', () => {
  const base = datosDeMuestra();
  const velas = base.productos.find((p) => p.id === 'velas')!;
  it('suma al inventario, calcula el costo y anota el gasto', () => {
    const d = recibirMercancia(base, 'velas', 10, 500_00, '2026-12-23');
    expect(d.productos.find((p) => p.id === 'velas')).toMatchObject({ existencia: velas.existencia! + 10, costo: 50_00 });
    expect(d.gastos.at(-1)).toMatchObject({ categoria: 'Mercancía', monto: 500_00, fecha: '2026-12-23' });
  });
  it('sin pago no crea gasto, y un servicio no lleva inventario', () => {
    expect(recibirMercancia(base, 'velas', 10, 0, '2026-12-23').gastos).toHaveLength(base.gastos.length);
    expect(recibirMercancia(base, 'mesa', 10, 0, '2026-12-23')).toBe(base);
  });
});
