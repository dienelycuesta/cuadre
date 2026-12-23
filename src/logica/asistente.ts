import type { Datos } from '../tipos';
import { esVenta, estaVencida, pendientesDeCobro, reporte, resumenDeCliente, saldoDe, siguienteEncf, totalDe } from './calculos';
import { dinero, fechaLarga, mesLargo } from './formato';

/**
 * Asistente con respuestas programadas: busca palabras clave y contesta con los datos del negocio.
 * Nada sale del navegador. Un modelo de inteligencia artificial podría reemplazar a `responder` más adelante.
 */
export interface Respuesta {
  texto: string;
  enlace?: [direccion: string, texto: string];
}

export const POCAS = 5;
export const SUGERENCIAS = ['¿Quién me debe?', '¿Cuánto vendí este mes?', '¿Qué se está acabando?', '¿Cómo anulo una factura?', '¿Qué tipo de factura hago?'];

export const sinAcentos = (texto: string) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const enumerar = (partes: string[]) => new Intl.ListFormat('es').format(partes);

interface Tema {
  /** Cada grupo suma un punto si aparece alguna de sus palabras; todos son necesarios. */
  palabras: string[][];
  responder: (d: Datos, hoy: string) => Respuesta;
}

const fijo = (texto: string, enlace?: Respuesta['enlace']) => () => ({ texto, enlace });

