import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function resolveProxyTarget(
  explicitTarget: string | undefined,
  apiUrl: string | undefined,
  fallback: string,
): string {
  const trimmedTarget = explicitTarget?.trim();
  if (trimmedTarget) {
    return trimmedTarget.replace(/\/+$/, '');
  }

  const trimmedApiUrl = apiUrl?.trim();
  if (trimmedApiUrl && /^https?:\/\//i.test(trimmedApiUrl)) {
    return new URL(trimmedApiUrl).origin;
  }

  return fallback;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const userProxyTarget = resolveProxyTarget(
    env.VITE_USER_PROXY_TARGET,
    env.VITE_USER_API_URL,
    'http://172.23.13.54:5133',
  );
  const hrProxyTarget = resolveProxyTarget(
    env.VITE_HR_PROXY_TARGET,
    env.VITE_HR_PROFILE_API_URL,
    'http://172.23.13.54:5111',
  );
  const vaiProxyTarget = resolveProxyTarget(
    env.VITE_VAI_PROXY_TARGET,
    env.VITE_VAI_API_URL,
    'http://172.23.13.54:3333',
  );

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react-router-dom',
        'zustand',
        'zustand/middleware',
        '@tanstack/react-query',
        'axios',
        'lucide-react',
        'react-hook-form',
        '@hookform/resolvers/zod',
        'zod',
        'recharts',
        'react-markdown',
        'remark-gfm',
        'dompurify',
        'clsx',
        'tailwind-merge',
      ],
    },
    server: {
      port: 5173,
      host: true,
      headers: {
        'Cache-Control': 'no-store',
      },
      proxy: {
        '/user-api': {
          target: userProxyTarget,
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/user-api/, '/api'),
        },
        '/hr-api': {
          target: hrProxyTarget,
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/hr-api/, '/api'),
        },
        '/hr-files': {
          target: hrProxyTarget,
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/hr-files/, '/files'),
        },
        '/api/chat/stream': {
          target: vaiProxyTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Accept-Encoding', 'identity');
              proxyReq.setHeader('Cache-Control', 'no-cache');
            });
            proxy.on('proxyRes', (proxyRes) => {
              proxyRes.headers['cache-control'] = 'no-cache, no-transform';
              proxyRes.headers['x-accel-buffering'] = 'no';
            });
          },
        },
        '/api': {
          target: vaiProxyTarget,
          changeOrigin: true,
        },
        '/health': {
          target: vaiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
