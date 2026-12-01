# Billetterie frontend

Single-page application for the Billetterie ticketing platform (the backend is described in the [root README](../README.md)). Visitors browse and search events, users register, reserve tickets and follow their payment status live, and organizers create and manage their events.

| Light                                                             | Dark                                                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Events list, light theme](../docs/screenshots/events-light.png) | ![Events list, dark theme](../docs/screenshots/events-dark.png) |
| ![Event page](../docs/screenshots/event-detail-light.png)         | ![My tickets, dark theme](../docs/screenshots/tickets-dark.png) |

## Features

- **Public:** event list with search by city and date, event page, registration (with role choice) and login.
- **Users:** reserve a ticket (the login page sends you back to the event), "My tickets" with live status (RESERVED, then PAID or CANCELLED), cancellation with confirmation, editable profile.
- **Organizers:** list of their events, create and edit an event with dynamic attributes.
- **Everywhere:** loading, empty and error states, French interface, light and dark themes (automatic, with a manual toggle), responsive layout with a bottom navigation on phones.

## Stack

Angular 22 (standalone components, signals, `@if`/`@for`, lazy-loaded routes), TypeScript strict, Angular Material 3, typed reactive forms, RxJS (HTTP and polling), no NgRx. Unit tests with Vitest, end-to-end tests with Playwright, accessibility audit with axe-core, ESLint and Prettier. Served by nginx in a multi-stage Docker image.

## Run it locally

Requirements: Node.js `^22.22.3`, `^24.15.0` or `^26.0.0` (Angular 22), and the backend running (`docker compose up -d` at the repository root, the gateway must answer on `localhost:8080`).

```bash
cd frontend
npm ci
npm start        # http://localhost:4200
```

The dev server proxies `/api/*` to the gateway (`proxy.conf.json`), so the backend needs no CORS configuration.

| Command                                    | What it does                        |
| ------------------------------------------ | ----------------------------------- |
| `npm start`                                | Dev server with the proxy           |
| `npx ng test --no-watch`                   | Unit tests (Vitest)                 |
| `npx ng lint` and `npx prettier --check .` | Lint and formatting                 |
| `npm run build`                            | Production build                    |
| `npm run e2e`                              | End-to-end tests (simulated API)    |
| `E2E_REAL_API=true npm run e2e`            | Same journey against the real stack |

On Windows PowerShell, set the variable with `$env:E2E_REAL_API = 'true'` before running the command.

## Project structure

```
src/app/
  core/       auth (JWT, guards, session expiry), http (interceptors, ProblemDetail), models, notification, theme, error handler
  shared/     reusable components (loading/empty/error states, event card, confirm dialog), form helpers
  features/   auth, events, tickets, organizer, profile
e2e/          Playwright tests (simulated API by default), accessibility audit, screenshot generator
nginx/        nginx configuration template used by the Docker image
```

## Design decisions

- **One origin, no CORS.** The browser only talks to its own origin. In development the Angular proxy forwards `/api/*` to the gateway; in production nginx does the same (`/api/events` becomes `/events`). The backend was not modified.
- **Where the JWT is stored.** In `sessionStorage`: it survives a reload in the same tab and disappears when the tab closes. Memory only would log the user out on every reload (the token lasts one hour and there is no refresh token), and `localStorage` keeps it longer. The trade-off: any script running in the page can read it (XSS). It is reduced by Angular's template escaping, a Content-Security-Policy set by nginx, and the short token lifetime. An `HttpOnly` cookie set by the backend would be stronger (it would also need CSRF protection), but it needs a backend change. The token is decoded in the browser only to read the role and expiry; the backend remains the authority.
- **Interceptors.** One adds the `Authorization` header, only to calls to our own API. Another turns `ProblemDetail` responses (and the empty 401/403 bodies of Spring Security) into French messages. A request can opt out when its page shows its own, more specific error (for example "sold out").
- **Session expiry.** A timer on the token's `exp` claim logs the user out and returns to the login page. The timer is capped (a browser timer cannot exceed about 24.8 days) and checked again when it fires.
- **Live ticket status.** Payment is asynchronous (Kafka), so "My tickets" polls with RxJS while a ticket is `RESERVED`, then stops by itself (after two minutes at most, or when the user leaves the page). A failed refresh keeps the last data and retries.
- **Forms.** Typed reactive forms. Backend validation errors (`errors` in the `ProblemDetail`) are shown under the matching field. Dates are entered in local time and converted to UTC for the API.
- **Guards are not security.** Route guards only improve the experience. Roles and ownership are enforced by the backend (403).
- **Accessibility.** Skip link, labelled landmarks, `aria-current`, decorative icons hidden from assistive technologies, status shown with text and icon (not only colour), reduced-motion support.