const TEMAS: Tema[] = [
  // Cómo se hace
  { palabras: [['anul', 'cancel', 'borrar', 'elimin', 'devol', 'equivoc', 'error'], ['factura', 'venta', 'comprobante', 'devol', 'equivoc']],
    responder: fijo('Una factura emitida no se borra: se corrige con una nota de crédito. Abre la factura, toca Anular factura y confirma. Lo vendido vuelve al inventario. Si pasaron más de 30 días, se devuelve el precio pero no el ITBIS.', ['facturas', 'Ir a Facturas']) },
  { palabras: [['tipo', 'cual', 'diferencia', 'credito fiscal', 'consumo'], ['factura', 'comprobante', 'credito fiscal', 'consumo']],
    responder: fijo('Si le vendes a una persona, haz una factura de consumo. Si le vendes a una empresa que necesita sustentar gastos, haz una de crédito fiscal y pide su RNC. Desde RD$250,000 siempre hay que identificar al cliente.', ['nueva', 'Crear factura']) },
  { palabras: [['abon', 'pago parcial', 'parte del pago', 'registrar un pago', 'me pago', 'me pagaron']],
    responder: fijo('Abre la factura y toca Registrar pago. Escribe cuánto te dio el cliente. Si no es todo, queda como abono y el sistema calcula lo que falta.', ['facturas', 'Ir a Facturas']) },
  { palabras: [['cotiza', 'presupuesto', 'proforma']],
    responder: fijo('Una cotización le muestra el precio al cliente sin cobrar ni mover el inventario. Cuando acepte, ábrela y toca Convertir en factura.', ['cotizaciones', 'Ir a Cotizaciones']) },
  { palabras: [['internet', 'conexion', 'luz', 'contingencia', 'offline']],
    responder: fijo('Puedes seguir facturando sin internet. La factura queda en contingencia y lleva una leyenda. Cuando vuelve la conexión, se envía sola. El plazo de la DGII para enviarlas es de 72 horas.') },
  { palabras: [['rechaz']],
    responder: fijo('Si un comprobante sale rechazado, ábrelo para ver el motivo. Corrige el dato y toca Volver a enviar. Un comprobante rechazado no sirve para sustentar crédito fiscal.', ['facturas', 'Ir a Facturas']) },
  { palabras: [['encf', 'e-ncf', 'ncf', 'numero de comprobante', 'secuencia']],
    responder: (d) => ({ texto: `Es el número que identifica cada comprobante: la letra E, dos dígitos del tipo y diez de secuencia. El sistema lo pone solo. Tu próxima factura de consumo será la ${siguienteEncf('32', d.facturas)}.` }) },
  { palabras: [['firma', 'certificado', 'autoriz', 'xml', 'factura electronica', 'facturacion electronica', 'dgii']],
    responder: fijo('En una factura electrónica el sistema crea un archivo XML, lo firma y lo envía a la DGII, que lo acepta o lo rechaza. Aquí el envío es simulado. Para emitir de verdad necesitas un certificado digital y la autorización de la DGII.') },
  { palabras: [['respald', 'copia', 'perder', 'otra computadora', 'otro celular', 'guardan']],
    responder: fijo('Tus datos se guardan solo en este navegador. En Mi negocio puedes descargar una copia de seguridad y abrirla en otro equipo. Hazlo cada semana.', ['negocio', 'Ir a Mi negocio']) },
  { palabras: [['excel', 'contador', 'contable', 'descargar', 'exportar']],
    responder: fijo('En Reportes eliges el mes y descargas las facturas en un archivo que abre en Excel, listo para tu contador.', ['reportes', 'Ir a Reportes']) },
  { palabras: [['agreg', 'crear', 'nuevo', 'nueva', 'registr', 'anot', 'como hago', 'hacer'], ['producto', 'articulo', 'servicio']],
    responder: fijo('En Productos toca Nuevo producto y escribe el nombre, el precio sin ITBIS y cuántos tienes. Si es un servicio, deja la existencia vacía.', ['productos', 'Ir a Productos']) },
  { palabras: [['llego', 'entro', 'recibi', 'compre'], ['mercancia', 'producto', 'inventario']],
    responder: fijo('En Productos toca el producto y luego Entró mercancía. Escribe cuántos llegaron y cuánto pagaste: el inventario sube y el gasto se anota solo.', ['productos', 'Ir a Productos']) },
  { palabras: [['repet', 'duplic', 'misma', 'igual que'], ['factura']],
    responder: fijo('Abre la factura y toca Repetir factura. Se crea una nueva con el mismo cliente y los mismos artículos, y puedes cambiar lo que quieras.', ['facturas', 'Ir a Facturas']) },
  { palabras: [['agreg', 'crear', 'nuevo', 'registr'], ['cliente']],
    responder: fijo('En Clientes toca Nuevo cliente. También se agregan solos cuando escribes su nombre en una factura.', ['clientes', 'Ir a Clientes']) },
  { palabras: [['agreg', 'registr', 'anot', 'como'], ['gasto']],
    responder: fijo('En Gastos toca Nuevo gasto y escribe en qué gastaste y cuánto. Así el sistema calcula tu ganancia.', ['gastos', 'Ir a Gastos']) },
  { palabras: [['crear', 'nueva', 'hago', 'hacer', 'emitir'], ['factura', 'venta']],
    responder: fijo('Toca Nueva factura, elige si es para una persona o una empresa, agrega lo que vendiste y toca Crear factura.', ['nueva', 'Crear factura']) },

  // Con los datos del negocio
  { palabras: [['vencid', 'atrasad']],
    responder: (d, hoy) => {
      const lista = d.facturas.filter((f) => estaVencida(f, hoy));
      return lista.length
        ? { texto: `Tienes ${lista.length} ${lista.length === 1 ? 'factura vencida' : 'facturas vencidas'}: ${enumerar(lista.slice(0, 5).map((f) => `${f.cliente.nombre || 'Consumidor final'}, ${dinero(saldoDe(f))}`))}. Ábrela para mandarle un recordatorio por WhatsApp.`, enlace: [lista[0].encf, 'Abrir la más atrasada'] }
        : { texto: 'No tienes facturas vencidas.' };
    } },
  { palabras: [['debe', 'deuda', 'por cobrar', 'pendiente', 'cobrar', 'fiado']],
    responder: (d) => {
      const { lista, total } = pendientesDeCobro(d.facturas);
      if (!lista.length) return { texto: 'Nadie te debe. Todo está cobrado.' };
      const porCliente = new Map<string, number>();
      for (const f of lista) porCliente.set(f.cliente.nombre || 'Consumidor final', (porCliente.get(f.cliente.nombre || 'Consumidor final') ?? 0) + saldoDe(f));
      const orden = [...porCliente].sort((a, b) => b[1] - a[1]).slice(0, 5);
      return { texto: `Te deben ${dinero(total)} en total: ${enumerar(orden.map(([n, m]) => `${n}, ${dinero(m)}`))}.`, enlace: ['facturas', 'Ver facturas'] };
    } },
  { palabras: [['acab', 'agot', 'inventario', 'existencia', 'queda', 'comprar', 'reponer', 'stock']],
    responder: (d) => {
      const pocos = d.productos.filter((p) => p.existencia !== null && p.existencia <= POCAS);
      return { texto: pocos.length ? `Quedan pocos: ${enumerar(pocos.map((p) => `${p.nombre} (${p.existencia})`))}.` : `Todos tus productos tienen más de ${POCAS} unidades.`, enlace: ['productos', 'Ver productos'] };
    } },
  { palabras: [['mas vend', 'mejor producto', 'se vende mas', 'vendo mas']],
    responder: (d, hoy) => {
      const [p] = reporte(d, hoy.slice(0, 7)).productos;
      return p ? { texto: `Este mes lo que más dinero te dejó fue ${p.nombre}: ${dinero(p.total)} sin ITBIS, ${p.cantidad} vendidos.`, enlace: ['reportes', 'Ver reportes'] } : { texto: 'Este mes todavía no hay ventas.' };
    } },
  { palabras: [['gan', 'utilidad', 'beneficio']],
    responder: (d, hoy) => {
      const r = reporte(d, hoy.slice(0, 7));
      return { texto: `Tu ganancia estimada de ${mesLargo(hoy.slice(0, 7))} es ${dinero(r.ganancia)}: ${dinero(r.facturado - r.itbis)} vendidos sin ITBIS, menos ${dinero(r.gastado)} de gastos anotados.`, enlace: ['reportes', 'Ver reportes'] };
    } },
  { palabras: [['gast']],
    responder: (d, hoy) => ({ texto: `Este mes has anotado ${dinero(reporte(d, hoy.slice(0, 7)).gastado)} en gastos.`, enlace: ['gastos', 'Ver gastos'] }) },
  { palabras: [['itbis', 'impuesto']],
    responder: (d, hoy) => ({ texto: `Este mes facturaste ${dinero(reporte(d, hoy.slice(0, 7)).itbis)} de ITBIS. Ese dinero no es ganancia, conviene apartarlo. Lo que toca pagar a la DGII depende también del ITBIS de tus compras; confírmalo con tu contador.`, enlace: ['reportes', 'Ver reportes'] }) },
  { palabras: [['hoy'], ['vend', 'venta', 'factur']],
    responder: (d, hoy) => {
      const ventas = d.facturas.filter((f) => esVenta(f) && f.fecha === hoy);
      return { texto: ventas.length ? `Hoy llevas ${dinero(ventas.reduce((s, f) => s + totalDe(f), 0))} en ${ventas.length} ${ventas.length === 1 ? 'factura' : 'facturas'}.` : 'Hoy todavía no has facturado.' };
    } },
  { palabras: [['vend', 'venta', 'factur', 'ingres']],
    responder: (d, hoy) => {
      const r = reporte(d, hoy.slice(0, 7));
      return { texto: `En ${mesLargo(hoy.slice(0, 7))} has vendido ${dinero(r.facturado)} en ${r.cantidad} ${r.cantidad === 1 ? 'factura' : 'facturas'}. Ya cobraste ${dinero(r.cobrado)}.`, enlace: ['reportes', 'Ver reportes'] };
    } },
];

