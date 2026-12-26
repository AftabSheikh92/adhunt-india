// Run the service locally with an in-memory database. Only listen on this computer.
import http from 'node:http';
import worker from '../dist/server/index.js';
import {newDB} from './local-db.mjs';

const host = '127.0.0.1';
const port = 4377;
const origin = 'http://' + host + ':' + port;
const env = {DB:newDB(), SERPAPI_KEY:process.env.SERPAPI_KEY?.trim()};
http.createServer(async (req,res) => {
  if (req.headers.host !== host + ':' + port) return res.writeHead(403).end();
  try {
    const chunks = [];
    let bytes = 0;
    for await (const part of req) {
      bytes += part.length;
      if (bytes > 2048) return res.writeHead(413).end();
      chunks.push(part);
    }
    const headers = new Headers(req.headers);
    headers.set('cf-connecting-ip',host);
    const request = new Request(origin + req.url,{
      method:req.method, headers,
      body:req.method === 'POST' ? Buffer.concat(chunks) : undefined
    });
    const reply = await worker.fetch(request,env);
    res.writeHead(reply.status,Object.fromEntries(reply.headers.entries()));
    res.end(Buffer.from(await reply.arrayBuffer()));
  } catch {
    res.writeHead(500).end('Local preview failed.');
  }
}).listen(port,host,() => console.log('AdHunt preview ' + origin + '/ (' +
  (env.SERPAPI_KEY ? 'live searches use your SerpApi quota' : 'example and direct links') + ')'));
