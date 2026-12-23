# Cuadre

**[Probar Cuadre en línea](https://dienelycuesta.github.io/cuadre/)**

Factura, cobra y cuadra. Aplicación web para que un negocio dominicano cree sus facturas, calcule el ITBIS y las guarde en PDF.

> **Demostración sin valor fiscal.** No se conecta con la DGII. Los negocios, clientes y RNC de muestra son ficticios.

![Inicio de Cuadre con ventas, gastos, pendientes del día y cuentas por cobrar](docs/inicio.png)

![Creación de una factura en Cuadre](docs/nueva-factura.png)

## Qué hace

- **Inicio** con los pendientes del día y la comparación con el mes anterior.
- **Facturas** de consumo (E32) y de crédito fiscal (E31), con ITBIS de 18 %, 16 % o exento, descuento y vista previa.
- **Comprobante electrónico:** crea el XML, lo firma, genera el código de seguridad y el QR, y simula el envío y la respuesta de la DGII.
- **Sin internet:** sigue facturando en contingencia y envía lo pendiente al volver la conexión.
- **Cobros:** ventas a crédito, abonos, facturas vencidas y recordatorio por WhatsApp.
- **Inventario:** la existencia baja al vender y avisa cuando se acaba. Al recibir mercancía, calcula el costo y anota el gasto.
- **Clientes** con historial, estado de cuenta por WhatsApp y facturas que se repiten con un toque.
- **Cotizaciones** que se convierten en factura y avisan cuando vencen.
- **Gastos y reportes** con la ganancia estimada del mes y descarga para Excel.
- **Anulaciones** con nota de crédito (E34), sin borrar facturas.
- **Asistente** que responde preguntas como «¿quién me debe?» con los datos del negocio. Sus respuestas están programadas, no usa inteligencia artificial.
- **Copia de seguridad** para guardar los datos o pasarlos a otro equipo.

## Qué es real y qué es simulado

| Parte | Estado |
|---|---|
| XML | Sigue los campos del formato e-CF 1.0 de la DGII. No se ha validado con su esquema oficial |
| Firma | RSA con SHA-256, con una clave de prueba creada en el navegador |
| Envío a la DGII | Simulado |
| Código QR | Abre una comprobación dentro de esta demostración |

Para emitir de verdad hacen falta un certificado digital, la autorización de la DGII y un servidor.

## Tecnologías

React, TypeScript, Tailwind CSS, Vite y Vitest. Los datos se guardan en el navegador.

## Cómo usarla

```bash
npm install
npm run dev
```

Otros comandos: `npm test` ejecuta las pruebas y `npm run build` prepara la versión para publicar.

## Cómo está organizada

| Carpeta | Contenido |
|---|---|
| `src/logica` | Cálculos, inventario, comprobante electrónico, asistente y datos guardados, con sus pruebas |
| `src/componentes` | Las pantallas y la hoja de la factura |

Los montos se guardan en centavos para que los decimales no causen errores de redondeo.

## Para crecer

Las pantallas no guardan nada por su cuenta: todo pasa por `src/logica/datos.ts`. Para usarlo en una empresa grande faltarían un servidor con base de datos, usuarios con permisos y varias sucursales.

Hecho por [Dienely Cuesta](https://github.com/dienelycuesta).
