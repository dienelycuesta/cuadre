import { Download } from 'lucide-react';
import { useState } from 'react';
import { descargar, facturasACSV } from '../logica/archivos';
import { sinAcentos } from '../logica/asistente';
import { estaVencida, pendientesDeCobro, resumenDelMes, saldoDe } from '../logica/calculos';
import { dinero, hoy, mesLargo, nombreMes } from '../logica/formato';
import { soloDigitos } from '../logica/validaciones';
import type { Factura } from '../tipos';
import { Lista, nombreCliente } from './Lista';
import { Buscador, Cifras, Filtros } from './Tabla';

const FILTROS = {
  todas: ['Todas', () => true],
  pendiente: ['Por cobrar', (f: Factura) => saldoDe(f) > 0],
  vencida: ['Vencidas', (f: Factura) => estaVencida(f, hoy())],
  pagada: ['Pagadas', (f: Factura) => f.tipo !== '34' && f.estado === 'pagada'],
  anulada: ['Anuladas', (f: Factura) => f.estado === 'anulada'],
  notas: ['Notas de crédito', (f: Factura) => f.tipo === '34'],
} as const;
type Filtro = keyof typeof FILTROS;

export function Historial({ facturas }: { facturas: Factura[] }) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [mes, setMes] = useState('');
  const [buscar, setBuscar] = useState('');
  const texto = sinAcentos(buscar.trim());
  const digitos = soloDigitos(texto);

  const encontradas = facturas.filter(
    (f) =>
      f.fecha.startsWith(mes) &&
      (!texto || sinAcentos(`${f.encf} ${nombreCliente(f)}`).includes(texto) || (digitos.length > 2 && soloDigitos(f.cliente.documento).includes(digitos))),
  );
  const lista = encontradas.filter(FILTROS[filtro][1]);
  const meses = [...new Set(facturas.map((f) => f.fecha.slice(0, 7)))].sort().reverse();

  const { lista: pendientes, total } = pendientesDeCobro(facturas);
  const vencidas = pendientes.filter((f) => estaVencida(f, hoy()));
  const esteMes = resumenDelMes({ facturas, gastos: [] }, hoy().slice(0, 7));
  const cuantas = (n: number) => `${n} ${n === 1 ? 'factura' : 'facturas'}`;

  return (
    <>
      <Cifras datos={[
        [`Facturado en ${nombreMes()}`, dinero(esteMes.facturado), cuantas(esteMes.cantidad)],
        ['Por cobrar', dinero(total), cuantas(pendientes.length)],
        ['Vencido', dinero(vencidas.reduce((s, f) => s + saldoDe(f), 0)), cuantas(vencidas.length)],
      ]} />
      <div className="mb-3 flex flex-wrap gap-3">
        <Buscador texto="Cliente, RNC o número" valor={buscar} cambiar={setBuscar} />
        <select aria-label="Mes" className="campo sm:w-auto!" value={mes} onChange={(e) => setMes(e.target.value)}>
          <option value="">Todos los meses</option>
          {meses.map((m) => <option key={m} value={m}>{mesLargo(m)}</option>)}
        </select>
        <button type="button" className="boton sm:ml-auto" disabled={!lista.length} onClick={() => descargar(`cuadre-facturas-${mes || hoy()}.csv`, facturasACSV(lista), 'text/csv;charset=utf-8')}><Download aria-hidden size={18} />Descargar para Excel</button>
      </div>
      <Filtros valor={filtro} elegir={setFiltro} opciones={(Object.keys(FILTROS) as Filtro[]).map((v) => [v, FILTROS[v][0], encontradas.filter(FILTROS[v][1]).length])} />
      <div className="mt-6"><Lista facturas={lista} vacia="No hay facturas con esos datos. Prueba otra búsqueda o filtro." /></div>
    </>
  );
}
