import { estaVencida } from '../logica/calculos';
import { hoy } from '../logica/formato';
import type { Factura } from '../tipos';

const Texto = ({ texto, color = '' }: { texto: string; color?: string }) => <span className={`text-sm font-semibold whitespace-nowrap ${color}`}>{texto}</span>;

export function Estado({ factura: f }: { factura: Factura }) {
  if (f.tipo === '34') return <Texto texto="Nota de crédito" color="text-gris" />;
  if (f.estado === 'anulada') return <Texto texto="Anulada" color="text-gris" />;
  if (f.estado === 'pagada') return <Texto texto="Pagada" color="text-verde" />;
  if (estaVencida(f, hoy())) return <Texto texto="Vencida" color="text-rojo" />;
  return <Texto texto="Por cobrar" />;
}

export function EstadoDGII({ factura }: { factura: Factura }) {
  const estado = factura.ecf?.estado;
  if (estado === 'aceptado') return <Texto texto="Aceptado" color="text-verde" />;
  if (estado === 'rechazado') return <Texto texto="Rechazado" color="text-rojo" />;
  if (estado === 'contingencia') return <Texto texto="Esperando internet" />;
  return <Texto texto={estado ? 'En proceso' : 'Firmando'} color="text-gris" />;
}
