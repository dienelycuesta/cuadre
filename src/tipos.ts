export type TipoComprobante = '31' | '32' | '34';
export type Tasa = 18 | 16 | 0;

export interface Negocio {
  nombre: string;
  actividad: string;
  rnc: string;
  direccion: string;
  telefono: string;
  sucursal?: string;
}

/** Copia de los datos del cliente que queda escrita en cada documento. */
export interface Cliente {
  id?: string;
  nombre: string;
  documento: string;
}

export interface FichaCliente {
  id: string;
  nombre: string;
  documento: string;
  telefono: string;
  correo: string;
}

/** El dinero se guarda en centavos para no perder nada con los decimales. */
export interface Producto {
  id: string;
  nombre: string;
  precio: number;
  /** Lo que cuesta cada unidad, si se conoce. */
  costo?: number;
  tasa: Tasa;
  /** null: es un servicio y no lleva inventario. */
  existencia: number | null;
}

export interface Linea {
  id: string;
  productoId?: string;
  servicio?: boolean;
  descripcion: string;
  cantidad: number;
  precio: number;
  tasa: Tasa;
}

export interface Pago {
  fecha: string;
  monto: number;
  forma: string;
}

/** Lo que comparten una factura y una cotización. */
export interface Documento {
  fecha: string;
  cliente: Cliente;
  lineas: Linea[];
  /** Porcentaje que se descuenta a todas las líneas. */
  descuento: number;
}

/** El comprobante electrónico: el XML firmado y lo que respondió la DGII (aquí, simulada). */
export interface ComprobanteElectronico {
  xml: string;
  /** Fecha y hora de la firma: dd-MM-aaaa HH:mm:ss */
  firmado: string;
  codigo: string;
  trackId: string;
  estado: 'contingencia' | 'en proceso' | 'aceptado' | 'rechazado';
  motivos?: string[];
}

export interface Factura extends Documento {
  encf: string;
  tipo: TipoComprobante;
  formaPago: string;
  estado: 'pendiente' | 'pagada' | 'anulada';
  vence?: string;
  pagos?: Pago[];
  /** En una nota de crédito, el comprobante que corrige. */
  modifica?: string;
  /** Fecha del comprobante que corrige. */
  fechaModifica?: string;
  ecf?: ComprobanteElectronico;
}

export interface Cotizacion extends Documento {
  numero: string;
  /** Número de la factura en que se convirtió. */
  factura?: string;
}

export interface Gasto {
  id: string;
  fecha: string;
  descripcion: string;
  categoria: string;
  monto: number;
}

export interface Datos {
  /** Verdadero mientras se usan los datos de ejemplo. */
  muestra?: boolean;
  negocio: Negocio;
  clientes: FichaCliente[];
  productos: Producto[];
  facturas: Factura[];
  cotizaciones: Cotizacion[];
  gastos: Gasto[];
}

export type Cambiar = (cambio: (datos: Datos) => Datos) => void;
