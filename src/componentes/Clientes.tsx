import { ArrowLeft, Mail, MessageCircle, Phone, Plus } from 'lucide-react';
import { useState } from 'react';
import { sinAcentos } from '../logica/asistente';
import { facturasDe, resumenDeCliente, saldoDe } from '../logica/calculos';
import { dinero, fechaCorta, fechaLarga } from '../logica/formato';
import { nuevoId } from '../logica/operaciones';
import { documentoValido, formatoDocumento, soloDigitos } from '../logica/validaciones';
import type { Cambiar, Datos, FichaCliente } from '../tipos';
import { Lista } from './Lista';
import { Ayuda, Buscador, Cifras, Filtros, Tabla } from './Tabla';
import { Formulario, Ventana } from './Ventana';

function EditarCliente({ datos, cambiar, ficha, cerrar }: { datos: Datos; cambiar: Cambiar; ficha?: FichaCliente; cerrar: () => void }) {
  return (
    <Ventana titulo={ficha ? 'Editar cliente' : 'Nuevo cliente'} cerrar={cerrar}>
      <Formulario
        boton="Guardar"
        campos={[
          { nombre: 'nombre', etiqueta: 'Nombre o empresa' },
          { nombre: 'documento', etiqueta: 'RNC o cédula', opcional: true, ayuda: 'Hace falta para facturas de crédito fiscal.' },
          { nombre: 'telefono', etiqueta: 'Teléfono', tipo: 'tel', opcional: true, ayuda: 'Para mandarle facturas y recordatorios por WhatsApp.' },
          { nombre: 'correo', etiqueta: 'Correo', tipo: 'email', opcional: true },
        ]}
        inicial={{ nombre: ficha?.nombre ?? '', documento: ficha?.documento ?? '', telefono: ficha?.telefono ?? '', correo: ficha?.correo ?? '' }}
        guardar={(v) => {
          const documento = formatoDocumento(v.documento.trim());
          if (documento && !documentoValido(documento)) return { documento: 'El RNC o la cédula no es válido. Revisa los números.' };
          if (documento && datos.clientes.some((c) => c.id !== ficha?.id && c.documento === documento)) return { documento: 'Ya tienes un cliente con ese documento.' };
          if (v.telefono && soloDigitos(v.telefono).length !== 10) return { telefono: 'Escribe los 10 números, por ejemplo 809-555-0100.' };
          const c: FichaCliente = { id: ficha?.id ?? nuevoId(), nombre: v.nombre.trim(), documento, telefono: v.telefono.trim(), correo: v.correo.trim() };
          cambiar((d) => ({ ...d, clientes: ficha ? d.clientes.map((x) => (x.id === c.id ? c : x)) : [...d.clientes, c] }));
          cerrar();
        }}
        borrar={ficha ? () => { cambiar((d) => ({ ...d, clientes: d.clientes.filter((c) => c.id !== ficha.id) })); location.hash = 'clientes'; cerrar(); } : undefined}
      />
    </Ventana>
  );
}

