import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base relativa: así funciona dentro de una carpeta, como en GitHub Pages
export default defineConfig({ base: './', plugins: [react(), tailwindcss()] });
