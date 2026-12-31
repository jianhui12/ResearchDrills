// Exercise the built Worker locally. Only this development adapter needs Node 22.13+.
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bundle } from './build.mjs';
function database() {
  const local = new DatabaseSync(':memory:');
  const here = new URL('./drizzle/', import.meta.url);
  for (const name of readdirSync(here)
    .filter((file) => file.endsWith('.sql'))
    .sort()) {
    local.exec(readFileSync(new URL(name, here), 'utf8'));
  }
  const DB = {
    prepare(text) {
      return {
        bind(...args) {
          const run = () => {
            const statement = local.prepare(text);
            if (/^\s*SELECT/i.test(text))
              return { results: statement.all(...args), meta: { changes: 0 } };
            return { results: [], meta: { changes: statement.run(...args).changes } };
          };
          return { run };
        },
      };
    },
    async batch(statements) {
      local.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map((s) => s.run());
        local.exec('COMMIT');
        return results;
      } catch (error) {
        local.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { DB, local };
}
async function preview(port = 0) {
  const code = bundle();
  const { default: worker } = await import(
    'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
  );
  const { DB, local } = database();
  let url;
  const server = createServer(async (req, res) => {
    try {
      if ('http://' + req.headers.host !== url) {
        res.writeHead(403);
        res.end();
        return;
      }
      const body = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 96 * 1024) {
          res.writeHead(413);
          res.end();
          return;
        }
        body.push(part);
      }
      const request = new Request(url + req.url, {
        method: req.method,
        headers: req.headers,
        body: body.length ? Buffer.concat(body) : undefined,
      });
      const response = await worker.fetch(request, { DB });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(500);
      res.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  url = 'http://127.0.0.1:' + server.address().port;
  async function close() {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    local.close();
  }
  return { url, close };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = await preview(8788);
  console.log('ResearchDrills cloud preview', app.url);
  process.once('SIGINT', () => void app.close());
}

export { database, preview };
