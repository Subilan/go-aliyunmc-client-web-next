// import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from "vite";

const rootDir = fileURLToPath(new URL('.', import.meta.url));

function getFrontendCommit() {
	try {
		return execSync('git rev-parse --short=7 HEAD', { cwd: rootDir }).toString().trim();
	} catch {
		return 'unknown';
	}
}

export default defineConfig({
  define: {
    __FRONTEND_COMMIT__: JSON.stringify(getFrontendCommit()),
  },
  plugins: [tailwindcss(), react()],
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:45678',
        changeOrigin: true,
        secure: false,
        configure(proxy) {
          // 后端按 Origin 执行 CORS；开发代理应与 changeOrigin 一致，去掉浏览器源。
          proxy.on('proxyReq', proxyReq => {
            proxyReq.removeHeader('origin');
          });

          // 后端把会话 Cookie 固定写在 Path=/lab-v1，而代理把 API 挂在 /api 前缀下。
          // 不同步 Cookie 路径的话，浏览器会把它存到 /lab-v1，后续 /api/lab-v1 请求
          // 不会携带会话，表现为登录成功后立刻被重新踢回登录页。
          proxy.on('proxyRes', proxyRes => {
            const cookies = proxyRes.headers['set-cookie'];
            if (cookies) {
              proxyRes.headers['set-cookie'] = cookies.map(cookie =>
                cookie.replace(/Path=\/lab-v1/gi, 'Path=/api/lab-v1')
              );
            }
          });
        },
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  }
});
