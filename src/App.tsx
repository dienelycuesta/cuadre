import { ChartNoAxesColumn, FileText, House, Menu, Package, Plus, ReceiptText, Store, Users, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Asistente } from './componentes/Asistente';
import { Clientes, VerCliente } from './componentes/Clientes';
import { Cotizaciones } from './componentes/Cotizaciones';
import { Gastos } from './componentes/Gastos';
import { Historial } from './componentes/Historial';
import { Inicio } from './componentes/Inicio';
import { MiNegocio } from './componentes/MiNegocio';
import { NuevaFactura, type Partida } from './componentes/NuevaFactura';
import { Productos } from './componentes/Productos';
import { Reportes } from './componentes/Reportes';
import { VerCotizacion, VerFactura } from './componentes/VerFactura';
import { Verificar } from './componentes/Verificar';
import { cargar, guardar } from './logica/datos';
import { crearComprobante, horaDeFirma, motivosDeRechazo } from './logica/ecf';
import { hoy } from './logica/formato';
import { emitirFactura, guardarCotizacion } from './logica/operaciones';
import type { Cambiar, Datos } from './tipos';

/** La pantalla vive en la dirección (#nueva, #E32...), así funciona el botón atrás. */
const leerVista = () => decodeURI(location.hash.slice(1)) || 'inicio';
const ir = (vista: string) => {
  location.hash = vista;
};

const SECCIONES = [
  ['inicio', 'Inicio', House],
  ['facturas', 'Facturas', ReceiptText],
  ['cotizaciones', 'Cotizaciones', FileText],
  ['clientes', 'Clientes', Users],
  ['productos', 'Productos', Package],
  ['gastos', 'Gastos', Wallet],
  ['reportes', 'Reportes', ChartNoAxesColumn],
  ['negocio', 'Mi negocio', Store],
] as const;
/** Cómo se agrupan en el menú lateral. */
const MODULOS: [grupo: string, paginas: string[]][] = [
  ['', ['inicio']],
  ['Ventas', ['facturas', 'cotizaciones', 'clientes']],
  ['Control', ['productos', 'gastos', 'reportes']],
  ['Configuración', ['negocio']],
];
const EN_CELULAR = ['inicio', 'facturas', 'productos'];

/** Firma las facturas nuevas, las envía y anota la respuesta. El envío es simulado. */
function useComprobantes(datos: Datos, cambiar: Cambiar) {
  useEffect(() => {
    const nuevas = datos.facturas.filter((f) => !f.ecf);
    if (!nuevas.length || !globalThis.crypto?.subtle) return;
    let vigente = true;
    Promise.all(
      nuevas.map(async (f) => {
        const firmado = f.fecha === hoy() ? horaDeFirma() : `${f.fecha.split('-').reverse().join('-')} 10:00:00`;
        return [f.encf, await crearComprobante(f, datos.negocio, firmado, navigator.onLine)] as const;
      }),
    ).then((listas) => {
      const porNumero = new Map(listas);
      if (vigente) cambiar((d) => ({ ...d, facturas: d.facturas.map((f) => (f.ecf || !porNumero.has(f.encf) ? f : { ...f, ecf: porNumero.get(f.encf) })) }));
    });
    return () => {
      vigente = false;
    };
  }, [datos.facturas, datos.negocio, cambiar]);

  const esperando = datos.facturas.some((f) => f.ecf?.estado === 'en proceso');
  useEffect(() => {
    if (!esperando) return;
    const respuesta = setTimeout(() => {
      cambiar((d) => ({
        ...d,
        facturas: d.facturas.map((f) => {
          if (f.ecf?.estado !== 'en proceso') return f;
          const motivos = motivosDeRechazo(f, d.negocio);
          return { ...f, ecf: { ...f.ecf, estado: motivos.length ? 'rechazado' : 'aceptado', motivos } };
        }),
      }));
    }, 1500);
    return () => clearTimeout(respuesta);
  }, [esperando, cambiar]);

  // Al volver el internet se envían las que quedaron en contingencia
  useEffect(() => {
    const enviar = () =>
      cambiar((d) =>
        navigator.onLine && d.facturas.some((f) => f.ecf?.estado === 'contingencia')
          ? { ...d, facturas: d.facturas.map((f) => (f.ecf?.estado === 'contingencia' ? { ...f, ecf: { ...f.ecf, estado: 'en proceso' } } : f)) }
          : d,
      );
    enviar();
    window.addEventListener('online', enviar);
    return () => window.removeEventListener('online', enviar);
  }, [cambiar]);
}

