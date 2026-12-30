// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the real download code against a server that misbehaves.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const assert = require('assert');
const body = require('crypto').randomBytes(3 << 20);
let drops = 0, cookie = '';

const server = http.createServer((req, res) => {
  const range = /bytes=(\d+)-/.exec(req.headers.range || '');
  const from = range ? Number(range[1]) : 0;
  cookie = req.headers.cookie || '';
  if (req.url === '/missing.zip') { res.writeHead(404); return res.end('no'); }
  if (req.url === '/moved') { res.writeHead(302, { location: '/ok.zip' }); return res.end(); }
  if (req.url === '/file') { res.writeHead(302, { location: 'file:///etc/passwd' }); return res.end(); }
  if (req.url === '/norange.zip') {  // ignores Range after a drop: must restart
    res.writeHead(200, { 'content-length': body.length });
    if (drops++ < 1) { res.write(body.subarray(0, 1 << 20), () => res.destroy()); return; }
    return res.end(body);
  }
  if (req.url === '/drop.zip') {
    res.writeHead(from ? 206 : 200, { 'content-length': body.length - from,
      ...(from && { 'content-range': `bytes ${from}-${body.length - 1}/${body.length}` }) });
    if (drops++ < 2) { res.write(body.subarray(from, from + (1 << 20)), () => setTimeout(() => res.destroy(), 50)); return; }
    return res.end(body.subarray(from));
  }
  if (req.url === '/slow.zip') {
    res.writeHead(200, { 'content-length': body.length });
    const t = setInterval(() => res.write(Buffer.alloc(4096)), 30);
    return res.on('close', () => clearInterval(t));
  }
  res.writeHead(200, { 'content-length': body.length });
  res.end(body);
});

function run(url, dir, env = {}) {
  return new Promise((resolve) => {
    const p = spawn(process.argv[2], ['--test-case=download from a server'], {
      env: { ...process.env, no_proxy: '127.0.0.1', LUMEN_DIR: dir, LUMEN_URL: `http://127.0.0.1:${server.address().port}${url}`, ...env } });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.on('close', (code) => { assert.strictEqual(code, 0, out); resolve(/RESULT (\d) (.*)/.exec(out).slice(1)); });
  });
}

server.listen(0, '127.0.0.1', async () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lumen-')), 'a', 'downloads');
  const same = (name) => assert.ok(fs.readFileSync(path.join(dir, name)).equals(body), name);
  const DONE = '2', FAILED = '3', CANCELLED = '4';
  assert.deepStrictEqual(await run('/ok.zip', dir), [DONE, 'ok.zip']); same('ok.zip');
  assert.strictEqual(cookie, 'a=1');
  assert.deepStrictEqual(await run('/ok.zip', dir), [DONE, 'ok (2).zip']); same('ok (2).zip');
  assert.deepStrictEqual(await run('/moved', dir), [DONE, 'moved']); same('moved');
  drops = 0; assert.deepStrictEqual(await run('/drop.zip', dir), [DONE, 'drop.zip']); same('drop.zip');
  assert.strictEqual(drops, 3);
  drops = 0; assert.deepStrictEqual(await run('/norange.zip', dir), [DONE, 'norange.zip']); same('norange.zip');
  assert.strictEqual((await run('/missing.zip', dir))[0], FAILED);
  assert.strictEqual((await run('/file', dir))[0], FAILED);
  assert.strictEqual((await run('/slow.zip', dir, { LUMEN_CANCEL: '1' }))[0], CANCELLED);
  assert.deepStrictEqual(fs.readdirSync(dir).filter((f) => /part|missing|slow|passwd|^file$/.test(f)), []);
  console.log('downloads: ok');
  process.exit(0);
});
