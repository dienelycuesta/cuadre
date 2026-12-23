import { totalDe } from '../logica/calculos';
import { dinero, fechaCorta } from '../logica/formato';
import type { Factura } from '../tipos';
import { Estado } from './Estado';

export const nombreCliente = (f: Factura) => f.cliente.nombre || 'Consumidor final';

const COLUMNAS = '@2xl:grid-cols-[minmax(0,1fr)_9rem_5rem_8rem_8rem]';

export function Lista({ facturas, vacia, suelta, deCliente }: { facturas: Factura[]; vacia: string; /** Ya está dentro de un cuadro. */ suelta?: boolean; /** Muestra lo vendido en lugar del nombre. */ deCliente?: boolean }) {
  if (!facturas.length) return <p className={`${suelta ? '' : 'cuadro '}px-4 py-8 text-gris`}>{vacia}</p>;
  return (
    <div className={`@container ${suelta ? "" : "cuadro"}`}>
      <div aria-hidden className={`cabecera hidden gap-4 @2xl:grid ${COLUMNAS}`}>
        <span>{deCliente ? 'Qué compró' : 'Cliente'}</span>
        <span>Número</span>
        <span>Fecha</span>
        <span>Estado</span>
        <span className="text-right">Total</span>
      </div>
      <ul className="divide-y divide-linea">
        {facturas.map((f) => (
          <li key={f.encf}>
            <a href={`#${f.encf}`} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 fila ${COLUMNAS}`}>
              <span className="truncate font-medium">{deCliente ? f.lineas.map((l) => l.descripcion).join(', ') : nombreCliente(f)}</span>
              <span className="numeros text-sm text-gris @max-2xl:order-3">{f.encf}</span>
              <span className="text-sm text-gris @max-2xl:hidden">{fechaCorta(f.fecha)}</span>
              <span className="@max-2xl:order-4 @max-2xl:justify-self-end"><Estado factura={f} /></span>
              <span className={`numeros text-right font-semibold ${f.tipo !== '34' && f.estado === 'anulada' ? 'text-gris line-through' : ''}`}>
                {f.tipo === '34' && '-'}
                {dinero(totalDe(f))}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
