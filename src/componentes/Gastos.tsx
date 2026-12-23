import { Plus } from 'lucide-react';
import { useState } from 'react';
import { reporte, ultimosMeses } from '../logica/calculos';
import { aCentavos, dinero, fechaCorta, hoy, mesLargo } from '../logica/formato';
import { nuevoId } from '../logica/operaciones';
import type { Cambiar, Datos, Gasto } from '../tipos';
import { Ayuda, Barras, Cifras, enBarras, Tabla } from './Tabla';
import { Formulario, Ventana } from './Ventana';

const CATEGORIAS = ['Materia prima', 'Mercancía', 'Empaques', 'Servicios', 'Alquiler', 'Sueldos', 'Transporte', 'Publicidad', 'Otros'];

export function Gastos({ datos, cambiar }: { datos: Datos; cambiar: Cambiar }) {
  const [abierto, setAbierto] = useState<Gasto | 'nuevo' | null>(null);
  const editado = abierto === 'nuevo' ? null : abierto;
  const cerrar = () => setAbierto(null);
  const columnas = '@2xl:grid-cols-[minmax(0,1fr)_8rem_4rem_8rem]';
  const [mes, setMes] = useState(hoy().slice(0, 7));
  const lista = datos.gastos.filter((g) => g.fecha.startsWith(mes)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const [anterior] = ultimosMeses(mes, 2);
  const actual = reporte(datos, mes);
  const antes = reporte(datos, anterior).gastado;
  const diferencia = actual.gastado - antes;
  return (
    <>
      <Ayuda texto="Anota en qué gastas para saber cuánto ganas de verdad.">
        <button type="button" className="boton" onClick={() => setAbierto('nuevo')}><Plus aria-hidden size={18} />Nuevo gasto</button>
      </Ayuda>
      <Cifras datos={[
        ['Gastaste', dinero(actual.gastado), `${lista.length} ${lista.length === 1 ? 'gasto' : 'gastos'}`],
        ['El mes anterior', dinero(antes), diferencia ? `Ahora ${diferencia > 0 ? 'más' : 'menos'}: ${dinero(Math.abs(diferencia))}` : 'Igual que ahora'],
        ['En lo que más se va', actual.gastos[0]?.nombre ?? 'Nada aún', actual.gastos[0] && dinero(actual.gastos[0].total)],
      ]} />
      <select aria-label="Mes" className="campo mb-6 sm:w-auto!" value={mes} onChange={(e) => setMes(e.target.value)}>
        {ultimosMeses(hoy().slice(0, 7), 12).reverse().map((m) => <option key={m} value={m}>{mesLargo(m)}</option>)}
      </select>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Tabla columnas={columnas} titulos={['Gasto', 'Categoría', 'Fecha', 'Monto']} vacia="No hay gastos anotados en este mes.">
        {lista.map((g) => (
          <li key={g.id}>
            <button type="button" onClick={() => setAbierto(g)} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 fila text-left ${columnas}`}>
              <span className="truncate font-medium">{g.descripcion}</span>
              <span className="text-sm text-gris @max-2xl:order-3">{g.categoria}</span>
              <span className="text-sm text-gris @max-2xl:order-4 @max-2xl:text-right">{fechaCorta(g.fecha)}</span>
              <span className="numeros text-right font-semibold">{dinero(g.monto)}</span>
            </button>
          </li>
        ))}
      </Tabla>
        <section className="bloque"><h2 className="subtitulo">Por categoría</h2><Barras filas={enBarras(actual.gastos, dinero)} vacio="Aquí verás en qué se va tu dinero." /></section>
      </div>
      {abierto && (
        <Ventana titulo={editado ? 'Editar gasto' : 'Nuevo gasto'} cerrar={cerrar}>
          <Formulario
            boton="Guardar"
            campos={[
              { nombre: 'descripcion', etiqueta: '¿En qué gastaste?' },
              { nombre: 'monto', etiqueta: 'Cuánto (RD$)', tipo: 'number' },
              { nombre: 'categoria', etiqueta: 'Categoría', opciones: CATEGORIAS.map((c) => [c, c]) },
              { nombre: 'fecha', etiqueta: 'Fecha', tipo: 'date' },
            ]}
            inicial={{ descripcion: editado?.descripcion ?? '', monto: editado ? String(editado.monto / 100) : '', categoria: editado?.categoria ?? CATEGORIAS[0], fecha: editado?.fecha ?? hoy() }}
            guardar={(v) => {
              if (aCentavos(v.monto) <= 0) return { monto: 'El monto debe ser mayor que cero.' };
              const g: Gasto = { id: editado?.id ?? nuevoId(), descripcion: v.descripcion.trim(), monto: aCentavos(v.monto), categoria: v.categoria, fecha: v.fecha };
              cambiar((d) => ({ ...d, gastos: editado ? d.gastos.map((x) => (x.id === g.id ? g : x)) : [...d.gastos, g] }));
              if (!editado) setMes(g.fecha.slice(0, 7));
              cerrar();
            }}
            borrar={editado ? () => { cambiar((d) => ({ ...d, gastos: d.gastos.filter((g) => g.id !== editado.id) })); cerrar(); } : undefined}
          />
        </Ventana>
      )}
    </>
  );
}
