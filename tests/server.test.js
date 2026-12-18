import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

// The history file must be set BEFORE the server modules are used.
const dir = await mkdtemp(path.join(tmpdir(), 'wt2-a1-'));
const historyFile = path.join(dir, 'history.json');
process.env.HISTORY_FILE = historyFile;

const { createAppServer } = await import('../server.js');

let server;
let base;

before(async () => {
  server = createAppServer({ log: () => {} });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

const form = (data) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(data).toString(),
});

test('DELETE /api/history -> 204 with an empty body', async () => {
  const res = await fetch(`${base}/api/history`, { method: 'DELETE' });
  assert.equal(res.status, 204);
  assert.equal(await res.text(), '');
});

test('GET / -> 200 HTML form with the personal footer', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  const html = await res.text();
  assert.match(html, /<label for="weight">/);
  assert.match(html, /Anuar Yelansar/);
  assert.match(html, /254693/);
  assert.match(html, /min="20" max="300"/); // client limits come from the same config as the server
});

test('GET /style.css -> 200 text/css', async () => {
  const res = await fetch(`${base}/style.css`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/css/);
});

test('POST /calculate valid -> 200 result page with category label', async () => {
  const res = await fetch(`${base}/calculate`, form({ weight: '70', height: '175', age: '20' }));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /22\.9/);
  assert.match(html, /Normal/);
  assert.match(html, /Calculate again/);
  assert.match(html, /Last 10 calculations/);
});

test('POST /calculate invalid -> 400 page with all errors and kept values', async () => {
  const res = await fetch(`${base}/calculate`, form({ weight: '70', height: '999', age: '' }));
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.match(html, /Height must be between 50 and 250 cm/);
  assert.match(html, /Age is required/);
  assert.match(html, /value="70"/);
  assert.match(html, /value="999"/);
});

test('POST /calculate escapes HTML in entered values (no XSS)', async () => {
  const res = await fetch(`${base}/calculate`, form({ weight: '"><script>alert(1)</script>', height: '170', age: '30' }));
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.doesNotMatch(html, /<script>alert/);
});

test('POST /calculate with a body over 10 KB -> 413', async () => {
  const res = await fetch(`${base}/calculate`, form({ weight: '70', height: '175', age: 'x'.repeat(20 * 1024) }));
  assert.equal(res.status, 413);
});

test('GET /api/calculate valid -> 200 JSON in the documented shape', async () => {
  const res = await fetch(`${base}/api/calculate?weight=70&height=175&age=20`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  const body = await res.json();
  assert.deepEqual(body.input, { weight: 70, height: 175, age: 20 });
  assert.deepEqual(body.result, { bmi: 22.9, category: 'normal', healthyWeightKg: { min: 56.7, max: 76.3 } });
  assert.ok(!Number.isNaN(Date.parse(body.calculatedAt)));
});

test('GET /api/calculate invalid -> 400 JSON ValidationError with details', async () => {
  const res = await fetch(`${base}/api/calculate?weight=abc&height=&age=5.5`);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'ValidationError');
  assert.deepEqual(Object.keys(body.details).sort(), ['age', 'height', 'weight']);
});

test('GET /api/history -> newest first, limit works, invalid limit -> 400', async () => {
  await fetch(`${base}/api/calculate?weight=50&height=175&age=25`);
  const res = await fetch(`${base}/api/history?limit=2`);
  assert.equal(res.status, 200);
  const list = await res.json();
  assert.equal(list.length, 2);
  assert.ok(list[0].createdAt >= list[1].createdAt);
  assert.equal(list[0].result.category, 'underweight');
  assert.ok(list[0].id && list[0].input && list[0].result && list[0].createdAt);

  for (const bad of ['0', '101', 'abc']) {
    const r = await fetch(`${base}/api/history?limit=${bad}`);
    assert.equal(r.status, 400, `limit=${bad}`);
  }
});

test('GET /api/history.csv -> text/csv attachment', async () => {
  const res = await fetch(`${base}/api/history.csv`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/csv/);
  assert.equal(res.headers.get('content-disposition'), 'attachment; filename="history.csv"');
  assert.match(await res.text(), /^id,createdAt,weight_kg,height_cm,age,bmi,category\n/);
});

test('GET /about -> 200 with name, ID, variant and domain', async () => {
  const html = await (await fetch(`${base}/about`)).text();
  for (const part of ['Anuar Yelansar', '254693', '14', 'Clinic Appointments']) assert.match(html, new RegExp(part));
});

test('wrong method -> 405 with Allow header', async () => {
  const res = await fetch(`${base}/calculate`);
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');
  const api = await fetch(`${base}/api/calculate`, { method: 'POST' });
  assert.equal(api.status, 405);
  assert.equal(api.headers.get('allow'), 'GET');
  const hist = await fetch(`${base}/api/history`, { method: 'PUT' });
  assert.equal(hist.headers.get('allow'), 'GET, DELETE');
});

test('unknown path -> 404 HTML, and 404 JSON under /api/', async () => {
  const html = await fetch(`${base}/nope`);
  assert.equal(html.status, 404);
  assert.match(html.headers.get('content-type'), /^text\/html/);
  const json = await fetch(`${base}/api/nope`);
  assert.equal(json.status, 404);
  assert.match(json.headers.get('content-type'), /^application\/json/);
});

test('20 simultaneous calculations lose no records', async () => {
  await fetch(`${base}/api/history`, { method: 'DELETE' });
  await Promise.all(Array.from({ length: 20 }, (_, i) => fetch(`${base}/api/calculate?weight=${60 + i}&height=170&age=30`)));
  const list = await (await fetch(`${base}/api/history?limit=100`)).json();
  assert.equal(list.length, 20);
  assert.equal(new Set(list.map((r) => r.id)).size, 20);
  const onDisk = JSON.parse(await readFile(historyFile, 'utf8'));
  assert.equal(onDisk.length, 20); // survives in the file, so it survives a restart
});

test('corrupted history file -> 500 with a generic message and no stack trace', async () => {
  const originalError = console.error;
  console.error = () => {}; // the server logs the details; keep the test output clean
  try {
    await writeFile(historyFile, '{ this is not json');
    const res = await fetch(`${base}/api/history`);
    assert.equal(res.status, 500);
    const text = await res.text();
    assert.doesNotMatch(text, /SyntaxError|at .*\.js|node:/);
    // the broken file is not overwritten by a new calculation
    const calc = await fetch(`${base}/api/calculate?weight=70&height=175&age=20`);
    assert.equal(calc.status, 500);
    assert.equal(await readFile(historyFile, 'utf8'), '{ this is not json');
  } finally {
    console.error = originalError;
    await writeFile(historyFile, '[]');
  }
});

test('the server logs one line per request', async () => {
  const lines = [];
  const logged = createAppServer({ log: (line) => lines.push(line) });
  await new Promise((resolve) => logged.listen(0, resolve));
  await fetch(`http://localhost:${logged.address().port}/about`);
  await new Promise((resolve) => logged.close(resolve));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^\d{4}-\d\d-\d\dT[\d:.]+Z GET \/about 200 \d+(\.\d+)?ms$/);
});
