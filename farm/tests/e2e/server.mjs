// Starts `vite preview` on a free port for the browser checks and returns its URL.
import { preview } from 'vite';

export async function startPreview(base = './') {
  const server = await preview({ preview: { port: 0, strictPort: false, open: false }, base, logLevel: 'error' });
  const url = server.resolvedUrls?.local?.[0];
  if (!url) throw new Error('preview server did not start');
  return { url, close: () => server.httpServer.close() };
}

export const launchArgs = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
