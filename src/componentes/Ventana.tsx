import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

/** Ventana emergente. El navegador se encarga del foco y de la tecla Esc. */
export function Ventana({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={cerrar} aria-labelledby="titulo-ventana" className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-sm bg-white p-6 text-tinta backdrop:bg-tinta/60">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="titulo-ventana" className="subtitulo">{titulo}</h2>
        <button type="button" aria-label="Cerrar" className="-m-2 grid size-11 place-items-center text-gris hover:text-tinta" onClick={cerrar}><X aria-hidden size={20} /></button>
      </div>
      {children}
    </dialog>
  );
}

export interface Campo {
  nombre: string;
  etiqueta: string;
  tipo?: 'text' | 'number' | 'date' | 'email' | 'tel';
  opciones?: [valor: string, texto: string][];
  sugerencias?: string[];
  opcional?: boolean;
  ayuda?: string;
}

type Valores = Record<string, string>;
type Fallos = Partial<Valores>;

interface Props {
  campos: Campo[];
  inicial: Valores;
  boton: string;
  /** Devuelve los errores por campo; si no hay ninguno, ya guardó. */
  guardar: (valores: Valores) => Fallos | void;
  borrar?: () => void;
}

export function Formulario({ campos, inicial, boton, guardar, borrar }: Props) {
  const [valores, setValores] = useState(inicial);
  const [errores, setErrores] = useState<Fallos>({});
  const [confirmar, setConfirmar] = useState(false);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const faltan = Object.fromEntries(campos.filter((c) => !c.opcional && !valores[c.nombre]?.trim()).map((c) => [c.nombre, 'Completa este dato.']));
    const encontrados: Fallos = Object.keys(faltan).length ? faltan : (guardar(valores) ?? {});
    setErrores(encontrados);
    const [primero] = Object.keys(encontrados);
    if (primero) document.getElementById(`f-${primero}`)?.focus();
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      {campos.map((c) => {
        const comunes = {
          id: `f-${c.nombre}`,
          className: 'campo',
          value: valores[c.nombre] ?? '',
          'aria-invalid': !!errores[c.nombre],
          'aria-describedby': errores[c.nombre] || c.ayuda ? `n-${c.nombre}` : undefined,
          onChange: (e: { target: { value: string } }) => setValores({ ...valores, [c.nombre]: e.target.value }),
        };
        return (
          <div key={c.nombre}>
            <label htmlFor={comunes.id} className="etiqueta">{c.etiqueta}{c.opcional && <span className="font-normal text-gris"> (opcional)</span>}</label>
            {c.opciones ? (
              <select {...comunes}>{c.opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            ) : (
              <input {...comunes} type={c.tipo ?? 'text'} step={c.tipo === 'number' ? 'any' : undefined} min={c.tipo === 'number' ? 0 : undefined} autoComplete="off" list={c.sugerencias && `l-${c.nombre}`} />
            )}
            {c.sugerencias && <datalist id={`l-${c.nombre}`}>{c.sugerencias.map((s) => <option key={s} value={s} />)}</datalist>}
            {errores[c.nombre] ? <p id={`n-${c.nombre}`} className="error">{errores[c.nombre]}</p> : c.ayuda && <p id={`n-${c.nombre}`} className="mt-1.5 text-sm text-gris">{c.ayuda}</p>}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2 pt-1">
        <button className="boton boton-principal">{boton}</button>
        {borrar && (confirmar
          ? <button type="button" className="boton boton-peligro" onClick={borrar}>Sí, borrar</button>
          : <button type="button" className="boton boton-peligro" onClick={() => setConfirmar(true)}>Borrar</button>)}
      </div>
    </form>
  );
}
