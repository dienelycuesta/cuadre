import type { Factura } from '../tipos';
import { calcular, NOMBRE_TIPO, saldoDe } from './calculos';

export function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Un texto que empieza con = + - @ podría ejecutarse como fórmula en Excel. */
const celda = (valor: string | number) => {
  const texto = typeof valor === 'string' && /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : String(valor);
  return /[",\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
};

export function facturasACSV(facturas: Factura[]): string {
  const filas = facturas.map((f) => {
    const t = calcular(f.lineas, f.descuento);
    const signo = f.tipo === '34' ? -1 : 1;
    const pesos = (centavos: number) => (centavos / 100).toFixed(2);
    return [
      f.encf, NOMBRE_TIPO[f.tipo], f.fecha, f.cliente.nombre || 'Consumidor final', f.cliente.documento,
      Number(pesos(signo * t.subtotal)), Number(pesos(signo * (t.total - t.subtotal))), Number(pesos(signo * t.total)), Number(pesos(saldoDe(f))),
      f.tipo === '34' ? `corrige ${f.modifica}` : f.estado,
    ];
  });
  const titulos = ['Número', 'Tipo', 'Fecha', 'Cliente', 'RNC o cédula', 'Subtotal', 'ITBIS', 'Total', 'Por cobrar', 'Estado'];
  // La marca del inicio hace que Excel muestre bien los acentos
  return '\uFEFF' + [titulos, ...filas].map((fila) => fila.map(celda).join(',')).join('\r\n');
}
