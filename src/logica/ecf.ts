/**
 * Comprobante Fiscal Electrónico (e-CF), según los documentos públicos de la DGII:
 * "Formato Comprobante Fiscal Electrónico V1.0" e "Informe Técnico e-CF V1.0".
 *
 * La firma es real (XMLDSig, RSA con SHA-256), pero usa una clave de prueba creada en el navegador,
 * y el envío es simulado. Para emitir de verdad hacen falta un certificado digital,
 * la autorización de la DGII y un servidor que guarde la clave privada.
 */
import type { ComprobanteElectronico, Factura, Negocio } from '../tipos';
import { calcular, importe, totalDe } from './calculos';
import { documentoValido, LIMITE_CONSUMO, soloDigitos } from './validaciones';

const fechaDGII = (iso: string) => iso.split('-').reverse().join('-');
const pesos = (centavos: number) => (centavos / 100).toFixed(2);

const escapar = (texto: string) =>
  texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/[\u0000-\u001f]/g, ' ');

/** Una etiqueta con su texto. Si no hay valor, no se escribe. */
const e = (etiqueta: string, valor: string | number | undefined, largo = 150) =>
  valor === undefined || valor === '' ? '' : `<${etiqueta}>${escapar(String(valor).slice(0, largo))}</${etiqueta}>`;
const grupo = (etiqueta: string, ...hijos: string[]) => {
  const contenido = hijos.join('');
  return contenido && `<${etiqueta}>${contenido}</${etiqueta}>`;
};

const FORMA_PAGO: Record<string, number> = { Efectivo: 1, Transferencia: 2, Cheque: 2, Tarjeta: 3 };
/** 1: ITBIS 18 %, 2: ITBIS 16 %, 4: exento. */
const INDICADOR = { 18: 1, 16: 2, 0: 4 } as const;

/** Las facturas de consumo de menos de RD$250,000 se reportan con un resumen. */
export const vaEnResumen = (f: Factura) => f.tipo === '32' && totalDe(f) < LIMITE_CONSUMO;

