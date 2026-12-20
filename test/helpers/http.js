import { request } from 'node:http';
import * as stream from 'node:stream';

// Keep exercising Node's HTTP parser and the same Express server when a sandbox
// permits listen() but blocks TCP connections to 127.0.0.1.
export function localFetch(t, server) {
  let inMemory = false;
  return async function fetchLocal(url, options) {
    const target = new URL(url);
    if (target.origin !== 'http://127.0.0.1:' + server.address().port) {
      throw new Error('Expected the test server on loopback');
    }
    if (!inMemory) {
      try {
        return await fetch(url, options);
      } catch (error) {
        if (error.cause?.code !== 'EACCES' || error.cause?.syscall !== 'connect') throw error;
        t.diagnostic('Loopback blocked (EACCES). Running HTTP assertions via in-memory duplex streams.');
        inMemory = true;
      }
    }
    return new Promise((resolve, reject) => {
      const req = request(target, {
        method: options.method,
        headers: { ...options.headers, connection: 'close' },
        createConnection() {
          const [client, peer] = stream.duplexPair();
          server.emit('connection', peer);
          return client;
        }
      }, response => {
        const chunks = [];
        response.on('data', chunk => chunks.push(chunk));
        response.on('error', reject);
        response.on('end', () => resolve(new Response(Buffer.concat(chunks), {
          status: response.statusCode, headers: response.headers
        })));
      });
      req.on('error', reject);
      req.end(options.body);
    });
  };
}