export function responder(pregunta: string, datos: Datos, hoy: string): Respuesta {
  const texto = sinAcentos(pregunta);

  // Si nombra un cliente o un producto, se contesta sobre ese
  const cliente = datos.clientes.find((c) => c.nombre.length > 2 && texto.includes(sinAcentos(c.nombre)));
  if (cliente) {
    const r = resumenDeCliente(cliente, datos.facturas);
    const ultima = datos.facturas.find((f) => f.cliente.id === cliente.id);
    return { texto: `${cliente.nombre} te ha comprado ${dinero(r.total)} y ${r.debe ? `te debe ${dinero(r.debe)}` : 'no te debe nada'}.${ultima ? ` Su última factura fue el ${fechaLarga(ultima.fecha)}.` : ''}`, enlace: [`cliente/${cliente.id}`, 'Ver su ficha'] };
  }
  const producto = datos.productos.find((p) => p.nombre.length > 2 && texto.includes(sinAcentos(p.nombre)));
  if (producto) {
    return { texto: `${producto.nombre} cuesta ${dinero(producto.precio)} sin ITBIS${producto.existencia === null ? '. Es un servicio, no lleva inventario.' : ` y te quedan ${producto.existencia}.`}`, enlace: ['productos', 'Ver productos'] };
  }

  const tema = TEMAS.find((t) => t.palabras.every((grupo) => grupo.some((p) => texto.includes(p))));
  return tema?.responder(datos, hoy) ?? { texto: 'Todavía no sé responder eso. Puedo decirte quién te debe, cuánto vendiste o ganaste, qué se está acabando, o explicarte cómo hacer algo. También puedes escribir el nombre de un cliente o producto.' };
}
