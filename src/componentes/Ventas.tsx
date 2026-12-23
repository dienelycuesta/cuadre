import { dinero } from '../logica/formato';
import type { ventasYGastos } from '../logica/inicio';

const nombre = (mes: string, largo: 'short' | 'long') =>
  new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-DO', { month: largo }).replace('.', '');
const enMiles = (centavos: number) => (centavos ? `${(centavos / 100_000).toFixed(1)} mil` : '0');

/** Ventas y gastos por mes. El monto exacto se lee al pasar el cursor o enfocar. */
export function Ventas({ meses }: { meses: ReturnType<typeof ventasYGastos> }) {
  const mayor = Math.max(...meses.flatMap((m) => [m.ventas, m.gastos]), 1);
  const alto = (n: number) => ({ height: `${(n / mayor) * 100}%` });
  return (
    <div className="p-4">
      <p className="flex gap-5 text-sm">
        <span className="flex items-center gap-2"><span aria-hidden className="size-3 bg-rosa-viejo" />Ventas</span>
        <span className="flex items-center gap-2"><span aria-hidden className="size-3 bg-[#cfc4c8]" />Gastos</span>
      </p>
      <ul className="mt-9 flex h-44 border-b border-borde">
        {meses.map((m, i) => (
          <li key={m.mes} tabIndex={0} aria-label={`${nombre(m.mes, 'long')}: ventas ${dinero(m.ventas)}, gastos ${dinero(m.gastos)}`} className="group relative flex min-w-0 flex-1 items-end justify-center gap-0.5 hover:bg-[#f6f4f5]">
            <span className="relative w-[34%] max-w-9 bg-rosa-viejo" style={alto(m.ventas)}>
              <span aria-hidden className="numeros absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs whitespace-nowrap">{enMiles(m.ventas)}</span>
            </span>
            <span className="w-[34%] max-w-9 bg-[#cfc4c8]" style={alto(m.gastos)} />
            <span aria-hidden className={`numeros pointer-events-none absolute bottom-3 z-10 hidden bg-tinta px-3 py-2 text-sm whitespace-nowrap text-white group-hover:block group-focus-visible:block ${i < 2 ? 'left-0' : i > meses.length - 3 ? 'right-0' : ''}`}>
              Ventas {dinero(m.ventas)}<br />Gastos {dinero(m.gastos)}
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden className="mt-2 flex text-sm text-gris">{meses.map((m) => <span key={m.mes} className="flex-1 text-center">{nombre(m.mes, 'short')}</span>)}</div>
    </div>
  );
}
