const moneda = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dinero = (centavos: number) => `RD$${moneda.format(centavos / 100)}`;
export const monto = (centavos: number) => moneda.format(centavos / 100);

export const aISO = (f: Date) =>
  `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
export const hoy = () => aISO(new Date());
export const nombreMes = () => new Date().toLocaleDateString('es-DO', { month: 'long' });
export function haceCuanto(iso: string) {
  const dias = Math.round((Date.parse(hoy()) - Date.parse(iso)) / 86_400_000);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
}
export const fechaLarga = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' });
export const fechaCorta = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short' });

export function sumarDias(iso: string, dias: number) {
  const f = new Date(`${iso}T12:00:00`);
  f.setDate(f.getDate() + dias);
  return aISO(f);
}

export const mesLargo = (mes: string) =>
  new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-DO', { month: 'long', year: 'numeric' });

/** De lo que escribe la persona a centavos. */
export const aCentavos = (texto: string) => Math.max(0, Math.round((Number(texto) || 0) * 100));
