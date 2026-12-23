import { Plus } from 'lucide-react';
import { useState } from 'react';
import { totalDe } from '../logica/calculos';
import { dinero, fechaCorta, hoy, sumarDias } from '../logica/formato';
import { DIAS_COTIZACION } from '../logica/inicio';
import type { Cotizacion, Datos } from '../tipos';
import { Ayuda, Cifras, Filtros, Tabla } from './Tabla';

type Estado = 'esperando' | 'vencida' | 'facturada';
export const estadoDe = (c: Cotizacion): Estado => (c.factura ? 'facturada' : sumarDias(c.fecha, DIAS_COTIZACION) < hoy() ? 'vencida' : 'esperando');
const NOMBRES: Record<Estado, string> = { esperando: 'Esperando', vencida: 'Vencida', facturada: 'Facturada' };
const COLOR: Record<Estado, string> = { esperando: '', vencida: 'text-rojo', facturada: 'text-verde' };

export function Cotizaciones({ datos }: { datos: Datos }) {
  const [filtro, setFiltro] = useState<Estado | 'todas'>('todas');
  const columnas = '@2xl:grid-cols-[minmax(0,1fr)_7rem_7rem_7rem_9rem]';
  const de = (e: Estado) => datos.cotizaciones.filter((c) => estadoDe(c) === e);
  const suma = (lista: Cotizacion[]) => dinero(lista.reduce((s, c) => s + totalDe(c), 0));
  const [esperando, vencidas, facturadas] = [de('esperando'), de('vencida'), de('facturada')];
  const lista = filtro === 'todas' ? datos.cotizaciones : de(filtro);
  const todas = datos.cotizaciones.length;
  return (
    <>
      <Ayuda texto="Dale el precio a un cliente antes de vender. Si acepta, la conviertes en factura con un toque.">
        <a href="#nueva-cotizacion" className="boton"><Plus aria-hidden size={18} />Nueva cotización</a>
      </Ayuda>
      {todas > 0 && (
        <>
          <Cifras datos={[
            ['Esperando respuesta', suma(esperando), `${esperando.length} de ${todas}`],
            ['Se volvieron ventas', suma(facturadas), `${facturadas.length} de ${todas}`],
            ['Vencidas sin respuesta', suma(vencidas), `Pasaron de ${DIAS_COTIZACION} días`],
          ]} />
          <div className="mb-6"><Filtros valor={filtro} elegir={setFiltro} opciones={[['todas', 'Todas', todas], ['esperando', 'Esperando', esperando.length], ['vencida', 'Vencidas', vencidas.length], ['facturada', 'Facturadas', facturadas.length]]} /></div>
        </>
      )}
      <Tabla columnas={columnas} titulos={['Cliente', 'Número', 'Válida hasta', 'Estado', 'Total']} vacia={todas ? 'No hay cotizaciones en este grupo.' : 'Aún no has hecho cotizaciones.'}>
        {lista.map((c) => {
          const estado = estadoDe(c);
          return (
            <li key={c.numero}>
              <a href={`#${c.numero}`} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 fila ${columnas}`}>
                <span className="min-w-0"><span className="block truncate font-medium">{c.cliente.nombre || 'Sin nombre'}</span><span className="block truncate text-sm text-gris">{c.lineas.map((l) => l.descripcion).join(', ')}</span></span>
                <span className="numeros text-sm text-gris @max-2xl:order-3">{c.numero}</span>
                <span className="text-sm text-gris @max-2xl:hidden">{fechaCorta(sumarDias(c.fecha, DIAS_COTIZACION))}</span>
                <span className={`text-sm font-semibold @max-2xl:order-4 @max-2xl:text-right ${COLOR[estado]}`}>{NOMBRES[estado]}</span>
                <span className="numeros text-right font-semibold">{dinero(totalDe(c))}</span>
              </a>
            </li>
          );
        })}
      </Tabla>
    </>
  );
}
