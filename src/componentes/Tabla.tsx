import type { ReactNode } from 'react';

/** Panel con encabezados en computadora y filas compactas en celular. */
export function Tabla({ columnas, titulos, children, vacia }: { columnas: string; titulos: string[]; children: ReactNode[]; vacia: string }) {
  if (!children.length) return <p className="cuadro px-4 py-8 text-gris">{vacia}</p>;
  return (
    <div className="cuadro @container">
      <div aria-hidden className={`cabecera hidden gap-4 @2xl:grid ${columnas}`}>
        {titulos.map((t, i) => <span key={t} className={i === titulos.length - 1 ? 'text-right' : ''}>{t}</span>)}
      </div>
      <ul className="divide-y divide-linea">{children}</ul>
    </div>
  );
}

/** Frase corta que explica para qué sirve la pantalla, con su botón. */
export const Ayuda = ({ texto, children }: { texto: string; children?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <p className="max-w-2xl text-gris">{texto}</p>
    {children}
  </div>
);

/** Resumen del módulo: lo más importante antes de la lista. */
export const Cifras = ({ datos }: { datos: [nombre: string, valor: string, nota?: string][] }) => (
  <dl className={`cuadro mb-5 grid divide-linea max-sm:divide-y ${datos.length === 4 ? 'sm:grid-cols-2 xl:grid-cols-4 xl:divide-x' : 'sm:grid-cols-3 sm:divide-x'}`}>
    {datos.map(([nombre, valor, nota]) => (
      <div key={nombre} className="min-w-0 px-4 py-3 max-sm:flex max-sm:flex-wrap max-sm:items-baseline max-sm:justify-between max-sm:gap-x-4">
        <dt className="text-sm text-gris">{nombre}</dt>
        <dd className="numeros text-lg font-semibold sm:mt-0.5 sm:text-xl">{valor}</dd>
        {nota && <dd className="mt-0.5 text-sm text-gris max-sm:hidden">{nota}</dd>}
      </div>
    ))}
  </dl>
);

export function Filtros<T extends string>({ opciones, valor, elegir }: { opciones: [valor: T, nombre: string, cuantos: number][]; valor: T; elegir: (v: T) => void }) {
  return (
    <div role="group" aria-label="Filtrar" className="flex flex-wrap gap-x-3">
      {opciones.map(([v, nombre, cuantos]) => (
        <button key={v} type="button" aria-pressed={valor === v} onClick={() => elegir(v)} className="min-h-11 border-b-2 border-transparent px-1 text-sm font-medium lg:min-h-10 text-gris hover:text-tinta aria-pressed:border-rosa-viejo aria-pressed:font-semibold aria-pressed:text-tinta">
          {nombre} <span className="numeros text-sm font-normal">{cuantos}</span>
        </button>
      ))}
    </div>
  );
}

export const Buscador = ({ texto, valor, cambiar }: { texto: string; valor: string; cambiar: (v: string) => void }) => (
  <input type="search" aria-label={texto} placeholder={texto} className="campo sm:max-w-64" value={valor} onChange={(e) => cambiar(e.target.value)} />
);

/** Lista con una barra que compara los montos. */
export function Barras({ filas, vacio }: { filas: { nombre: string; total: string; parte: number }[]; vacio: string }) {
  if (!filas.length) return <p className="mt-3 text-gris">{vacio}</p>;
  return (
    <ul className="mt-3 space-y-3">
      {filas.map((f) => (
        <li key={f.nombre}>
          <span className="flex justify-between gap-4"><span className="min-w-0 truncate">{f.nombre}</span><span className="numeros font-semibold">{f.total}</span></span>
          <span aria-hidden className="mt-1 block h-1.5 bg-[#f1edef]"><span className="block h-full bg-rosa-viejo" style={{ width: `${f.parte * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

export const enBarras = (filas: { nombre: string; total: number }[], mostrar: (n: number) => string, cuantas = 6) =>
  filas.slice(0, cuantas).map((f) => ({ nombre: f.nombre, total: mostrar(f.total), parte: Math.max(0, f.total) / Math.max(filas[0].total, 1) }));
