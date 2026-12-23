import { CircleHelp, SendHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { responder, SUGERENCIAS, type Respuesta } from '../logica/asistente';
import { hoy } from '../logica/formato';
import type { Datos } from '../tipos';

type Mensaje = { de: 'yo'; texto: string } | ({ de: 'cuadre' } & Respuesta);

export function Asistente({ datos }: { datos: Datos }) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const fin = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ block: 'nearest' });
  }, [mensajes]);
  useEffect(() => {
    if (abierto) campo.current?.focus();
  }, [abierto]);

  const preguntar = (pregunta: string) => {
    if (!pregunta.trim()) return;
    setMensajes((m) => [...m, { de: 'yo', texto: pregunta }, { de: 'cuadre', ...responder(pregunta, datos, hoy()) }]);
    setTexto('');
  };

  return (
    <>
    <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-3 text-sm font-medium hover:bg-[#f6f4f5]">
      <CircleHelp aria-hidden size={20} />Ayuda
    </button>
    {abierto && <section aria-label="Asistente" onKeyDown={(e) => e.key === 'Escape' && setAbierto(false)} className="no-imprimir fixed inset-x-0 top-14 bottom-0 z-30 flex flex-col border-linea bg-white sm:left-auto sm:w-96 sm:border-l">
      <header className="flex items-center justify-between border-b border-linea bg-[#f6f4f5] py-1.5 pr-2 pl-5">
        <h2 className="subtitulo">¿En qué te ayudo?</h2>
        <button type="button" aria-label="Cerrar la ayuda" className="grid size-11 place-items-center " onClick={() => setAbierto(false)}><X aria-hidden size={20} /></button>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite">
        {!mensajes.length && <p className="text-gris">Pregúntame por tus ventas, tus clientes o cómo se hace algo. Respondo con los datos de tu negocio, sin sacarlos de aquí.</p>}
        {mensajes.map((m, i) =>
          m.de === 'yo' ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] rounded bg-tinta px-3.5 py-2 text-white">{m.texto}</p>
          ) : (
            <div key={i} className="max-w-[92%] rounded bg-rosa-claro px-3.5 py-2.5">
              <p>{m.texto}</p>
              {m.enlace && <a href={`#${m.enlace[0]}`} className="enlace mt-1.5 inline-block text-sm" onClick={() => window.innerWidth < 640 && setAbierto(false)}>{m.enlace[1]}</a>}
            </div>
          ),
        )}
        {(!mensajes.length || mensajes.length < 4) && (
          <div className="border-t border-linea">
            {SUGERENCIAS.filter((s) => !mensajes.some((m) => m.texto === s)).map((s) => (
              <button key={s} type="button" className="block w-full border-b border-linea py-3 text-left font-medium hover:bg-rosa-claro" onClick={() => preguntar(s)}>{s}</button>
            ))}
          </div>
        )}
        <div ref={fin} />
      </div>
      <form className="flex gap-2 border-t border-linea p-4" onSubmit={(e) => { e.preventDefault(); preguntar(texto); }}>
        <input ref={campo} aria-label="Tu pregunta" placeholder="Escribe tu pregunta" className="campo" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button aria-label="Preguntar" className="boton boton-principal px-3!"><SendHorizontal aria-hidden size={18} /></button>
      </form>
    </section>}
    </>
  );
}
