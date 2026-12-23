import { describe, expect, it } from 'vitest';
import type { Factura } from '../tipos';
import { responder, SUGERENCIAS } from './asistente';
import { datosDeMuestra, datosVacios } from './datos';
import { crearComprobante, firmaValida, firmarXML, generarXML, horaDeFirma, motivosDeRechazo, parametrosQR } from './ecf';
import { hoy } from './formato';
import { anularFactura } from './operaciones';

const datos = datosDeMuestra();
const { negocio } = datos;
const conDescuento = datos.facturas[0];
const pequena = datos.facturas.find((f) => f.tipo === '32' && f.estado === 'pagada')!;
const HORA = '23-12-2026 10:30:00';

describe('XML del comprobante', () => {
  const xml = generarXML(conDescuento, negocio, HORA);
  it('lleva los datos principales', () => {
    expect(xml).toMatch(/^<ECF><Encabezado><Version>1.0<\/Version><IdDoc><TipoeCF>31/);
    expect(xml).toContain('<RNCEmisor>900000038</RNCEmisor>');
    expect(xml).toContain('<RNCComprador>900000021</RNCComprador>');
    expect(xml).toContain('<MontoTotal>27912.90</MontoTotal>');
    expect(xml).toContain('<TipoPago>2</TipoPago>');
  });
  it('los artículos netos suman el monto gravado', () => {
    const netos = [...xml.matchAll(/<MontoItem>([\d.]+)/g)].reduce((s, m) => s + Number(m[1]), 0);
    expect(netos).toBe(Number(xml.match(/<MontoGravadoTotal>([\d.]+)/)![1]));
  });
  it('el consumidor final no lleva comprador', () =>
    expect(generarXML({ ...pequena, cliente: { nombre: '', documento: '' } }, negocio, HORA)).not.toContain('<Comprador>'));
  it('escapa los símbolos especiales', () =>
    expect(generarXML({ ...pequena, cliente: { nombre: 'Pan & <Más>', documento: '' } }, negocio, HORA)).toContain('Pan &amp; &lt;Más&gt;'));
  it('la nota de crédito dice qué anula', () => {
    const nota = generarXML(datos.facturas.find((f) => f.tipo === '34')!, negocio, HORA);
    expect(nota).toContain('<IndicadorNotaCredito>0</IndicadorNotaCredito>');
    expect(nota).toContain('<CodigoModificacion>1</CodigoModificacion>');
    expect(nota).not.toContain('TablaFormasPago');
  });
  it('después de 30 días la nota no devuelve ITBIS', () => {
    const vieja: Factura = { ...pequena, encf: 'E320000000099', fecha: '2026-01-01' };
    const nota = anularFactura({ ...datos, facturas: [vieja] }, vieja.encf, '2026-02-01').facturas[0];
    expect(generarXML(nota, negocio, HORA)).toContain('<IndicadorNotaCredito>1</IndicadorNotaCredito>');
    expect(generarXML(nota, negocio, HORA)).not.toContain('TotalITBIS');
    expect(anularFactura({ ...datos, facturas: [vieja] }, vieja.encf, '2026-01-31').facturas[0].lineas[0].tasa).toBe(18);
  });
});

describe('firma', () => {
  it('es válida y descubre cualquier cambio', async () => {
    const { xml, codigo } = await firmarXML(generarXML(conDescuento, negocio, HORA));
    expect(await firmaValida(xml)).toBe(true);
    expect(await firmaValida(xml.replace('27912.90', '17912.90'))).toBe(false);
    expect(xml).toContain(`<SignatureValue>${codigo}`);
    expect(codigo).toHaveLength(6);
  });
  it('usa la hora dominicana', () => expect(horaDeFirma(new Date('2026-12-24T02:05:09Z'))).toBe('23-12-2026 22:05:09'));
  it('sin internet queda en contingencia', async () =>
    expect((await crearComprobante(pequena, negocio, HORA, false)).estado).toBe('contingencia'));
});

describe('envío', () => {
  it('la muestra pasaría las reglas', () => expect(datos.facturas.flatMap((f) => motivosDeRechazo(f, negocio))).toEqual([]));
  it('explica por qué se rechaza', () => expect(motivosDeRechazo(conDescuento, { ...negocio, rnc: '123' })).toEqual(['El RNC de tu negocio no es válido.']));
  it('el QR de consumo menor a RD$250,000 lleva menos datos', () => {
    expect([...parametrosQR(pequena, negocio).keys()]).toEqual(['RncEmisor', 'ENCF', 'MontoTotal', 'CodigoSeguridad']);
    expect([...parametrosQR(conDescuento, negocio).keys()]).toContain('FechaFirma');
  });
});

describe('asistente', () => {
  const preguntar = (p: string) => responder(p, datos, hoy()).texto;
  it('responde con los datos del negocio', () => {
    expect(preguntar('¿Quién me debe?')).toContain('Eventos Quisqueya, RD$27,912.90');
    expect(preguntar('cuanto me debe eventos quisqueya')).toContain('te debe RD$27,912.90');
    expect(preguntar('¿Cuánto gané este mes?')).toContain('ganancia estimada');
    expect(preguntar('¿Qué se está acabando?')).toContain('Bizcocho');
  });
  it('explica cómo se hacen las cosas', () => {
    expect(preguntar('¿Cómo anulo una factura?')).toContain('nota de crédito');
    expect(preguntar('Me llegó mercancía')).toContain('Entró mercancía');
    expect(preguntar('se fue el internet')).toContain('72 horas');
    expect(preguntar('¿Cómo registro un gasto?')).toContain('Nuevo gasto');
  });
  it('conoce todas las sugerencias y admite lo que no sabe', () => {
    for (const s of SUGERENCIAS) expect(preguntar(s)).not.toContain('Todavía no sé');
    expect(preguntar('receta de sancocho')).toContain('Todavía no sé');
  });
  it('funciona con un negocio vacío', () => {
    for (const s of SUGERENCIAS) expect(responder(s, datosVacios(), hoy()).texto).toBeTruthy();
  });
});