/** De muestra: la fecha real la da la DGII al autorizar la secuencia. */
export const venceSecuencia = (f: Factura) => (f.tipo === '31' ? `31-12-${Number(f.fecha.slice(0, 4)) + 1}` : undefined);

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function generarXML(f: Factura, negocio: Negocio, firmado: string): string {
  const t = calcular(f.lineas, f.descuento);
  const tasa = (n: 18 | 16 | 0) => t.itbis.find((g) => g.tasa === n);
  const [t18, t16, exento] = [tasa(18), tasa(16), tasa(0)];
  const gravado = (t18?.base ?? 0) + (t16?.base ?? 0);
  const credito = f.tipo !== '34' && !!f.vence;

  const idDoc = grupo('IdDoc',
    e('TipoeCF', f.tipo),
    e('eNCF', f.encf),
    e('FechaVencimientoSecuencia', venceSecuencia(f)),
    f.tipo === '34' ? e('IndicadorNotaCredito', diasEntre(f.fechaModifica ?? f.fecha, f.fecha) > 30 ? 1 : 0) : '',
    gravado ? e('IndicadorMontoGravado', 0) : '',
    e('TipoIngresos', '01'),
    e('TipoPago', credito ? 2 : 1),
    credito ? e('FechaLimitePago', fechaDGII(f.vence!)) : '',
    f.tipo === '34' ? '' : grupo('TablaFormasPago', grupo('FormaDePago', e('FormaPago', credito ? 4 : (FORMA_PAGO[f.formaPago] ?? 8)), e('MontoPago', pesos(t.total)))),
  );
  const emisor = grupo('Emisor',
    e('RNCEmisor', soloDigitos(negocio.rnc)),
    e('RazonSocialEmisor', negocio.nombre),
    e('Sucursal', negocio.sucursal, 20),
    e('DireccionEmisor', negocio.direccion, 100),
    grupo('TablaTelefonoEmisor', e('TelefonoEmisor', negocio.telefono, 12)),
    e('ActividadEconomica', negocio.actividad, 100),
    e('FechaEmision', fechaDGII(f.fecha)),
  );
  const comprador = grupo('Comprador', e('RNCComprador', soloDigitos(f.cliente.documento)), e('RazonSocialComprador', f.cliente.nombre));
  const totales = grupo('Totales',
    gravado ? e('MontoGravadoTotal', pesos(gravado)) : '',
    t18 ? e('MontoGravadoI1', pesos(t18.base)) : '',
    t16 ? e('MontoGravadoI2', pesos(t16.base)) : '',
    exento ? e('MontoExento', pesos(exento.base)) : '',
    t18 ? e('ITBIS1', 18) : '',
    t16 ? e('ITBIS2', 16) : '',
    gravado ? e('TotalITBIS', pesos(t.total - t.subtotal)) : '',
    t18 ? e('TotalITBIS1', pesos(t18.monto)) : '',
    t16 ? e('TotalITBIS2', pesos(t16.monto)) : '',
    e('MontoTotal', pesos(t.total)),
  );
  const items = f.lineas.map((l, i) => {
    const bruto = importe(l);
    const descuento = Math.round((bruto * f.descuento) / 100);
    return grupo('Item',
      e('NumeroLinea', i + 1),
      e('IndicadorFacturacion', INDICADOR[l.tasa]),
      e('NombreItem', l.descripcion, 80),
      e('IndicadorBienoServicio', l.servicio ? 2 : 1),
      e('CantidadItem', l.cantidad.toFixed(2)),
      e('PrecioUnitarioItem', pesos(l.precio)),
      descuento
        ? e('DescuentoMonto', pesos(descuento)) +
            grupo('TablaSubDescuento', grupo('SubDescuento', e('TipoSubDescuento', '%'), e('SubDescuentoPorcentaje', f.descuento.toFixed(2)), e('MontoSubDescuento', pesos(descuento))))
        : '',
      e('MontoItem', pesos(bruto - descuento)),
    );
  });
  const referencia = f.modifica
    ? grupo('InformacionReferencia', e('NCFModificado', f.modifica), e('FechaNCFModificado', fechaDGII(f.fechaModifica ?? f.fecha)), e('CodigoModificacion', 1))
    : '';

  return grupo('ECF',
    grupo('Encabezado', e('Version', '1.0'), idDoc, emisor, comprador, totales),
    grupo('DetallesItems', ...items),
    referencia,
    e('FechaHoraFirma', firmado),
  );
}

/** Hora dominicana (GMT-4), como pide el formato. */
export function horaDeFirma(ahora = new Date()): string {
  const f = new Date(ahora.getTime() - 4 * 3_600_000).toISOString();
  return `${fechaDGII(f.slice(0, 10))} ${f.slice(11, 19)}`;
}

const ALGORITMO = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;
const bytes = (texto: string) => new TextEncoder().encode(texto);
const base64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const deBase64 = (texto: string) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
const huella = async (texto: string) => base64(await crypto.subtle.digest('SHA-256', bytes(texto)));

let clave: Promise<CryptoKeyPair> | undefined;
/** Clave de prueba. En producción sería el certificado digital del contribuyente. */
const clavePrueba = () =>
  (clave ??= crypto.subtle.generateKey({ ...ALGORITMO, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, false, ['sign', 'verify']));

const DS = 'http://www.w3.org/2000/09/xmldsig#';
/** El XML ya se escribe en forma canónica: sin espacios sobrantes ni etiquetas abreviadas. */
const infoFirmada = (digest: string) =>
  `<SignedInfo xmlns="${DS}"><CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"></CanonicalizationMethod><SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"></SignatureMethod><Reference URI=""><Transforms><Transform Algorithm="${DS}enveloped-signature"></Transform></Transforms><DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></DigestMethod><DigestValue>${digest}</DigestValue></Reference></SignedInfo>`;

const aBase64Normal = (texto: string) => texto.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(texto.length / 4) * 4, '=');

