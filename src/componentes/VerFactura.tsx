import { ArrowLeft, Check, Copy, FileCode, MessageCircle, Printer, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { descargar } from '../logica/archivos';
import { estaVencida, NOMBRE_TIPO, saldoDe, totalDe } from '../logica/calculos';
import { vaEnResumen } from '../logica/ecf';
import { aCentavos, dinero, fechaCorta, fechaLarga, hoy } from '../logica/formato';
import { anularFactura, pasoElPlazo, registrarPago } from '../logica/operaciones';
import { soloDigitos } from '../logica/validaciones';
import type { Cambiar, Cotizacion, Datos, Documento, Factura } from '../tipos';
import { EstadoDGII } from './Estado';
import { Hoja } from './Hoja';
import { Formulario, Ventana } from './Ventana';

/** El navegador usa el título como nombre del PDF. */
function useTitulo(titulo: string) {
  useEffect(() => {
    const antes = document.title;
    document.title = titulo;
    return () => {
      document.title = antes;
    };
  }, [titulo]);
}

/** Abre WhatsApp con el mensaje escrito. Si la ficha tiene teléfono, abre su chat; si no, se elige a quién mandarlo. */
function enlaceWhatsApp(datos: Datos, doc: Documento, texto: string) {
  const numero = soloDigitos(datos.clientes.find((c) => c.id === doc.cliente.id)?.telefono ?? '');
  return `https://wa.me/${numero.length === 10 ? `1${numero}` : ''}?text=${encodeURIComponent(`${texto}\n(Demostración, sin valor fiscal)`)}`;
}

const BotonWhatsApp = ({ href, texto }: { href: string; texto: string }) => (
  <a className="boton" href={href} target="_blank" rel="noreferrer"><MessageCircle aria-hidden size={18} />{texto}</a>
);
const Volver = ({ a, texto }: { a: string; texto: string }) => <a href={`#${a}`} className="enlace mb-2 flex items-center gap-1.5"><ArrowLeft aria-hidden size={16} />{texto}</a>;
const Imprimir = () => <button type="button" className="boton" onClick={() => window.print()}><Printer aria-hidden size={18} />Imprimir o PDF</button>;

/** El recorrido del comprobante: firmado, enviado y respondido. */
function Comprobante({ factura: f, reenviar }: { factura: Factura; reenviar: () => void }) {
  const estado = f.ecf?.estado;
  const pasos = [
    ['Firmado', !!f.ecf],
    [vaEnResumen(f) ? 'Resumen enviado' : 'Enviado', !!estado && estado !== 'contingencia'],
    [estado === 'rechazado' ? 'Rechazado' : 'Aceptado', estado === 'aceptado' || estado === 'rechazado'],
  ] as const;
  return (
    <section className="bloque mt-5">
      <div className="flex items-baseline justify-between gap-2"><h2 className="subtitulo">Envío a la DGII</h2><EstadoDGII factura={f} /></div>
      <ol className="mt-3 space-y-2">
        {pasos.map(([nombre, listo]) => (
          <li key={nombre} className={`flex items-center gap-2 ${listo ? '' : 'text-gris'}`}>
            <span aria-hidden className={`grid size-5 place-items-center rounded-full ${!listo ? 'border border-borde' : nombre === 'Rechazado' ? 'bg-rojo text-white' : 'bg-verde text-white'}`}>{listo && nombre !== 'Rechazado' && <Check size={13} strokeWidth={3} />}</span>
            {nombre}{!listo && <span className="sr-only"> (pendiente)</span>}
          </li>
        ))}
      </ol>
      {f.ecf?.motivos?.length ? <ul className="mt-3 list-disc pl-4 text-rojo">{f.ecf.motivos.map((m) => <li key={m}>{m}</li>)}</ul> : null}
      {estado === 'contingencia' && <p className="mt-3 text-gris">Se enviará sola cuando vuelva el internet. El plazo es de 72 horas.</p>}
      <p className="mt-3 text-gris">Envío simulado, para demostración.</p>
      <div className="mt-3 flex flex-col gap-2">
        {estado === 'rechazado' && <button type="button" className="boton" onClick={reenviar}><RotateCw aria-hidden size={16} />Volver a enviar</button>}
        {f.ecf && <button type="button" className="boton" onClick={() => descargar(`${f.encf}.xml`, `<?xml version="1.0" encoding="utf-8"?>${f.ecf!.xml}`, 'application/xml')}><FileCode aria-hidden size={18} />Descargar XML</button>}
      </div>
    </section>
  );
}

export function VerFactura({ factura: f, datos, cambiar }: { factura: Factura; datos: Datos; cambiar: Cambiar }) {
  const [ventana, setVentana] = useState<'pago' | 'anular' | null>(null);
  useTitulo(f.encf);
  const activa = f.tipo !== '34' && f.estado !== 'anulada';
  const saldo = saldoDe(f);
  const negocio = datos.negocio.nombre;
  const vencida = estaVencida(f, hoy());
  const mensaje = saldo
    ? `Hola${f.cliente.nombre && `, ${f.cliente.nombre}`}. Le recordamos la factura ${f.encf} de ${negocio}. Quedan ${dinero(saldo)} por pagar${f.vence ? `, ${vencida ? 'vencida desde' : 'con vencimiento'} el ${fechaLarga(f.vence)}` : ''}. Gracias.`
    : `${negocio}\n${NOMBRE_TIPO[f.tipo]} ${f.encf}\nTotal: ${dinero(totalDe(f))}\nGracias por su compra.`;

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] print:block">
      <div>
        <Hoja doc={f} negocio={datos.negocio} />
        {f.pagos && (
          <section className="no-imprimir bloque mt-5">
            <h2 className="subtitulo">Pagos recibidos</h2>
            <ul className="numeros mt-2 divide-y divide-linea">{f.pagos.map((p, i) => <li key={i} className="flex justify-between gap-4 py-2.5"><span>{fechaCorta(p.fecha)}, {p.forma}</span><strong>{dinero(p.monto)}</strong></li>)}</ul>
          </section>
        )}
      </div>

      <aside aria-label="Acciones" className="no-imprimir flex flex-col gap-3 max-lg:order-first lg:sticky lg:top-6">
        <Volver a="facturas" texto="Volver a facturas" />
        {saldo > 0 && <button type="button" className="boton boton-principal" onClick={() => setVentana('pago')}><Check aria-hidden size={18} />Registrar pago</button>}
        <BotonWhatsApp href={enlaceWhatsApp(datos, f, mensaje)} texto={saldo ? 'Recordar pago' : 'Enviar por WhatsApp'} />
        <Imprimir />
        {f.tipo !== '34' && <a className="boton" href={`#repetir/${f.encf}`}><Copy aria-hidden size={18} />Repetir factura</a>}
        {f.modifica && <a className="boton" href={`#${f.modifica}`}>Ver la factura original</a>}
        {activa && <button type="button" className="boton boton-peligro" onClick={() => setVentana('anular')}>Anular factura</button>}
        <Comprobante factura={f} reenviar={() => cambiar((d) => ({ ...d, facturas: d.facturas.map((x) => (x.encf === f.encf ? { ...x, ecf: undefined } : x)) }))} />
      </aside>

      {ventana === 'pago' && (
        <Ventana titulo="Registrar pago" cerrar={() => setVentana(null)}>
          <Formulario
            boton="Guardar pago"
            campos={[
              { nombre: 'monto', etiqueta: 'Cuánto te pagó (RD$)', tipo: 'number', ayuda: `Debe ${dinero(saldo)}. Si te dio menos, queda como abono.` },
              { nombre: 'forma', etiqueta: 'Forma de pago', opciones: ['Efectivo', 'Transferencia', 'Tarjeta', 'Cheque'].map((x) => [x, x]) },
              { nombre: 'fecha', etiqueta: 'Fecha', tipo: 'date' },
            ]}
            inicial={{ monto: String(saldo / 100), forma: 'Efectivo', fecha: hoy() }}
            guardar={(v) => {
              const monto = aCentavos(v.monto);
              if (monto <= 0) return { monto: 'El monto debe ser mayor que cero.' };
              if (monto > saldo) return { monto: `No puede pasar de ${dinero(saldo)}.` };
              cambiar((d) => registrarPago(d, f.encf, { monto, forma: v.forma, fecha: v.fecha }));
              setVentana(null);
            }}
          />
        </Ventana>
      )}
      {ventana === 'anular' && (
        <Ventana titulo="Anular factura" cerrar={() => setVentana(null)}>
          <p>Una factura emitida no se borra. Se creará una nota de crédito y lo vendido volverá al inventario.</p>
          {f.pagos && <p className="mt-2">El cliente ya te pagó una parte. Acuérdate de devolvérsela.</p>}
          {pasoElPlazo(f.fecha, hoy()) && <p className="mt-2">Pasaron más de 30 días, así que se devuelve el precio pero no el ITBIS.</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="boton boton-peligro" onClick={() => { cambiar((d) => anularFactura(d, f.encf, hoy())); setVentana(null); }}>Sí, anular</button>
            <button type="button" className="boton" onClick={() => setVentana(null)}>No, dejarla igual</button>
          </div>
        </Ventana>
      )}
    </div>
  );
}

