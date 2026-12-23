import type { Cliente, Linea, TipoComprobante } from '../tipos';

export const soloDigitos = (texto: string) => texto.replace(/\D/g, '');

/** RNC: 9 dígitos y el último comprueba a los demás (módulo 11). */
export function rncValido(texto: string): boolean {
  const d = soloDigitos(texto);
  if (d.length !== 9) return false;
  const suma = [7, 9, 8, 6, 5, 4, 3, 2].reduce((s, peso, i) => s + peso * Number(d[i]), 0);
  const resto = suma % 11;
  const verificador = resto === 0 ? 2 : resto === 1 ? 1 : 11 - resto;
  return verificador === Number(d[8]);
}

/** Cédula: 11 dígitos y el último comprueba a los demás (Luhn). */
export function cedulaValida(texto: string): boolean {
  const d = soloDigitos(texto);
  if (d.length !== 11) return false;
  const suma = [...d.slice(0, 10)].reduce((s, c, i) => {
    const n = Number(c) * (i % 2 === 0 ? 1 : 2);
    return s + (n > 9 ? n - 9 : n);
  }, 0);
  return (10 - (suma % 10)) % 10 === Number(d[10]);
}

export const documentoValido = (texto: string) => rncValido(texto) || cedulaValida(texto);

export function formatoDocumento(texto: string): string {
  const d = soloDigitos(texto);
  if (d.length === 9) return `${d[0]}-${d.slice(1, 3)}-${d.slice(3, 8)}-${d[8]}`;
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 10)}-${d[10]}`;
  return texto;
}

/** Desde este total (RD$250,000 en centavos) hay que identificar al comprador. */
export const LIMITE_CONSUMO = 25_000_000;

export type Errores = Partial<Record<'nombre' | 'documento' | 'lineas', string>>;

export function validar(tipo: TipoComprobante, cliente: Cliente, lineas: Linea[], total: number): Errores {
  const errores: Errores = {};
  const obligatorio = tipo === '31' || total >= LIMITE_CONSUMO;
  if (obligatorio && !cliente.nombre.trim()) errores.nombre = 'Escribe el nombre del cliente.';
  if (cliente.documento.trim()) {
    if (!documentoValido(cliente.documento)) errores.documento = 'El RNC o la cédula no es válido. Revisa los números.';
  } else if (obligatorio) {
    errores.documento =
      tipo === '31' ? 'El crédito fiscal necesita el RNC o la cédula.' : 'Desde RD$250,000 hay que identificar al cliente.';
  }
  if (!lineas.length || lineas.some((l) => !l.descripcion.trim() || !(l.cantidad > 0) || !(l.precio > 0))) {
    errores.lineas = 'Cada artículo necesita descripción, cantidad y precio.';
  }
  return errores;
}