## Tests

- **Unit tests** cover services, interceptors, guards, helpers and the main components, including the live status polling with simulated timers.
- **End-to-end tests (Playwright, Chromium).** The same journey (register, log in, reserve, follow the status) runs either against a simulated API answered inside the browser (default, used in CI) or against the real stack with `E2E_REAL_API=true`. Real payments are random (about 20% are declined), so that mode accepts "Payé" or "Annulé". Each run creates an `e2e.<timestamp>@example.com` account.
- **Accessibility audit.** axe-core (WCAG 2.0 and 2.1, levels A and AA) runs on ten pages, in light and dark themes, on desktop and on a phone-sized screen, plus a keyboard test of the skip link.
- **Screenshots** of this README are generated with `SCREENSHOTS=true npx playwright test screenshots`.

## Docker

The root `docker-compose.yml` has a `frontend` service built from this folder: `docker compose up -d --build` serves the application at <http://localhost:4300>, and nginx forwards `/api/` to the gateway (`API_UPSTREAM=http://api-gateway:8080`).

To run the image on its own, against a gateway published on your machine:

```bash
docker build -t billetterie-frontend frontend
docker run -p 4300:80 -e API_UPSTREAM=http://host.docker.internal:8080 \
  --add-host=host.docker.internal:host-gateway billetterie-frontend
```

Stage 1 builds the application with Node, stage 2 serves the static files with nginx. nginx forwards `/api/` to `API_UPSTREAM` (default `http://api-gateway:8080`, the gateway's name on the Docker Compose network), falls back to `index.html` for Angular routes, never caches `index.html`, caches hashed files for a year, and sets security headers including a Content-Security-Policy. nginx resolves the upstream name at startup and refuses to start if it cannot.

## Continuous integration

`.github/workflows/frontend-ci.yml` runs only when `frontend/` changes: formatting, lint, unit tests and build; end-to-end tests with the HTML report kept as an artifact; a build and smoke test of the Docker image (static files, Angular routes, security headers, 404, proxy rule). On a merge to `main`, once everything is green, the image is published to Docker Hub as `billetterie-frontend` (`latest` and the commit hash). Dependabot proposes npm and GitHub Actions updates.

## Known limitations

These are choices or constraints of a learning project:

- The JWT is readable by scripts running in the page (see the storage decision above).
- The API has no pagination and no "my events" endpoint: the list loads every event and the organizer page filters by `organizerId` in the browser.
- The API only exposes `totalSeats`, so remaining seats cannot be shown.
- The ticket API returns no event title: "My tickets" requests each distinct event once (the backend caches them in Redis).
- Payments are simulated (about 20% are declined), and there is no payment form.
- The role is chosen at registration (a backend simplification for the demo).
- Backend validation messages are displayed as returned (English); the rest of the interface is French only, with dates shown in the browser's time zone.
- Editing an event that already took place requires a new future date (the backend validates it).
- Event attributes are entered as text; an untouched value keeps its original type.
- The Content-Security-Policy still allows inline styles (Angular and Material inject them). A nonce would be stricter.
- The container has no HTTPS or HSTS (to be handled where HTTPS ends) and runs the official nginx image as root.
- The theme choice is applied when the application starts, so a brief flash of the other theme is possible (an inline script would break the policy).
- End-to-end tests run on Chromium only, and real-stack runs leave test accounts in the database. The automated accessibility audit detects only part of the issues, and no screen-reader test was done.
