import { Download } from 'lucide-react';
import { useState } from 'react';
import { descargar, facturasACSV } from '../logica/archivos';
import { reporte, ultimosMeses } from '../logica/calculos';
import { dinero, hoy, mesLargo } from '../logica/formato';
import type { Datos } from '../tipos';
import { Ayuda, Barras, Cifras, enBarras } from './Tabla';

export function Reportes({ datos }: { datos: Datos }) {
  const [mes, setMes] = useState(hoy().slice(0, 7));
  const r = reporte(datos, mes);
  const [anterior] = ultimosMeses(mes, 2);
  const antes = reporte(datos, anterior);
  const frente = (ahora: number, previo: number) => (ahora === previo ? 'Igual que el mes anterior' : `${dinero(Math.abs(ahora - previo))} ${ahora > previo ? 'más' : 'menos'} que el mes anterior`);
  const delMes = datos.facturas.filter((f) => f.fecha.startsWith(mes));
  const cuenta = [
    ['Vendiste, con ITBIS', dinero(r.facturado)],
    ['ITBIS que cobraste', `-${dinero(r.itbis)}`],
    ['Gastos anotados', `-${dinero(r.gastado)}`],
  ];
  return (
    <>
      <Ayuda texto="El resultado de cada mes, listo para revisarlo con tu contador.">
        <div className="flex flex-wrap gap-2">
          <select aria-label="Mes" className="campo w-auto!" value={mes} onChange={(e) => setMes(e.target.value)}>
            {ultimosMeses(hoy().slice(0, 7), 12).reverse().map((m) => <option key={m} value={m}>{mesLargo(m)}</option>)}
          </select>
          <button type="button" className="boton" disabled={!delMes.length} onClick={() => descargar(`cuadre-${mes}.csv`, facturasACSV(delMes), 'text/csv;charset=utf-8')}>
            <Download aria-hidden size={18} />Descargar para Excel
          </button>
        </div>
      </Ayuda>
      <Cifras datos={[
        ['Vendiste', dinero(r.facturado), frente(r.facturado, antes.facturado)],
        ['Gastaste', dinero(r.gastado), frente(r.gastado, antes.gastado)],
        ['Ganancia estimada', dinero(r.ganancia), frente(r.ganancia, antes.ganancia)],
      ]} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
        <section className="bloque">
          <h2 className="subtitulo">¿Cuánto ganaste?</h2>
          <dl className="numeros mt-3">
            {cuenta.map(([nombre, valor]) => <div key={nombre} className="flex justify-between gap-4 border-b border-linea py-2.5"><dt className="text-gris">{nombre}</dt><dd>{valor}</dd></div>)}
            <div className="flex justify-between gap-4 pt-3 font-semibold"><dt>Ganancia estimada</dt><dd className={r.ganancia < 0 ? 'text-rojo' : ''}>{dinero(r.ganancia)}</dd></div>
          </dl>
          <p className="mt-3 text-sm text-gris">El ITBIS no es ganancia: se le cobra al cliente para la DGII.</p>
        </section>
        <Grupo titulo="En qué gastaste" filas={r.gastos} vacio="Sin gastos anotados este mes." />
        </div>
        <div className="space-y-5">
        <Grupo titulo="Lo que más vendiste" nota="Sin ITBIS" filas={r.productos.map((p) => ({ nombre: `${p.nombre} (${p.cantidad})`, total: p.total }))} vacio="Sin ventas este mes." />
        <Grupo titulo="Quién te compró más" nota="Sin ITBIS" filas={r.clientes} vacio="Sin ventas este mes." />
        </div>
      </div>
    </>
  );
}

function Grupo({ titulo, nota, filas, vacio }: { titulo: string; nota?: string; filas: { nombre: string; total: number }[]; vacio: string }) {
  return (
    <section className="bloque">
      <h2 className="flex subtitulo items-baseline justify-between gap-4">{titulo}{nota && <span className="text-sm font-normal text-gris">{nota}</span>}</h2>
      <Barras filas={enBarras(filas, dinero)} vacio={vacio} />
    </section>
  );
}
