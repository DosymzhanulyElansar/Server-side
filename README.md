# WT2 Assignment 2: Clinic Appointments

Variant 14, main resource Doctor. Student Anuar Yelansar, ID 254693, group SE-2522.

Express 5 MVC app with EJS pages, doctor CRUD and read-only JSON endpoints. Run with `npm install` and `npm start`; use `npm run dev` for watch mode. The A1 BMI calculator remains at `/calculator` and `/api/calculate`.

Doctor list supports case-insensitive search, specialty filtering, and sorting by name, specialty, room or experience. Room numbers are unique and duplicates return HTTP 409. The doctor JSON file is `data/doctors.json`.

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Home |
| GET/POST | `/doctors`, `/doctors/new` | List and create |
| GET/POST | `/doctors/:id`, `/doctors/:id/edit` | Details and update |
| POST | `/doctors/:id/delete` | Delete |
| GET | `/api/doctors`, `/api/doctors/:id` | JSON reads |
| GET | `/calculator`, `/api/calculate` | A1 BMI calculator |

The A1 calculator documentation follows.

- **Student:** Anuar Yelansar, student ID 254693, group SE-2522
- **Variant 14:** Clinic Appointments
- **A1 calculator:** BMI, WHO category and healthy weight range
- **Course:** Web Technologies 2 (Back End), WT (B) 1208, Assignment 1: Server-Side Programming Fundamentals with Node.js

A small web service built with **Node.js only**: the built-in `http` module, no Express, no body-parser, no runtime dependencies.
The browser sends a form, the server validates it, calculates BMI, stores the result in `data/history.json` and answers with HTML or JSON.

## Install and run

Requires Node.js 22 or newer (tested on the current LTS line).

```bash
git clone <repository-url>
cd wt2-v14-yelansar
npm install      # nothing to download: dependencies is empty, this only creates the lock file
npm test         # 37 tests with the built-in node:test runner
npm start        # http://localhost:3000
npm run dev      # same, restarts on file changes (node --watch)
```

## Environment variables

Copy `.env.example` to `.env` (optional). The server loads it with `process.loadEnvFile()`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port of the HTTP server |
| `HISTORY_FILE` | `data/history.json` | Path of the JSON history file (used by the tests too) |

## The calculator (variant 14)

Inputs: weight (kg), height (cm), age (years).

- BMI = weight / (height in m)², shown with one decimal. The category uses the unrounded value.
- WHO categories: underweight < 18.5, normal 18.5-24.9, overweight 25-29.9, obese >= 30.
- Healthy weight range for the height: 18.5 x h² to 24.9 x h² (h in metres).
- Under 18: the result contains a message that adult categories do not apply (`category: "not-applicable"`).

Validation limits (the same on the form and on the server, both read from `lib/config.js`):

| Field | Allowed values |
| --- | --- |
| weight | 20 - 300 kg |
| height | 50 - 250 cm |
| age | whole number, 1 - 120 |

## Endpoints

| Method | Path | Description | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/` | Form page | 200 HTML | |
| GET | `/style.css` | Stylesheet | 200 `text/css` | |
| POST | `/calculate` | Form body (`application/x-www-form-urlencoded`), HTML result page | 200 HTML | 400 HTML with errors and kept values; 413 if body > 10 KB |
| GET | `/api/calculate?weight=&height=&age=` | JSON result | 200 JSON | 400 `{ "error": "ValidationError", "details": {...} }` |
| GET | `/api/history?limit=` | History, newest first, limit 1-100 (default 20) | 200 JSON array | 400 for an invalid limit |
| GET | `/api/history.csv` | History as a CSV download (bonus) | 200 `text/csv` | |
| DELETE | `/api/history` | Clears the history | 204, empty body | |
| GET | `/about` | Name, student ID, variant, domain | 200 HTML | |
| any | unknown path | | | 404 HTML (JSON under `/api/`) |
| wrong method | known path | | | 405 with an `Allow` header |

Other errors: a missing or corrupted `data/history.json` gives an empty history (missing) or a generic 500 without a stack trace (corrupted; details only in the server log).

Example:

```bash
curl "http://localhost:3000/api/calculate?weight=70&height=175&age=20"
```

```json
{
  "input": { "weight": 70, "height": 175, "age": 20 },
  "result": { "bmi": 22.9, "category": "normal", "healthyWeightKg": { "min": 56.7, "max": 76.3 } },
  "calculatedAt": "2026-09-12T10:15:00.000Z"
}
```

Every request is logged when the response finishes:

```
2026-09-12T10:15:00.123Z POST /calculate 200 4.1ms
```

## Project structure

```
server.js            creates the server, route table, 404/405/413/500 handling, logging
lib/calculator.js    pure function: input object -> result object (no I/O)
lib/validate.js      validation of the raw input, returns { ok, values, errors }
lib/storage.js       reads and writes data/history.json with fs/promises and a promise queue
lib/http-utils.js    sendHtml, sendJson, sendText, sendEmpty, readBody, parseQuery
lib/views.js         HTML rendering with escaping
lib/config.js        student info, validation limits, body limit
public/index.html    form page (template filled by the server)
public/style.css     responsive styles
tests/               node:test tests: calculator, validation, HTTP integration
data/history.json    history; created by the server with a seed record if it does not exist
```

## Screenshots

| Form | Result | 400 page | Postman: `/api/calculate` |
| --- | --- | --- | --- |
| ![form](docs/screenshots/form.png) | ![result](docs/screenshots/result.png) | ![400](docs/screenshots/error-400.png) | ![postman](docs/screenshots/postman.png) |

## Decisions

1. **Route table instead of if/else.** One `Map` of `"METHOD /path"` to handler keeps routes in one place, and 404 and 405 (with the `Allow` header) are produced in a single function.
2. **Pure calculator, separate validation.** `calculator.js` does no I/O, so it is easy to test and can be reused in Assignment 2 inside an Express service layer; the HTTP layer only converts and validates data.
3. **One config for client and server limits.** The form's `min`/`max` attributes are rendered from `lib/config.js`, so they cannot drift from the server's checks. The server still validates everything, because requests can come from curl or Postman.
4. **Safe persistence.** All reads and writes go through one promise queue, and the file is replaced atomically (write to a temporary file, then rename), so parallel requests do not lose records and a crash does not leave a half-written file. A corrupted file is never overwritten.
5. **Streamed body with a hard limit.** The body is collected from `data` events and counted; above 10 KB the chunks are dropped and the answer is 413.