export function Clientes({ datos, cambiar }: { datos: Datos; cambiar: Cambiar }) {
  const [nuevo, setNuevo] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState<'todos' | 'deben'>('todos');
  const columnas = '@2xl:grid-cols-[minmax(0,1fr)_8rem_9rem_9rem]';
  const encontrados = datos.clientes
    .filter((c) => sinAcentos(`${c.nombre} ${c.documento} ${c.telefono}`).includes(sinAcentos(buscar.trim())))
    .map((c) => ({ ...c, ...resumenDeCliente(c, datos.facturas), ultima: facturasDe(c, datos.facturas).find((f) => f.tipo !== '34')?.fecha }))
    .sort((a, b) => b.debe - a.debe || a.nombre.localeCompare(b.nombre));
  const deben = encontrados.filter((c) => c.debe > 0);
  const lista = filtro === 'deben' ? deben : encontrados;
  const mejor = [...encontrados].sort((a, b) => b.total - a.total)[0];
  return (
    <>
      <Ayuda texto="Se agregan solos cuando les facturas. Toca uno para ver sus facturas y lo que debe.">
        <button type="button" className="boton" onClick={() => setNuevo(true)}><Plus aria-hidden size={18} />Nuevo cliente</button>
      </Ayuda>
      {datos.clientes.length > 0 && (
        <>
          <Cifras datos={[
            ['Clientes', String(datos.clientes.length)],
            ['Te deben', dinero(deben.reduce((s, c) => s + c.debe, 0)), `${deben.length} ${deben.length === 1 ? 'cliente' : 'clientes'}`],
            ['Quien más te compra', mejor?.nombre ?? 'Ninguno', mejor && dinero(mejor.total)],
          ]} />
          <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Buscador texto="Buscar cliente" valor={buscar} cambiar={setBuscar} />
            <Filtros valor={filtro} elegir={setFiltro} opciones={[['todos', 'Todos', encontrados.length], ['deben', 'Te deben', deben.length]]} />
          </div>
        </>
      )}
      <Tabla columnas={columnas} titulos={['Cliente', 'Última compra', 'Ha comprado', 'Te debe']} vacia={datos.clientes.length ? 'No hay clientes con esos datos.' : 'Aún no tienes clientes.'}>
        {lista.map((c) => (
          <li key={c.id}>
            <a href={`#cliente/${c.id}`} className={`grid grid-cols-2 items-center gap-x-4 gap-y-2 fila ${columnas}`}>
              <span className="min-w-0 @max-2xl:col-span-2">
                <span className="block truncate font-medium">{c.nombre}</span>
                <span className="numeros block text-sm text-gris">{c.documento || c.telefono || 'Sin documento'}</span>
              </span>
              <span className="text-sm text-gris @max-2xl:hidden">{c.ultima ? fechaCorta(c.ultima) : 'Ninguna'}</span>
              <span className="numeros"><span className="block text-sm text-gris @2xl:hidden">Ha comprado</span>{dinero(c.total)}</span>
              <span className="numeros text-right font-semibold"><span className="block text-sm font-normal text-gris @2xl:hidden">Te debe</span>{dinero(c.debe)}</span>
            </a>
          </li>
        ))}
      </Tabla>
      {nuevo && <EditarCliente datos={datos} cambiar={cambiar} cerrar={() => setNuevo(false)} />}
    </>
  );
}

export function VerCliente({ datos, cambiar, ficha }: { datos: Datos; cambiar: Cambiar; ficha: FichaCliente }) {
  const [editar, setEditar] = useState(false);
  const r = resumenDeCliente(ficha, datos.facturas);
  const suyas = facturasDe(ficha, datos.facturas);
  const compras = suyas.filter((f) => f.tipo !== '34' && f.estado !== 'anulada');
  const telefono = soloDigitos(ficha.telefono);
  const mensaje = `Hola, ${ficha.nombre}. Le compartimos su estado de cuenta con ${datos.negocio.nombre}:\n${suyas.filter((f) => saldoDe(f) > 0).map((f) => `${f.encf}: ${dinero(saldoDe(f))}${f.vence ? `, vence el ${fechaLarga(f.vence)}` : ''}`).join('\n')}\nTotal: ${dinero(r.debe)}\n(Demostración, sin valor fiscal)`;
  return (
    <>
      <a href="#clientes" className="enlace mb-4 inline-flex items-center gap-1.5 text-sm"><ArrowLeft aria-hidden size={16} />Volver a clientes</a>
      <section className="mb-7 flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
        <div>
          <p className="numeros text-sm text-gris">{ficha.documento ? `RNC o cédula ${ficha.documento}` : 'Sin RNC ni cédula'}</p>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {ficha.telefono && <a className="enlace inline-flex items-center gap-1.5" href={`tel:${soloDigitos(ficha.telefono)}`}><Phone aria-hidden size={15} />{ficha.telefono}</a>}
            {ficha.correo && <a className="enlace inline-flex items-center gap-1.5" href={`mailto:${ficha.correo}`}><Mail aria-hidden size={15} />{ficha.correo}</a>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`#facturar/${ficha.id}`} className="boton boton-principal">Facturarle</a>
          {r.debe > 0 && <a className="boton" target="_blank" rel="noreferrer" href={`https://wa.me/${telefono.length === 10 ? `1${telefono}` : ''}?text=${encodeURIComponent(mensaje)}`}><MessageCircle aria-hidden size={18} />Enviar lo que debe</a>}
          <button type="button" className="boton" onClick={() => setEditar(true)}>Editar</button>
        </div>
      </section>
      <Cifras datos={[
        ['Te debe', dinero(r.debe)],
        ['Ha comprado', dinero(r.total), `${compras.length} ${compras.length === 1 ? 'factura' : 'facturas'}`],
        ['Compra promedio', dinero(compras.length ? Math.round(r.total / compras.length) : 0)],
      ]} />
      <Lista deCliente facturas={suyas} vacia="Este cliente todavía no tiene facturas." />
      {editar && <EditarCliente datos={datos} cambiar={cambiar} ficha={ficha} cerrar={() => setEditar(false)} />}
    </>
  );
}
