import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';

/** Pone la marca en el título de la pestaña (misma regla que src/config/brand.ts). */
function tituloConMarca(marca: string): Plugin {
  const nombre = marca.toLowerCase() === 'demo' ? 'Taller del Sur' : 'GER-MANIA';
  return {
    name: 'titulo-con-marca',
    transformIndexHtml: (html) => html.replaceAll('%TITULO%', `${nombre} · Ingresos y Gastos`),
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), tailwindcss(), tituloConMarca(process.env.VITE_BRAND ?? env.VITE_BRAND ?? '')],
    build: {
      rollupOptions: {
        output: {
          // Las librerías cambian poco: en archivos aparte, el navegador las guarda en caché
          // entre una versión y otra de la app. Los gráficos y cada vista ya se cargan bajo demanda.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
            if (/[\\/]node_modules[\\/]@supabase[\\/]/.test(id)) return 'supabase';
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
