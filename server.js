import expressApp from './app.js';
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  expressApp.listen(Number(process.env.PORT) || 3000);
  process.argv[1] = '';
}
// Plain Node.js HTTP server (no Express). Routes live in one table: "METHOD /path" -> handler.

import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { STUDENT, BODY_LIMIT_BYTES } from './lib/config.js';
import { calculate } from './lib/calculator.js';
import { validate, validateLimit } from './lib/validate.js';
import { sendHtml, sendJson, sendText, sendEmpty, readBody, parseQuery, PayloadTooLargeError } from './lib/http-utils.js';
import { ensureFile, getHistory, addRecord, clearHistory, StorageError } from './lib/storage.js';
import { renderForm, renderResultPage, renderAboutPage, renderErrorPage } from './lib/views.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Optional .env support without a package (Node 20.12+). Missing file is fine.
try {
  process.loadEnvFile();
} catch {
  /* no .env file */
}

const isApi = (url) => url.pathname.startsWith('/api/');

// ---------- helpers ----------

function runCalculation(values) {
  return { input: values, result: calculate(values), calculatedAt: new Date().toISOString() };
}

async function saveCalculation({ input, result, calculatedAt }) {
  await addRecord({ input, result, createdAt: calculatedAt });
}

function sendError(res, url, status, title, message, extra = {}, headers = {}) {
  if (isApi(url)) return sendJson(res, status, { error: title.replaceAll(' ', ''), message, ...extra }, headers);
  return sendHtml(res, status, renderErrorPage(status, title, message), headers);
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// ---------- route handlers ----------

async function showForm(req, res) {
  sendHtml(res, 200, await renderForm());
}

async function serveCss(req, res) {
  const css = await readFile(path.join(ROOT, 'public', 'style.css'), 'utf8');
  sendText(res, 200, 'text/css; charset=utf-8', css);
}

async function calculateForm(req, res) {
  const body = await readBody(req, BODY_LIMIT_BYTES); // throws PayloadTooLargeError -> 413
  const raw = Object.fromEntries(new URLSearchParams(body));
  const { ok, values, errors } = validate(raw);

  if (!ok) {
    // 400, and the entered values stay in the form
    return sendHtml(res, 400, await renderForm({ values: raw, errors }));
  }

  const calculation = runCalculation(values);
  await saveCalculation(calculation);
  const history = await getHistory(10);
  sendHtml(res, 200, renderResultPage({ ...calculation, history }));
}

async function calculateApi(req, res, url) {
  const { ok, values, errors } = validate(parseQuery(url));
  if (!ok) return sendJson(res, 400, { error: 'ValidationError', details: errors });

  const calculation = runCalculation(values);
  await saveCalculation(calculation);
  sendJson(res, 200, calculation);
}

async function historyApi(req, res, url) {
  const { ok, value, errors } = validateLimit(url.searchParams.get('limit') ?? undefined);
  if (!ok) return sendJson(res, 400, { error: 'ValidationError', details: errors });
  sendJson(res, 200, await getHistory(value));
}

async function historyCsv(req, res) {
  const records = await getHistory();
  const lines = ['id,createdAt,weight_kg,height_cm,age,bmi,category'];
  for (const r of records) {
    lines.push([r.id, r.createdAt, r.input.weight, r.input.height, r.input.age, r.result.bmi, r.result.category].map(csvCell).join(','));
  }
  sendText(res, 200, 'text/csv; charset=utf-8', lines.join('\n') + '\n', {
    'Content-Disposition': 'attachment; filename="history.csv"',
  });
}

async function historyDelete(req, res) {
  await clearHistory();
  sendEmpty(res, 204);
}

async function about(req, res) {
  sendHtml(res, 200, renderAboutPage());
}

const routes = new Map([
  ['GET /', showForm],
  ['GET /style.css', serveCss],
  ['POST /calculate', calculateForm],
  ['GET /api/calculate', calculateApi],
  ['GET /api/history', historyApi],
  ['GET /api/history.csv', historyCsv],
  ['DELETE /api/history', historyDelete],
  ['GET /about', about],
]);

// ---------- dispatch: 404 and 405 are handled in one place ----------

async function dispatch(req, res, url) {
  const handler = routes.get(`${req.method} ${url.pathname}`);
  if (handler) return handler(req, res, url);

  const allowed = [...routes.keys()]
    .map((key) => key.split(' '))
    .filter(([, p]) => p === url.pathname)
    .map(([method]) => method);

  if (allowed.length > 0) {
    return sendError(res, url, 405, 'Method Not Allowed', `Use ${allowed.join(', ')} for ${url.pathname}.`, {}, { Allow: allowed.join(', ') });
  }
  return sendError(res, url, 404, 'Not Found', `The path ${url.pathname} does not exist.`);
}

function handleFailure(err, res, url) {
  if (res.headersSent) {
    // Never call res.end() twice or write headers again (ERR_HTTP_HEADERS_SENT)
    if (!res.writableEnded) res.end();
    return;
  }
  if (err instanceof PayloadTooLargeError) {
    return sendError(res, url, 413, 'Payload Too Large', `The request body must not exceed ${BODY_LIMIT_BYTES} bytes.`, {}, { Connection: 'close' });
  }
  // Details go to the server log only, never to the client
  console.error(err instanceof StorageError ? `[storage] ${err.message}` : '[server]', err);
  sendError(res, url, 500, 'Internal Server Error', 'Something went wrong on the server. Please try again later.');
}

export function createAppServer({ log = console.log } = {}) {
  return http.createServer(async (req, res) => {
    const startedAt = process.hrtime.bigint();

    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      url = new URL('http://localhost/');
    }

    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
      log(`${new Date().toISOString()} ${req.method} ${url.pathname} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });

    try {
      await dispatch(req, res, url);
    } catch (err) {
      handleFailure(err, res, url);
    }
  });
}

// ---------- start (only when run directly: `node server.js`) ----------

async function start() {
  const seedInput = { weight: 70, height: 175, age: 20 };
  const seed = {
    id: crypto.randomUUID(),
    input: seedInput,
    result: calculate(seedInput),
    createdAt: new Date().toISOString(),
    note: `Seed record: ${STUDENT.fullName}, student ID ${STUDENT.studentId}, ${STUDENT.group}`,
  };
  await ensureFile([seed]);

  const port = Number(process.env.PORT) || 3000;
  createAppServer().listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  await start();
}
