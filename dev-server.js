import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IMAGE_EXTENSION_MIME_TYPES } from '../../../packages/types/src/scope.js';

const port = Number(process.env.WEB_PORT || 5173);
const root = fileURLToPath(new URL('.', import.meta.url));
const packagesRoot = fileURLToPath(new URL('../../../packages/', import.meta.url));

const imageContentTypes = Object.fromEntries(
  Object.entries(IMAGE_EXTENSION_MIME_TYPES).map(([extension, mimeType]) => [`.${extension}`, mimeType])
);

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  ...imageContentTypes
};

createServer((request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  const requested = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const { filePath, basePath } = resolveRequestedFile(requested);
  const relativePath = relative(basePath, filePath);

  if (relativePath.startsWith('..') || relativePath === '' || !existsSync(filePath)) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }

  response.writeHead(200, {
    'content-type': contentTypes[extname(filePath)] || 'application/octet-stream',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cache-control': 'no-store'
  });
  createReadStream(filePath).pipe(response);
}).listen(port, () => {
  console.log(`AI Layer Studio web shell listening on http://localhost:${port}`);
});

function resolveRequestedFile(requested) {
  if (requested.startsWith('/packages/')) {
    return {
      filePath: normalize(join(packagesRoot, requested.replace('/packages/', ''))),
      basePath: packagesRoot
    };
  }

  return {
    filePath: normalize(join(root, requested)),
    basePath: root
  };
}
