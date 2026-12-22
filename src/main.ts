// Reads the settings, starts the server.

import { buildApp } from './app.ts';
import { Sallimmang } from './sallimmang.ts';

const url = process.env.SALLIMMANG_URL || 'http://127.0.0.1:3000';
const token = process.env.SALLIMMANG_TOKEN?.trim();
const host = process.env.DUREBAK_HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4000);

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!token) stop('Set SALLIMMANG_TOKEN to a token with Read and write. sallimmang makes one under Tokens. The README says how.');
if (!/^https?:\/\//.test(url) || !URL.canParse(url)) stop(`SALLIMMANG_URL is "${url}". It has to be an address, like http://127.0.0.1:3000.`);
if (!Number.isInteger(port) || port < 0 || port > 65535) stop(`PORT is "${process.env.PORT}". It has to be a number, like 4000.`);

const server = buildApp({ sallimmang: new Sallimmang(url, token) });
server.on('error', (error: NodeJS.ErrnoException) =>
  stop(error.code === 'EADDRINUSE' ? `Port ${port} is taken. Set PORT to another number.` : error.message),
);
server.listen(port, host, () => console.log(`The shelf is at http://${host}:${port}`));
