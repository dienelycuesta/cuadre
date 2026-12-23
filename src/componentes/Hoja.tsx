import { useMemo } from 'react';
import { renderSVG } from 'uqr';
import { calcular, importe, NOMBRE_TIPO, saldoDe } from '../logica/calculos';
import { parametrosQR, venceSecuencia } from '../logica/ecf';
import { fechaLarga, monto } from '../logica/formato';
import { formatoDocumento } from '../logica/validaciones';
import type { Cotizacion, Factura, Negocio } from '../tipos';
import { Estado } from './Estado';

/** El código QR abre la comprobación dentro de esta misma demostración, no la página de la DGII. */
export const enlaceQR = (f: Factura, negocio: Negocio) => `${location.origin}${location.pathname}#verificar?${parametrosQR(f, negocio)}`;

function CodigoQR({ factura, negocio }: { factura: Factura; negocio: Negocio }) {
  const svg = useMemo(() => renderSVG(enlaceQR(factura, negocio), { border: 0, blackColor: '#151113' }), [factura, negocio]);
  return (
    <div className="flex items-end gap-4 text-xs">
      <div role="img" aria-label="Código QR del comprobante" className="size-28 shrink-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="space-y-1">
        <p><span className="block text-gris">Código de Seguridad</span><strong className="numeros text-sm">{factura.ecf!.codigo}</strong></p>
        <p><span className="block text-gris">Fecha de Firma Digital</span><span className="numeros">{factura.ecf!.firmado}</span></p>
      </div>
    </div>
  );
}

/** Factura o cotización en papel. Se usa en la vista previa, al consultarla y al imprimir. */
export function Hoja({ doc, negocio }: { doc: Factura | Cotizacion; negocio: Negocio }) {
  const f = 'encf' in doc ? doc : null;
  const t = calcular(doc.lineas, doc.descuento);
  const fila = 'flex justify-between gap-6';
  const saldo = f ? saldoDe(f) : 0;
  const vence = f && venceSecuencia(f);

  return (
    <div className="mesa cuadro bg-[#f6f4f5]! p-3 sm:p-5"><article className="hoja @container bg-white p-5 border border-linea sm:p-8" aria-label={f ? `Comprobante ${f.encf}` : `Cotización ${(doc as Cotizacion).numero}`}>
      <div className="grid gap-x-8 gap-y-5 @lg:grid-cols-[1fr_auto]">
        <div className="text-sm">
          <h2 className="text-xl font-semibold">{negocio.nombre || 'Nombre del negocio'}</h2>
          <p className="text-gris">{negocio.actividad}</p>
          {negocio.sucursal && <p>Sucursal {negocio.sucursal}</p>}
          <p className="mt-2">RNC {formatoDocumento(negocio.rnc)}</p>
          <p>{negocio.direccion}</p>
          <p>{negocio.telefono}</p>
          <p>Fecha de emisión: {fechaLarga(doc.fecha)}</p>
        </div>
        <div className="text-sm @lg:text-right">
          <p className="font-semibold">{f ? NOMBRE_TIPO[f.tipo] : 'Cotización'}</p>
          <p className="numeros text-lg font-bold">{f ? f.encf : (doc as Cotizacion).numero}</p>
          {vence && <p className="text-gris">Fecha Vencimiento: {vence}</p>}
          {f?.modifica && <p>e-NCF Modificado: {f.modifica}<span className="block">Anula el NCF modificado</span></p>}
          {f && <p className="mt-2"><Estado factura={f} /></p>}
        </div>
      </div>

      <dl className="mt-6 grid gap-4 border-y border-linea py-4 text-sm @md:grid-cols-2">
        <div>
          <dt className="text-gris">Cliente</dt>
          <dd className="font-semibold">{doc.cliente.nombre || 'Consumidor final'}</dd>
          {doc.cliente.documento && <dd className="numeros">{formatoDocumento(doc.cliente.documento)}</dd>}
        </div>
        {f && (
          <div>
            <dt className="text-gris">Forma de pago</dt>
            <dd className="font-semibold">{f.vence ? 'A crédito' : f.formaPago}</dd>
            {f.vence && <dd>Pagar antes del {fechaLarga(f.vence)}</dd>}
          </div>
        )}
      </dl>

      <table className="numeros mt-5 w-full text-sm">
        <thead className="text-left text-gris">
          <tr>
            <th className="pb-2 font-medium">Descripción</th>
            <th className="pb-2 pl-3 text-right font-medium">Cant.</th>
            <th className="pb-2 pl-3 text-right font-medium">Precio</th>
            <th className="hidden pb-2 pl-3 text-right font-medium @lg:table-cell">ITBIS</th>
            <th className="pb-2 pl-3 text-right font-medium">Valor</th>
          </tr>
        </thead>
        <tbody>
          {doc.lineas.map((l) => {
            const neto = importe(l) - Math.round((importe(l) * doc.descuento) / 100);
            return (
              <tr key={l.id} className="border-t border-linea align-top">
                <td className="py-2.5 [overflow-wrap:anywhere]">{!l.tasa && <abbr title="Exento de ITBIS" className="mr-1 font-semibold no-underline">E</abbr>}{l.descripcion || <span className="text-gris">Tu artículo</span>}</td>
                <td className="py-2.5 pl-3 text-right">{l.cantidad}</td>
                <td className="py-2.5 pl-3 text-right">{monto(l.precio)}</td>
                <td className="hidden py-2.5 pl-3 text-right @lg:table-cell">{monto(Math.round((neto * l.tasa) / 100))}</td>
                <td className="py-2.5 pl-3 text-right">{monto(importe(l))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-2 flex flex-col-reverse gap-6 border-t border-tinta pt-4 @md:flex-row @md:items-end @md:justify-between">
        {f?.ecf ? <CodigoQR factura={f} negocio={negocio} /> : <span />}
        <dl className="numeros space-y-1.5 text-sm @md:w-60 @md:shrink-0">
          {t.descuento > 0 && <div className={fila}><dt className="text-gris">Descuento ({doc.descuento} %)</dt><dd>-{monto(t.descuento)}</dd></div>}
          <div className={fila}><dt className="text-gris">Subtotal</dt><dd>{monto(t.subtotal)}</dd></div>
          {t.itbis.filter((g) => g.tasa).map((g) => <div key={g.tasa} className={fila}><dt className="text-gris">ITBIS {g.tasa} %</dt><dd>{monto(g.monto)}</dd></div>)}
          <div className={`${fila} pt-1 text-xl font-bold`}><dt>Total</dt><dd>RD${monto(t.total)}</dd></div>
          {f?.pagos && saldo > 0 && (
            <>
              <div className={fila}><dt className="text-gris">Abonado</dt><dd>-{monto(t.total - saldo)}</dd></div>
              <div className={`${fila} font-semibold`}><dt>Falta por pagar</dt><dd>{monto(saldo)}</dd></div>
            </>
          )}
        </dl>
      </div>

      {f?.ecf?.estado === 'contingencia' && <p className="mt-6 text-sm font-medium">e-CF emitido en modalidad de Contingencia, el cual podrá ser consultado para su validez fiscal, a partir de las setenta y dos (72) horas.</p>}
      <p className="mt-6 text-xs text-gris">{f ? 'Documento de demostración, sin valor fiscal.' : 'Precios válidos por 15 días. Una cotización no es una factura.'}</p>
    </article></div>
  );
}
