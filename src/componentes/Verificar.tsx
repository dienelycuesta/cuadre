import { CircleCheck, CircleX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { firmaValida, parametrosQR } from '../logica/ecf';
import type { Datos } from '../tipos';

/** A donde lleva el código QR: compara sus datos con el comprobante guardado y comprueba la firma. */
export function Verificar({ datos, consulta }: { datos: Datos; consulta: string }) {
  const p = new URLSearchParams(consulta);
  const factura = datos.facturas.find((f) => f.encf === p.get('ENCF'));
  const coincide = !!factura?.ecf && parametrosQR(factura, datos.negocio).toString() === p.toString();
  const [firma, setFirma] = useState<boolean | null>(null);
  const xml = factura?.ecf?.xml;
  useEffect(() => {
    if (xml) firmaValida(xml).then(setFirma);
  }, [xml]);
  const bien = coincide && firma;
  return (
    <section className="bloque max-w-xl">
      {factura && coincide && firma === null ? <p>Comprobando la firma…</p> : (
        <>
          <h2 className={`flex items-center gap-2 subtitulo ${bien ? 'text-verde' : 'text-rojo'}`}>
            {bien ? <CircleCheck aria-hidden /> : <CircleX aria-hidden />}{bien ? 'El comprobante coincide' : 'No se pudo comprobar'}
          </h2>
          <p className="mt-2">
            {bien
              ? 'Los datos del código son iguales a los guardados y nadie cambió el documento después de firmarlo.'
              : factura ? 'Los datos no coinciden con el comprobante guardado.' : 'Este comprobante no está guardado en este navegador. La demostración guarda los datos solo en el equipo donde se creó.'}
          </p>
        </>
      )}
      <dl className="numeros mt-5 divide-y divide-linea text-sm">
        {[...p].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-gris">{k}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{v || 'No lleva'}</dd></div>)}
      </dl>
      <p className="mt-5 text-sm text-gris">Esta es una demostración. Los comprobantes reales se consultan en la página de la DGII.</p>
    </section>
  );
}
