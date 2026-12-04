// Throwaway dev harness config: proxies /api to the stub API for launch progress checks.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), react()],
	resolve: { tsconfigPaths: true },
	server: {
		port: 5273,
		proxy: {
			'/api': {
				target: 'http://localhost:45679',
				changeOrigin: true,
				rewrite: path => path.replace(/^\/api/, '')
			}
		}
	}
});
