import { PackagePlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { POCAS, sinAcentos } from '../logica/asistente';
import { vendidosEnElMes } from '../logica/calculos';
import { aCentavos, dinero, hoy } from '../logica/formato';
import { nuevoId, recibirMercancia } from '../logica/operaciones';
import type { Cambiar, Datos, Producto, Tasa } from '../tipos';
import { Ayuda, Buscador, Cifras, Filtros, Tabla } from './Tabla';
import { Formulario, Ventana } from './Ventana';

const FILTROS = {
  todos: ['Todos', () => true],
  pocos: ['Por acabarse', (p: Producto) => p.existencia !== null && p.existencia <= POCAS],
  servicios: ['Servicios', (p: Producto) => p.existencia === null],
} as const;
type Filtro = keyof typeof FILTROS;

export function Productos({ datos, cambiar }: { datos: Datos; cambiar: Cambiar }) {
  const [abierto, setAbierto] = useState<Producto | 'nuevo' | null>(null);
  const [entrada, setEntrada] = useState<Producto | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [buscar, setBuscar] = useState('');
  const columnas = '@2xl:grid-cols-[minmax(0,1fr)_6rem_7rem_9rem_7.5rem]';
  const { productos } = datos;
  const encontrados = productos.filter((p) => sinAcentos(p.nombre).includes(sinAcentos(buscar.trim())));
  const lista = encontrados.filter(FILTROS[filtro][1]);
  const vendidos = vendidosEnElMes(datos.facturas, hoy().slice(0, 7));
  const pocos = productos.filter(FILTROS.pocos[1]);
  const editado = abierto === 'nuevo' ? null : abierto;
  const cerrar = () => { setAbierto(null); setEntrada(null); };

  return (
    <>
      <Ayuda texto="Lo que vendes. Al facturar, el precio se llena solo y la existencia baja.">
        <button type="button" className="boton" onClick={() => setAbierto('nuevo')}><Plus aria-hidden size={18} />Nuevo producto</button>
      </Ayuda>
      {productos.length > 0 && (
        <>
          <Cifras datos={[
            ['Mercancía en existencia', dinero(productos.reduce((s, p) => s + (p.existencia ?? 0) * p.precio, 0)), 'A precio de venta, sin ITBIS'],
            ['Por acabarse', String(pocos.length), `Quedan ${POCAS} o menos`],
            ['Productos y servicios', String(productos.length)],
          ]} />
          <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Buscador texto="Buscar producto" valor={buscar} cambiar={setBuscar} />
            <Filtros valor={filtro} elegir={setFiltro} opciones={(Object.keys(FILTROS) as Filtro[]).map((v) => [v, FILTROS[v][0], encontrados.filter(FILTROS[v][1]).length])} />
          </div>
        </>
      )}
      <Tabla columnas={columnas} titulos={['Producto', 'Vendidos', 'Existencia', 'Ganas por unidad', 'Precio']} vacia={productos.length ? 'No hay productos con esos datos.' : 'Aún no tienes productos. Agrega el primero para facturar más rápido.'}>
        {lista.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => setAbierto(p)} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 fila text-left ${columnas}`}>
              <span className="truncate font-medium">{p.nombre}</span>
              <span className="numeros text-sm text-gris @max-2xl:hidden">{vendidos.get(p.id) ?? 0}</span>
              <span className="text-sm @max-2xl:order-3">
                {p.existencia === null ? <span className="text-gris">Servicio</span> : p.existencia <= POCAS ? <span className="font-semibold text-rojo">{p.existencia === 0 ? 'Agotado' : `Quedan ${p.existencia}`}</span> : `Tienes ${p.existencia}`}
              </span>
              <span className={`numeros text-sm @max-2xl:hidden ${p.costo && p.costo >= p.precio ? 'font-semibold text-rojo' : 'text-gris'}`}>{p.costo ? dinero(p.precio - p.costo) : 'Falta el costo'}</span>
              <span className="numeros text-right font-semibold">{dinero(p.precio)}</span>
            </button>
          </li>
        ))}
      </Tabla>

      {entrada && (
        <Ventana key="entrada" titulo="Entró mercancía" cerrar={cerrar}>
          <p className="mb-4">{entrada.nombre}. Ahora tienes {entrada.existencia}.</p>
          <Formulario
            boton="Sumar al inventario"
            campos={[
              { nombre: 'cantidad', etiqueta: 'Cuántos llegaron', tipo: 'number' },
              { nombre: 'pagado', etiqueta: 'Cuánto pagaste en total (RD$)', tipo: 'number', opcional: true, ayuda: 'Se anota solo en Gastos y calcula el costo de cada uno.' },
            ]}
            inicial={{ cantidad: '', pagado: '' }}
            guardar={(v) => {
              if (!(Number(v.cantidad) > 0)) return { cantidad: 'Escribe un número mayor que cero.' };
              if (aCentavos(v.pagado) < 0) return { pagado: 'El monto no puede ser negativo.' };
              cambiar((d) => recibirMercancia(d, entrada.id, Number(v.cantidad), aCentavos(v.pagado), hoy()));
              cerrar();
            }}
          />
        </Ventana>
      )}
      {abierto && (
        <Ventana key="producto" titulo={editado ? 'Editar producto' : 'Nuevo producto'} cerrar={cerrar}>
          {editado && editado.existencia !== null && <button type="button" className="boton mb-5 w-full" onClick={() => { setAbierto(null); setEntrada(editado); }}><PackagePlus aria-hidden size={18} />Entró mercancía</button>}
          <Formulario
            boton="Guardar"
            campos={[
              { nombre: 'nombre', etiqueta: 'Nombre' },
              { nombre: 'precio', etiqueta: 'Precio sin ITBIS (RD$)', tipo: 'number' },
              { nombre: 'costo', etiqueta: 'Cuánto te cuesta (RD$)', tipo: 'number', opcional: true, ayuda: 'Para saber cuánto ganas con cada uno.' },
              { nombre: 'tasa', etiqueta: 'ITBIS', opciones: [['18', '18 % (lo normal)'], ['16', '16 %'], ['0', 'Sin ITBIS']] },
              { nombre: 'existencia', etiqueta: 'Cuántos tienes', tipo: 'number', opcional: true, ayuda: 'Déjalo vacío si es un servicio.' },
            ]}
            inicial={{ nombre: editado?.nombre ?? '', precio: editado ? String(editado.precio / 100) : '', costo: editado?.costo ? String(editado.costo / 100) : '', tasa: String(editado?.tasa ?? 18), existencia: String(editado?.existencia ?? '') }}
            guardar={(v) => {
              const nombre = v.nombre.trim();
              const costo = aCentavos(v.costo);
              if (aCentavos(v.precio) <= 0) return { precio: 'El precio debe ser mayor que cero.' };
              if (costo < 0) return { costo: 'El costo no puede ser negativo.' };
              if (v.existencia && !(Number(v.existencia) >= 0)) return { existencia: 'Escribe un número, desde 0.' };
              if (productos.some((p) => p.id !== editado?.id && sinAcentos(p.nombre) === sinAcentos(nombre))) return { nombre: 'Ya tienes un producto con ese nombre.' };
              const p: Producto = { id: editado?.id ?? nuevoId(), nombre, precio: aCentavos(v.precio), ...(costo && { costo }), tasa: Number(v.tasa) as Tasa, existencia: v.existencia === '' ? null : Number(v.existencia) };
              cambiar((d) => ({ ...d, productos: editado ? d.productos.map((x) => (x.id === p.id ? p : x)) : [...d.productos, p] }));
              cerrar();
            }}
            borrar={editado ? () => { cambiar((d) => ({ ...d, productos: d.productos.filter((p) => p.id !== editado.id) })); cerrar(); } : undefined}
          />
        </Ventana>
      )}
    </>
  );
}
