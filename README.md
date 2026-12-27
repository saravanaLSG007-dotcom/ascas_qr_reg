# ACuCare QR Patient Portal

This standalone portal collects patient registration and appointment details in the browser and sends them to its Premier Plus server. That server forwards only the required operations to ACuCare. It has no patient or appointment database and stores no records locally. ACuCare remains responsible for validation, patient matching, availability, IDs, and appointment creation.

## Project layout

- `src/` and `backend/` contain the standalone QR portal and its server.
- `acucare-frontend/` contains the existing ACuCare-hosted QR page and its helpers; the ACuCare frontend imports and builds this source from here.
- `deployment/acucare-nginx.locations.conf` is the Premier Plus Nginx location source included by the ACuCare frontend image.
- ACuCare route handlers stay in `apps/backend` so the ACuCare server can compile and mount them. Compose and shared environment settings stay beside the applications that load them.

## Local development

Start the database from the repository root:

```powershell
npm run db:up
```

In a second PowerShell window, start the ACuCare backend:

```powershell
cd "C:\Users\allwi\Desktop\Premium-Healthhub"
npm run backend:dev
```

The local backend listens on port 4000. `premier-plus-qr/.env` points to `http://127.0.0.1:4000/api` and its service token must match `apps/backend/.env`.

In a third PowerShell window, start Premier Plus:

```powershell
cd "C:\Users\allwi\Desktop\Premium-Healthhub\premier-plus-qr"
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`. Premier Plus Vite forwards its `/api` requests to the Premier Plus server on port 4001. The Premier Plus server forwards only registration, availability, and booking to ACuCare on port 4000.

For the QR proxy behind a local reverse proxy, set `QR_TRUST_PROXY=loopback` so public rate limits see the client IP forwarded by that proxy.

## Public operations

- `POST /api/qr/register` forwards to ACuCare registration handling.
- `GET /api/qr/availability` forwards to ACuCare appointment availability handling.
- `POST /api/qr/book` forwards to ACuCare appointment booking handling.

The browser never receives the ACuCare service token. The Premier Plus server applies an exact CORS origin allowlist, body limits, rate limits, and a fixed upstream route allowlist. ACuCare's integration routes require the shared service token and retain schema validation, rate limits, honeypot checks, availability checks, and idempotency handling. In production, Premier Plus uses ACuCare Nginx over HTTPS; Nginx allows the Premier Plus server's source IP for the three integration routes and internally forwards them to the backend. Production requires a 32-character-or-longer token. The Nginx location source of truth is `deployment/acucare-nginx.locations.conf`, which the ACuCare frontend image includes in its server configuration.

## Deployment

Build and host the Vite `dist` directory on the QR site's web server, routing `/api/qr/*` to the Premier Plus server on port 4001. For production, set `ACUCARE_API_BASE_URL` to the ACuCare Nginx HTTPS API origin, not the backend's port 4000. The ACuCare production Compose configuration exposes port 4000 only to its internal Docker network; Nginx reaches it as `backend:4000`. Configure the ACuCare Nginx allowlist with the Premier Plus server's stable source IP and use the same `ACUCARE_SERVICE_TOKEN` / `PREMIER_PLUS_SERVICE_TOKEN` on both servers. Do not use the development Compose override in production because it publishes port 4000 for local development.