export function App() {
  const [datos, cambiar] = useState(cargar);
  const [vista, setVista] = useState(leerVista);

  useEffect(() => guardar(datos), [datos]);
  useComprobantes(datos, cambiar);
  useEffect(() => {
    const cambio = () => {
      setVista(leerVista());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', cambio);
    return () => window.removeEventListener('hashchange', cambio);
  }, []);

  const factura = datos.facturas.find((f) => f.encf === vista);
  const cotizacion = datos.cotizaciones.find((c) => c.numero === vista);
  const porConvertir = datos.cotizaciones.find((c) => `convertir/${c.numero}` === vista && !c.factura);
  const ficha = datos.clientes.find((c) => `cliente/${c.id}` === vista);
  const porRepetir = datos.facturas.find((f) => `repetir/${f.encf}` === vista);
  const porFacturar = datos.clientes.find((c) => `facturar/${c.id}` === vista);
  const origen: Partida | undefined = porConvertir
    ?? (porRepetir && { cliente: porRepetir.cliente, lineas: porRepetir.lineas, descuento: porRepetir.descuento })
    ?? (porFacturar && { cliente: { id: porFacturar.id, nombre: porFacturar.nombre, documento: porFacturar.documento } });
  const facturando = vista === 'nueva' || !!origen;

  const seccion = factura ? 'facturas'
    : cotizacion || vista === 'nueva-cotizacion' ? 'cotizaciones'
    : ficha ? 'clientes'
    : facturando || vista === 'mas' || vista.startsWith('verificar') ? ''
    : (SECCIONES.find(([s]) => s === vista)?.[0] ?? 'inicio');
  const titulo = factura ? (factura.tipo === '34' ? 'Nota de crédito' : 'Factura')
    : cotizacion ? 'Cotización'
    : ficha ? ficha.nombre
    : facturando ? 'Nueva factura'
    : vista === 'nueva-cotizacion' ? 'Nueva cotización'
    : vista === 'mas' ? 'Más opciones'
    : vista.startsWith('verificar') ? 'Comprobar factura'
    : SECCIONES.find(([s]) => s === seccion)![1];
  const lista = seccion === vista || (seccion === 'inicio' && !factura);

  const enInicio = lista && seccion === 'inicio';

  return (
    <div className="lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] print:block">
      <aside className="oscuro no-imprimir sticky top-0 hidden h-screen flex-col overflow-y-auto bg-tinta text-white lg:flex">
        <a href="#inicio" className="flex h-14 shrink-0 items-center gap-2.5 border-b border-white/15 px-5 text-lg font-semibold" aria-label="Cuadre, ir al inicio">
          <img src="./logo-claro.svg" alt="" className="size-6" />
          Cuadre
        </a>
        <nav aria-label="Módulos" className="flex-1 py-3">
          {MODULOS.map(([grupo, paginas]) => (
            <div key={grupo} className="mb-3">
              {grupo && <h2 className="px-5 pt-2 pb-1 text-[13px] text-white/60">{grupo}</h2>}
              {SECCIONES.filter(([s]) => paginas.includes(s)).map(([pagina, texto, Icono]) => (
                <a key={pagina} href={`#${pagina}`} aria-current={seccion === pagina ? 'page' : undefined} className="flex min-h-10 items-center gap-3 px-5 text-white/85 hover:bg-white/10 hover:text-white aria-[current]:bg-white/15 aria-[current]:font-semibold aria-[current]:text-white aria-[current]:[&>svg]:text-rosa">
                  <Icono aria-hidden size={18} />
                  {texto}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-white/15 px-5 py-3 text-sm">
          <p className="truncate font-medium">{datos.negocio.nombre || 'Tu negocio'}</p>
          <p className="truncate text-white/60">{datos.negocio.rnc ? `RNC ${datos.negocio.rnc}` : 'Sin RNC'}</p>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col pb-20 lg:pb-0 print:block print:pb-0">
      <header className="no-imprimir sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-linea bg-white px-4 lg:px-6">
        <a href="#inicio" aria-label="Cuadre, ir al inicio" className="shrink-0 lg:hidden"><img src="./logo.svg" alt="" className="size-7" /></a>
        <h1 className="titulo mr-auto min-w-0 truncate max-lg:ml-1">{titulo}</h1>
        <Asistente datos={datos} />
        {!facturando && <a href="#nueva" className="boton boton-principal"><Plus aria-hidden size={17} /><span className="max-sm:sr-only">Nueva factura</span></a>}
      </header>

      <main className="w-full max-w-[90rem] flex-1 p-4 lg:p-6 print:max-w-none print:p-0">
          {enInicio && <Inicio datos={datos} />}
          {factura && <VerFactura key={vista} factura={factura} datos={datos} cambiar={cambiar} />}
          {cotizacion && <VerCotizacion cotizacion={cotizacion} datos={datos} cambiar={cambiar} />}
          {ficha && <VerCliente key={vista} ficha={ficha} datos={datos} cambiar={cambiar} />}
          {facturando && (
            <NuevaFactura
              key={vista}
              datos={datos}
              origen={origen}
              facturar={(f, desde) => {
                cambiar((d) => emitirFactura(d, f, desde));
                ir(f.encf);
              }}
            />
          )}
          {vista === 'nueva-cotizacion' && (
            <NuevaFactura
              key={vista}
              datos={datos}
              cotizar={(c) => {
                cambiar((d) => guardarCotizacion(d, c));
                ir(c.numero);
              }}
            />
          )}
          {vista.startsWith('verificar') && <Verificar datos={datos} consulta={vista.split('?')[1] ?? ''} />}
          {vista === 'mas' && (
            <nav aria-label="Más opciones" className="cuadro divide-y divide-linea">
              {SECCIONES.filter(([s]) => !EN_CELULAR.includes(s)).map(([pagina, texto, Icono]) => (
                <a key={pagina} href={`#${pagina}`} className="flex min-h-13 items-center gap-3 px-4 font-medium"><Icono aria-hidden size={20} />{texto}</a>
              ))}
            </nav>
          )}
          {lista && seccion === 'facturas' && <Historial facturas={datos.facturas} />}
          {lista && seccion === 'cotizaciones' && <Cotizaciones datos={datos} />}
          {lista && seccion === 'clientes' && <Clientes datos={datos} cambiar={cambiar} />}
          {lista && seccion === 'productos' && <Productos datos={datos} cambiar={cambiar} />}
          {lista && seccion === 'gastos' && <Gastos datos={datos} cambiar={cambiar} />}
          {lista && seccion === 'reportes' && <Reportes datos={datos} />}
          {lista && seccion === 'negocio' && <MiNegocio datos={datos} cambiar={cambiar} />}
      </main>

      <footer className="no-imprimir px-4 py-5 text-sm text-gris lg:px-6">
        Demostración sin valor fiscal. Los datos se guardan solo en este navegador. Hecho por{' '}
        <a className="enlace" href="https://github.com/dienelycuesta">Dienely Cuesta</a>.
      </footer>

      <nav aria-label="Secciones" className="no-imprimir fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-linea bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[...SECCIONES.filter(([s]) => EN_CELULAR.includes(s)), ['mas', 'Más', Menu] as const].map(([pagina, texto, Icono]) => (
          <a key={pagina} href={`#${pagina}`} aria-current={seccion === pagina || vista === pagina ? 'page' : undefined} className="flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-medium text-gris aria-[current]:font-semibold aria-[current]:text-[#8f3f58]">
            <Icono aria-hidden size={22} />
            {texto}
          </a>
        ))}
      </nav>
    </div>
    </div>
  );
}