export async function firmarXML(xml: string): Promise<{ xml: string; codigo: string }> {
  const { privateKey, publicKey } = await clavePrueba();
  const info = infoFirmada(await huella(xml));
  const firma = base64(await crypto.subtle.sign(ALGORITMO, privateKey, bytes(info)));
  const { n, e: exponente } = await crypto.subtle.exportKey('jwk', publicKey);
  const llave = `<KeyInfo><KeyValue><RSAKeyValue><Modulus>${aBase64Normal(n!)}</Modulus><Exponent>${aBase64Normal(exponente!)}</Exponent></RSAKeyValue></KeyValue></KeyInfo>`;
  const bloque = `<Signature xmlns="${DS}">${info.replace(` xmlns="${DS}"`, '')}<SignatureValue>${firma}</SignatureValue>${llave}</Signature>`;
  // El código de seguridad son los primeros seis caracteres de SignatureValue
  return { xml: xml.replace(/<\/ECF>$/, `${bloque}</ECF>`), codigo: firma.slice(0, 6) };
}

/** Comprueba que nadie cambió el documento después de firmarlo. */
export async function firmaValida(firmado: string): Promise<boolean> {
  const dato = (etiqueta: string) => firmado.match(new RegExp(`<${etiqueta}>([^<]*)</${etiqueta}>`))?.[1] ?? '';
  const original = firmado.replace(/<Signature .*<\/Signature>/s, '');
  const digest = await huella(original);
  if (!original || digest !== dato('DigestValue')) return false;
  const sinRelleno = (t: string) => t.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  try {
    const publica = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: sinRelleno(dato('Modulus')), e: sinRelleno(dato('Exponent')) }, ALGORITMO, false, ['verify']);
    return await crypto.subtle.verify(ALGORITMO, publica, deBase64(dato('SignatureValue')), bytes(infoFirmada(digest)));
  } catch {
    return false;
  }
}

/** Algunas de las reglas por las que la DGII rechazaría el comprobante. */
export function motivosDeRechazo(f: Factura, negocio: Negocio): string[] {
  const identificar = f.tipo === '31' || totalDe(f) >= LIMITE_CONSUMO;
  return [
    !documentoValido(negocio.rnc) && 'El RNC de tu negocio no es válido.',
    !negocio.nombre.trim() && 'Falta el nombre de tu negocio.',
    !negocio.direccion.trim() && 'Falta la dirección de tu negocio.',
    identificar && !documentoValido(f.cliente.documento) && 'Falta un RNC o cédula válido del cliente.',
    identificar && !f.cliente.nombre && 'Falta el nombre del cliente.',
    (!f.lineas.length || f.lineas.some((l) => !(l.cantidad > 0))) && 'Hay artículos sin cantidad.',
    f.lineas.length > 1000 && !vaEnResumen(f) && 'El comprobante pasa de 1,000 líneas.',
    f.tipo === '34' && !f.modifica && 'La nota no dice qué comprobante corrige.',
  ].filter((m): m is string => !!m);
}

export async function crearComprobante(f: Factura, negocio: Negocio, firmado: string, conInternet: boolean): Promise<ComprobanteElectronico> {
  const { xml, codigo } = await firmarXML(generarXML(f, negocio, firmado));
  return { xml, codigo, firmado, trackId: crypto.randomUUID(), estado: conInternet ? 'en proceso' : 'contingencia' };
}

/** Datos que lleva el código QR. En producción la dirección sería la de la DGII. */
export function parametrosQR(f: Factura, negocio: Negocio): URLSearchParams {
  const p = new URLSearchParams({ RncEmisor: soloDigitos(negocio.rnc), ENCF: f.encf });
  if (!vaEnResumen(f)) {
    p.set('RncComprador', soloDigitos(f.cliente.documento));
    p.set('FechaEmision', fechaDGII(f.fecha));
  }
  p.set('MontoTotal', pesos(totalDe(f)));
  if (!vaEnResumen(f)) p.set('FechaFirma', f.ecf?.firmado ?? '');
  p.set('CodigoSeguridad', f.ecf?.codigo ?? '');
  return p;
}
