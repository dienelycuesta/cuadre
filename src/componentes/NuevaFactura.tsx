import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { calcular, NOMBRE_TIPO, siguienteCotizacion, siguienteEncf } from '../logica/calculos';
import { lineaDe, nuevaLinea } from '../logica/datos';
import { aCentavos, dinero, fechaLarga, hoy, sumarDias } from '../logica/formato';
import { sinExistencia } from '../logica/operaciones';
import { documentoValido, formatoDocumento, validar, type Errores } from '../logica/validaciones';
import type { Cliente, Cotizacion, Datos, Documento, Factura, Linea, Tasa } from '../tipos';
import { Hoja } from './Hoja';

export type Partida = Partial<Pick<Documento, 'lineas' | 'descuento'>> & { cliente: Cliente; numero?: string };

interface Props {
  datos: Datos;
  /** Sin esto, se está haciendo una cotización. */
  facturar?: (factura: Factura, cotizacion?: string) => void;
  cotizar?: (cotizacion: Cotizacion) => void;
  /** Punto de partida: una cotización, una factura que se repite o un cliente. */
  origen?: Partida;
}

const FORMAS = ['Efectivo', 'Transferencia', 'Tarjeta', 'Cheque'];

export function NuevaFactura({ datos, facturar, cotizar, origen }: Props) {
  const [cliente, setCliente] = useState<Cliente>(origen?.cliente ?? { nombre: '', documento: '' });
  const [tipo, setTipo] = useState<'31' | '32'>(facturar && origen?.cliente.documento ? '31' : '32');
  const [lineas, setLineas] = useState<Linea[]>(() => origen?.lineas ?? [nuevaLinea()]);
  const [descuento, setDescuento] = useState(origen?.descuento ?? 0);
  const [formaPago, setFormaPago] = useState(FORMAS[0]);
  const [plazo, setPlazo] = useState(0);
  const [intentado, setIntentado] = useState(false);

  const total = calcular(lineas, descuento).total;
  const falta = facturar && sinExistencia(datos.productos, lineas);
  const errores: Errores = intentado ? validar(facturar ? tipo : '32', cliente, lineas, facturar ? total : 0) : {};
  const base = { fecha: hoy(), cliente, lineas, descuento };
  const doc: Factura | Cotizacion = facturar
    ? { ...base, encf: siguienteEncf(tipo, datos.facturas), tipo, formaPago, estado: plazo ? 'pendiente' : 'pagada', ...(plazo && { vence: sumarDias(hoy(), plazo) }) }
    : { ...base, numero: siguienteCotizacion(datos.cotizaciones) };

  const cambiarLinea = (id: string, cambio: Partial<Linea>) => setLineas(lineas.map((l) => (l.id === id ? { ...l, ...cambio } : l)));

  /** Al escribir el nombre de un producto conocido, se llenan su precio y su ITBIS. */
  const describir = (l: Linea, descripcion: string) => {
    const p = datos.productos.find((x) => x.nombre.toLowerCase() === descripcion.trim().toLowerCase());
    cambiarLinea(l.id, p ? { ...lineaDe(p, l.cantidad), id: l.id, servicio: p.existencia === null } : { descripcion, productoId: undefined, servicio: undefined });
  };
  const nombrar = (nombre: string) => {
    const c = datos.clientes.find((x) => x.nombre.toLowerCase() === nombre.trim().toLowerCase());
    setCliente(c ? { id: c.id, nombre: c.nombre, documento: c.documento } : { nombre, documento: cliente.id ? '' : cliente.documento });
    if (c && facturar) setTipo(c.documento ? '31' : '32');
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    const [primero] = Object.keys(validar(facturar ? tipo : '32', cliente, lineas, facturar ? total : 0));
    if (primero || falta) return document.getElementById(primero ?? 'lineas')?.focus();
    const listo = { ...doc, cliente: { ...cliente, nombre: cliente.nombre.trim(), documento: formatoDocumento(cliente.documento.trim()) } };
    if (facturar) facturar(listo as Factura, origen?.numero);
    else cotizar?.(listo as Cotizacion);
  };

  if (facturar && !documentoValido(datos.negocio.rnc)) {
    return (
      <div className="bloque">
        <h2 className="subtitulo">Primero, los datos de tu negocio</h2>
        <p className="mt-1 mb-4 text-gris">Cada factura lleva tu nombre, tu RNC o cédula y tu dirección.</p>
        <a href="#negocio" className="boton boton-principal">Completar mis datos</a>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <form onSubmit={enviar} noValidate className="bloque">
        {facturar && (
          <fieldset className="mb-6">
            <legend className="etiqueta">¿Para quién es?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([['32', 'Una persona', 'Factura de consumo'], ['31', 'Una empresa', 'Crédito fiscal, con RNC']] as const).map(([valor, nombre, ayuda]) => (
                <label key={valor} title={NOMBRE_TIPO[valor]} className="flex cursor-pointer items-center gap-3 rounded-sm border border-borde p-3 text-sm has-checked:border-rosa-viejo has-checked:bg-rosa-claro">
                  <input type="radio" name="tipo" className="accent-tinta" checked={tipo === valor} onChange={() => setTipo(valor)} />
                  <span><strong className="block">{nombre}</strong>{ayuda}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {([['nombre', 'Cliente'], ['documento', 'RNC o cédula']] as const).map(([campo, etiqueta]) => (
            <div key={campo}>
              <label htmlFor={campo} className="etiqueta">{etiqueta}{(tipo === '32' || !facturar) && <span className="font-normal text-gris"> (opcional)</span>}</label>
              <input
                id={campo} list={campo === 'nombre' ? 'clientes' : undefined} inputMode={campo === 'documento' ? 'numeric' : undefined}
                autoComplete="off" className="campo numeros" value={cliente[campo]}
                aria-invalid={!!errores[campo]} aria-describedby={errores[campo] ? `error-${campo}` : undefined}
                onChange={(e) => (campo === 'nombre' ? nombrar(e.target.value) : setCliente({ ...cliente, documento: e.target.value }))}
                onBlur={() => campo === 'documento' && setCliente((c) => ({ ...c, documento: formatoDocumento(c.documento) }))}
              />
              {errores[campo] && <p id={`error-${campo}`} className="error">{errores[campo]}</p>}
            </div>
          ))}
          <datalist id="clientes">{datos.clientes.map((c) => <option key={c.id} value={c.nombre} />)}</datalist>
        </div>

        <fieldset className="mt-6">
          <legend className="etiqueta">{facturar ? '¿Qué vendiste?' : '¿Qué vas a cotizar?'}</legend>
          <datalist id="productos">{datos.productos.map((p) => <option key={p.id} value={p.nombre}>{dinero(p.precio)}</option>)}</datalist>
          <ul className="divide-y divide-linea border-y border-linea">
            {lineas.map((l, i) => {
              const existencia = datos.productos.find((p) => p.id === l.productoId)?.existencia;
              return (
                <li key={l.id} className="py-4">
                  <div className="flex gap-2">
                    <input
                      id={i === 0 ? 'lineas' : undefined} list="productos" autoComplete="off" aria-label={`Artículo ${i + 1}`}
                      placeholder={datos.productos.length ? 'Elige un producto o escribe' : 'Escribe el artículo'}
                      className="campo" value={l.descripcion} onChange={(e) => describir(l, e.target.value)}
                    />
                    {lineas.length > 1 && <button type="button" aria-label={`Quitar el artículo ${i + 1}`} className="grid size-12 shrink-0 place-items-center text-gris hover:text-rojo" onClick={() => setLineas(lineas.filter((x) => x.id !== l.id))}><Trash2 aria-hidden size={18} /></button>}
                  </div>
                  <div className="mt-2 grid grid-cols-[4.5rem_1fr_6.5rem] gap-2">
                    <label className="text-sm text-gris">Cantidad
                      <input type="number" min="0" step="any" className="campo numeros text-tinta" value={l.cantidad || ''} onChange={(e) => cambiarLinea(l.id, { cantidad: Math.max(0, Number(e.target.value) || 0) })} />
                    </label>
                    <label className="text-sm text-gris">Precio sin ITBIS
                      <input key={l.productoId} type="number" min="0" step="0.01" placeholder="0.00" className="campo numeros text-tinta" defaultValue={l.precio ? l.precio / 100 : ''} onChange={(e) => cambiarLinea(l.id, { precio: aCentavos(e.target.value) })} />
                    </label>
                    <label className="text-sm text-gris">ITBIS
                      <select className="campo text-tinta" value={l.tasa} onChange={(e) => cambiarLinea(l.id, { tasa: Number(e.target.value) as Tasa })}>
                        <option value={18}>18 %</option>
                        <option value={16}>16 %</option>
                        <option value={0}>No lleva</option>
                      </select>
                    </label>
                  </div>
                  {typeof existencia === 'number' && <p className={`mt-2 text-sm ${falta?.id === l.productoId ? 'font-medium text-rojo' : 'text-gris'}`}>{falta?.id === l.productoId ? `No alcanza: solo tienes ${existencia}.` : `Tienes ${existencia}.`}</p>}
                </li>
              );
            })}
          </ul>
          {errores.lineas && <p className="error">{errores.lineas}</p>}
          <button type="button" className="boton mt-3" onClick={() => setLineas([...lineas, nuevaLinea()])}><Plus aria-hidden size={18} />Agregar otro artículo</button>
        </fieldset>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="descuento" className="etiqueta">Descuento (%)</label>
            <input id="descuento" type="number" min="0" max="100" className="campo numeros" value={descuento || ''} placeholder="0" onChange={(e) => setDescuento(Math.min(100, Math.max(0, Number(e.target.value) || 0)))} />
          </div>
          {facturar && (
            <>
              <div>
                <label htmlFor="plazo" className="etiqueta">¿Cuándo paga?</label>
                <select id="plazo" className="campo" value={plazo} onChange={(e) => setPlazo(Number(e.target.value))}>
                  <option value={0}>Ya pagó</option>
                  {[7, 15, 30, 60].map((d) => <option key={d} value={d}>En {d} días</option>)}
                </select>
              </div>
              {plazo ? (
                <p className="self-end pb-2.5 text-sm text-gris">Vence el {fechaLarga(sumarDias(hoy(), plazo))}</p>
              ) : (
                <div>
                  <label htmlFor="pago" className="etiqueta">Forma de pago</label>
                  <select id="pago" className="campo" value={formaPago} onChange={(e) => setFormaPago(e.target.value)}>{FORMAS.map((f) => <option key={f}>{f}</option>)}</select>
                </div>
              )}
            </>
          )}
        </div>

        <button className="boton boton-principal mt-6 w-full text-base!">{facturar ? 'Crear factura' : 'Guardar cotización'} por {dinero(total)}</button>
      </form>

      <section aria-label="Vista previa" className="lg:sticky lg:top-20">
        <h2 className="sr-only">Así se verá la factura</h2>
        <Hoja doc={doc} negocio={datos.negocio} />
      </section>
    </div>
  );
}
