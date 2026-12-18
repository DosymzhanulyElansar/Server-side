// Small helpers that wrap node:http, so route handlers stay short.

export class PayloadTooLargeError extends Error {
  constructor(limit) {
    super(`Request body is larger than ${limit} bytes`);
    this.name = 'PayloadTooLargeError';
    this.limit = limit;
  }
}

function send(res, status, contentType, body, headers = {}) {
  const payload = body ?? '';
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

export function sendHtml(res, status, html, headers) {
  send(res, status, 'text/html; charset=utf-8', html, headers);
}

export function sendJson(res, status, data, headers) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(data), headers);
}

export function sendText(res, status, contentType, text, headers) {
  send(res, status, contentType, text, headers);
}

/** For 204 and other responses without a body. */
export function sendEmpty(res, status, headers = {}) {
  res.writeHead(status, headers);
  res.end();
}

/** Query string of a URL object as a plain object. */
export function parseQuery(url) {
  return Object.fromEntries(url.searchParams);
}

/**
 * Reads the request body from the stream and counts the bytes.
 * When the limit is exceeded the chunks are dropped and the promise rejects with PayloadTooLargeError.
 * The rest of the upload is still consumed (and discarded), so the 413 response can be delivered
 * before the connection is closed.
 */
export function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > limit) {
      req.resume();
      reject(new PayloadTooLargeError(limit));
      return;
    }

    const chunks = [];
    let size = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return; // already rejected: discard the rest
      size += chunk.length;
      if (size > limit) {
        settled = true;
        chunks.length = 0;
        reject(new PayloadTooLargeError(limit));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}
