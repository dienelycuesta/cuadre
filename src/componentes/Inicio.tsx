import { Check, ChevronRight, FileText, PackagePlus, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { reporte } from '../logica/calculos';
import { dinero, fechaLarga, hoy } from '../logica/formato';
import { comparar, pendientes, porCobrar, ventasYGastos } from '../logica/inicio';
import { documentoValido } from '../logica/validaciones';
import type { Datos } from '../tipos';
import { Lista } from './Lista';
import { Barras, enBarras } from './Tabla';
import { Ventas } from './Ventas';

/** Los tres pasos para un negocio que empieza. */
function PrimerosPasos({ datos }: { datos: Datos }) {
  const pasos = [
    ['Escribe los datos de tu negocio', 'negocio', documentoValido(datos.negocio.rnc)],
    ['Agrega lo que vendes', 'productos', datos.productos.length > 0],
    ['Haz tu primera factura', 'nueva', datos.facturas.length > 0],
  ] as const;
  return (
    <Seccion titulo="Empieza en tres pasos">
      <ol className="divide-y divide-linea">
        {pasos.map(([texto, enlace, listo], i) => (
          <li key={enlace}>
            <a href={`#${enlace}`} className="fila flex min-h-14 items-center gap-3 font-medium">
              <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold ${listo ? 'border-verde bg-verde text-white' : 'border-borde'}`}>{listo ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
              {texto}{listo && <span className="sr-only"> (listo)</span>}
              <ChevronRight aria-hidden size={18} className="ml-auto text-gris" />
            </a>
          </li>
        ))}
      </ol>
    </Seccion>
  );
}

const Seccion = ({ titulo, enlace, children }: { titulo: string; enlace?: [string, string]; children: ReactNode }) => (
  <section className="cuadro">
    <div className="cabecera flex items-center justify-between gap-4">
      <h2>{titulo}</h2>
      {enlace && <a href={`#${enlace[0]}`} className="enlace font-medium">{enlace[1]}</a>}
    </div>
    {children}
  </section>
);

const ATAJOS = [
  ['nueva-cotizacion', 'Hacer cotización', FileText],
  ['gastos', 'Anotar gasto', Wallet],
  ['productos', 'Recibir mercancía', PackagePlus],
] as const;

const saludo = () => {
  const hora = new Date().getHours();
  return hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
};

/** Cuánto cambió frente a los mismos días del mes anterior. */
function Cambio({ ahora, antes, menosEsMejor }: { ahora: number; antes: number; menosEsMejor?: boolean }) {
  if (ahora === antes) return <>Igual que el mes pasado a esta fecha</>;
  const sube = ahora > antes;
  return <><span className={`font-semibold ${sube !== !!menosEsMejor ? 'text-verde' : 'text-rojo'}`}>{dinero(Math.abs(ahora - antes))} {sube ? 'más' : 'menos'}</span> que el mes pasado a esta fecha</>;
}

export function Inicio({ datos }: { datos: Datos }) {
  if (!datos.facturas.length) return <div className="max-w-2xl"><PrimerosPasos datos={datos} /></div>;

  const { ahora, antes } = comparar(datos, hoy());
  const tareas = pendientes(datos, hoy());
  const cobrar = porCobrar(datos, hoy());
  const masVendido = reporte(datos, hoy().slice(0, 7)).productos;
  const cifras: [string, number, ReactNode][] = [
    ['Vendiste este mes', ahora.facturado, <Cambio ahora={ahora.facturado} antes={antes.facturado} />],
    ['Gastaste', ahora.gastado, <Cambio ahora={ahora.gastado} antes={antes.gastado} menosEsMejor />],
    ['Ganancia estimada', ahora.ganancia, <Cambio ahora={ahora.ganancia} antes={antes.ganancia} />],
  ];
  const tramos = [
    ['Vencido', cobrar.vencido, 'bg-rojo'],
    ['Vence en 7 días', cobrar.semana, 'bg-rosa-viejo'],
    ['Más adelante', cobrar.despues, 'bg-[#cfc4c8]'],
  ] as const;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h2 className="text-2xl font-semibold">{saludo()}, {datos.negocio.nombre}</h2>
          <p className="mt-0.5 text-gris">{fechaLarga(hoy())}{datos.muestra && <>. Negocio de ejemplo, <a href="#negocio" className="enlace">usar el mío</a></>}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ATAJOS.map(([enlace, texto, Icono]) => <a key={enlace} href={`#${enlace}`} className="boton"><Icono aria-hidden size={17} />{texto}</a>)}
        </div>
      </div>

      <dl className="cuadro mb-5 grid divide-linea max-md:divide-y md:grid-cols-3 md:divide-x">
        {cifras.map(([nombre, valor, nota]) => (
          <div key={nombre} className="px-5 py-4">
            <dt className="text-gris">{nombre}</dt>
            <dd className={`numeros mt-1 text-[1.75rem] leading-tight font-semibold ${valor < 0 ? 'text-rojo' : ''}`}>{dinero(valor)}</dd>
            <dd className="mt-1 text-sm text-gris">{nota}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Seccion titulo="Ventas y gastos, últimos 6 meses" enlace={['reportes', 'Ver reportes']}><Ventas meses={ventasYGastos(datos, hoy().slice(0, 7), 6)} /></Seccion>

        <div className="max-xl:order-first [&>section]:h-full">
          <Seccion titulo={tareas.length ? `Pendientes de hoy (${tareas.length})` : 'Pendientes de hoy'}>
            {tareas.length ? (
              <ul className="divide-y divide-linea">
                {tareas.slice(0, 4).map((t) => (
                  <li key={t.texto + t.enlace}>
                    <a href={`#${t.enlace}`} className="fila flex items-center justify-between gap-4">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{t.texto}</span>
                        <span className={`block truncate text-sm ${t.urgente ? 'font-medium text-rojo' : 'text-gris'}`}>{t.detalle}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-[#8f3f58]">{t.accion}<ChevronRight aria-hidden size={16} /></span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : <p className="flex items-center gap-2 p-4"><Check aria-hidden size={18} className="text-verde" />Todo al día. No tienes nada pendiente.</p>}
          </Seccion>
        </div>

        <Seccion titulo="Últimas facturas" enlace={['facturas', 'Ver todas']}><Lista suelta facturas={datos.facturas.slice(0, 6)} vacia="" /></Seccion>

        <div className="space-y-5">
          <Seccion titulo="Por cobrar" enlace={['clientes', 'Ver clientes']}>
            <div className="p-4">
              <p className="numeros text-xl font-semibold">{dinero(cobrar.total)}</p>
              {cobrar.total > 0 ? (
                <>
                  <div aria-hidden className="mt-3 flex h-2.5 gap-0.5">{tramos.map(([n, valor, color]) => valor > 0 && <span key={n} className={color} style={{ flex: valor }} />)}</div>
                  <dl className="mt-3 space-y-1.5">
                    {tramos.map(([n, valor, color]) => <div key={n} className="flex items-center gap-2"><span aria-hidden className={`size-2.5 ${color}`} /><dt>{n}</dt><dd className="numeros ml-auto font-medium">{dinero(valor)}</dd></div>)}
                  </dl>
                </>
              ) : <p className="mt-1 text-gris">Todas tus facturas están cobradas.</p>}
            </div>
          </Seccion>
          <Seccion titulo="Lo más vendido este mes" enlace={['productos', 'Ver productos']}>
            <div className="px-4 pt-1 pb-4"><Barras filas={enBarras(masVendido, dinero, 3)} vacio="Aún no hay ventas este mes." /></div>
          </Seccion>
        </div>
      </div>
    </>
  );
}
