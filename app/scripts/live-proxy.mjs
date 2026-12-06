// Serves the published site (GitHub Pages) on http://127.0.0.1:5199, so the end-to-end tests, which open
// «/», run against the real build that friends get. Used by playwright.live.config.ts.
import { createServer } from 'node:http';

const site = process.env.LIVE_URL ?? 'https://ghostwalker4.github.io/tonetaste/';
const { origin, pathname: base } = new URL(site);
createServer(async (req, res) => {
  const path = req.url.startsWith(base) ? req.url : base + req.url.replace(/^\//, '');
  try {
    const upstream = await fetch(origin + path, { headers: { 'cache-control': 'no-cache' } });
    const headers = Object.fromEntries([...upstream.headers].filter(([name]) => !/^(content-encoding|content-length|transfer-encoding|connection)$/i.test(name)));
    res.writeHead(upstream.status, headers);
    res.end(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    res.writeHead(502).end(String(error));
  }
}).listen(5199, '127.0.0.1');
