import { Download, Upload } from 'lucide-react';
import { useState } from 'react';
import { descargar } from '../logica/archivos';
import { datosDeMuestra, datosVacios, normalizar } from '../logica/datos';
import { hoy } from '../logica/formato';
import { documentoValido, formatoDocumento } from '../logica/validaciones';
import type { Cambiar, Datos } from '../tipos';
import { Formulario, Ventana } from './Ventana';

export function MiNegocio({ datos, cambiar }: { datos: Datos; cambiar: Cambiar }) {
  const [aviso, setAviso] = useState('');
  const [ventana, setVentana] = useState<{ titulo: string; texto: string; boton: string; nuevos: Datos } | null>(null);
  const { negocio } = datos;

  const restaurar = async (archivo: File) => {
    setAviso('');
    let nuevos: Datos | null = null;
    try {
      nuevos = normalizar(JSON.parse(await archivo.text()));
    } catch {
      // No es un archivo de respaldo
    }
    if (!nuevos) return setAviso('Ese archivo no es una copia de Cuadre.');
    setVentana({ titulo: 'Abrir esta copia', boton: 'Sí, reemplazar', nuevos, texto: `La copia es de ${nuevos.negocio.nombre || 'un negocio sin nombre'} y tiene ${nuevos.facturas.length} facturas. Reemplazará todo lo que tienes ahora.` });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <section className="bloque">
        <h2 className="subtitulo">Datos del negocio</h2>
        <p className="mt-1 mb-5 text-gris">Salen en la parte de arriba de cada factura.</p>
        <Formulario
          key={`${negocio.rnc}${datos.muestra}`}
          boton="Guardar"
          campos={[
            { nombre: 'nombre', etiqueta: 'Nombre del negocio' },
            { nombre: 'actividad', etiqueta: 'A qué se dedica', opcional: true },
            { nombre: 'rnc', etiqueta: 'RNC o cédula' },
            { nombre: 'direccion', etiqueta: 'Dirección' },
            { nombre: 'telefono', etiqueta: 'Teléfono', tipo: 'tel', opcional: true },
            { nombre: 'sucursal', etiqueta: 'Sucursal', opcional: true, ayuda: 'Solo si tienes más de un local.' },
          ]}
          inicial={{ sucursal: '', ...negocio }}
          guardar={(v) => {
            setAviso('');
            if (!documentoValido(v.rnc)) return { rnc: 'El RNC o la cédula no es válido. Revisa los números.' };
            cambiar((d) => ({ ...d, negocio: { nombre: v.nombre.trim(), actividad: v.actividad.trim(), rnc: formatoDocumento(v.rnc), direccion: v.direccion.trim(), telefono: v.telefono.trim(), sucursal: v.sucursal.trim() } }));
            setAviso('Guardado. Tus próximas facturas usarán estos datos.');
          }}
        />
      </section>

      <div className="space-y-5">
        <p role="status" className={aviso ? 'bg-rosa-claro p-4 font-semibold' : 'sr-only'}>{aviso}</p>
        <section className="bloque">
          <h2 className="subtitulo">Copia de seguridad</h2>
          <p className="mt-1 mb-4 text-gris">Tus datos están solo en este navegador. Descarga una copia cada semana para no perderlos o para pasarlos a otro equipo.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="boton" onClick={() => descargar(`cuadre-copia-${hoy()}.json`, JSON.stringify(datos), 'application/json')}><Download aria-hidden size={18} />Descargar copia</button>
            <label className="boton cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-tinta">
              <Upload aria-hidden size={18} />Abrir una copia
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { const [a] = e.target.files ?? []; if (a) restaurar(a); e.target.value = ''; }} />
            </label>
          </div>
        </section>
        <section className="bloque">
          <h2 className="subtitulo">Empezar de nuevo</h2>
          <p className="mt-1 mb-4 text-gris">Deja todo en blanco para usarlo con tu negocio, o vuelve a los datos de ejemplo.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="boton" onClick={() => setVentana({ titulo: 'Empezar en blanco', boton: 'Sí, empezar en blanco', nuevos: datosVacios(), texto: 'Se borrarán todas las facturas, clientes, productos y gastos que hay ahora.' })}>Empezar en blanco</button>
            <button type="button" className="boton" onClick={() => setVentana({ titulo: 'Volver al ejemplo', boton: 'Sí, volver al ejemplo', nuevos: datosDeMuestra(), texto: 'Se borrará lo que hay ahora y volverán los datos de ejemplo.' })}>Ver datos de ejemplo</button>
          </div>
        </section>
      </div>

      {ventana && (
        <Ventana titulo={ventana.titulo} cerrar={() => setVentana(null)}>
          <p>{ventana.texto}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="boton boton-peligro" onClick={() => { cambiar(() => ventana.nuevos); setVentana(null); location.hash = 'inicio'; }}>{ventana.boton}</button>
            <button type="button" className="boton" onClick={() => setVentana(null)}>Cancelar</button>
          </div>
        </Ventana>
      )}
    </div>
  );
}
