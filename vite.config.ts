import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface NodeLikeReq {
  method?: string;
  setEncoding?: (encoding: string) => void;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

function readRequestBody(req: NodeLikeReq): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.setEncoding?.('utf8');
    req.on?.('data', (chunk) => {
      data += String(chunk ?? '');
    });
    req.on?.('end', () => resolve(data));
    req.on?.('error', (err) => reject(err));
  });
}

function localEsgApiPlugin(openaiApiKey?: string): Plugin {
  return {
    name: 'local-esg-api-middleware',
    configureServer(server) {
      server.middlewares.use('/api/esg-estimate', async (rawReq, res, next) => {
        const req = rawReq as unknown as NodeLikeReq;
        if (req.method !== 'POST') {
          next();
          return;
        }
        try {
          const rawBody = await readRequestBody(req);
          const parsedBody = rawBody
            ? (JSON.parse(rawBody) as Record<string, unknown>)
            : {};

          const mod = await server.ssrLoadModule('/api/esg-estimate.ts');
          const result = await mod.runOpenAiEsgEstimation({
            title: String(parsedBody.title || '').trim(),
            description: String(parsedBody.description || '').trim(),
            imageUrl:
              typeof parsedBody.imageUrl === 'string'
                ? parsedBody.imageUrl.trim()
                : undefined,
            extraImageUrls: Array.isArray(parsedBody.extraImageUrls)
              ? parsedBody.extraImageUrls.filter((u): u is string => typeof u === 'string')
              : undefined,
            apiKey: openaiApiKey,
          });

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(result));
        } catch (err) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: true,
              fallback: true,
              reason: err instanceof Error ? err.message : 'Local API fallback',
            })
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), localEsgApiPlugin(env.OPENAI_API_KEY)],
  };
});