export function VerCotizacion({ cotizacion: c, datos, cambiar }: { cotizacion: Cotizacion; datos: Datos; cambiar: Cambiar }) {
  useTitulo(c.numero);
  const texto = `${datos.negocio.nombre}\nCotización ${c.numero}\n${c.lineas.map((l) => `${l.cantidad} x ${l.descripcion}`).join('\n')}\nTotal con ITBIS: ${dinero(totalDe(c))}`;
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] print:block">
      <Hoja doc={c} negocio={datos.negocio} />
      <aside aria-label="Acciones" className="no-imprimir flex flex-col gap-3 max-lg:order-first">
        <Volver a="cotizaciones" texto="Volver a cotizaciones" />
        {c.factura
          ? <a className="boton" href={`#${c.factura}`}>Ver la factura</a>
          : <a className="boton boton-principal" href={`#convertir/${c.numero}`}><Check aria-hidden size={18} />Convertir en factura</a>}
        <BotonWhatsApp href={enlaceWhatsApp(datos, c, texto)} texto="Enviar por WhatsApp" />
        <Imprimir />
        {!c.factura && <button type="button" className="boton boton-peligro" onClick={() => { cambiar((d) => ({ ...d, cotizaciones: d.cotizaciones.filter((x) => x.numero !== c.numero) })); location.hash = 'cotizaciones'; }}>Descartar</button>}
      </aside>
    </div>
  );
}
