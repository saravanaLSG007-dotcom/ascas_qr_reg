# QR portal architecture

The QR portal is a separate Vite application and Express allowlist proxy. It has no local patient, appointment, user, or idempotency storage. The QR server forwards three operations to the existing ACuCare backend and does not forward client authorization headers or expose general ACuCare routes.

## ACuCare workflows

Patient registration is submitted to the Premier Plus server at `POST /api/qr/register`. In development, the Premier Plus server calls the local ACuCare backend directly. In production it calls ACuCare Nginx at `POST /api/integrations/premier-plus/register`; Nginx internally routes the request to the ACuCare patient router. That route requires the server-to-server service token before creating the primary and optional partner through the existing patient service.

Appointment booking is available from the landing page without using the separate registration step. The booking request includes patient details; ACuCare’s patient service matches or creates the patient record and ACuCare’s appointment service validates/reserves an available slot and creates the appointment. The endpoint returns only the patient/appointment confirmation fields needed by the portal. The portal never constructs patient or appointment IDs.

Availability is read through the Premier Plus server at `GET /api/qr/availability`. Development calls the ACuCare backend on port 4000 directly; production calls the equivalent ACuCare Nginx route, which internally reaches the token-protected availability handler. Booking follows the same environment-dependent upstream path through `POST /api/qr/book`; ACuCare revalidates the selected time when creating the appointment.

## Public route protections

The integration routes require a constant-time checked shared token, use Zod request validation, rate limits, a honeypot field, idempotency keys for registration and booking, and sanitized responses. Configure ACuCare Nginx with exact locations and an allowlist for the Premier Plus server's static source IP. The Premier Plus server has an exact route allowlist, an exact CORS origin allowlist, a body limit, and a separate rate limit. The service token is server-side only. Rate limits and idempotency caching are process-local, matching the current single-process deployment pattern. ACuCare's appointment database remains the final guard against slot conflicts.

Registration and booking are public operations and do not require mobile OTP. Booking does not expose patient lookup or patient details; the patient enters their details and ACuCare applies its existing matching workflow.

## Local configuration

Use `.env.example` in this folder. `ACUCARE_API_BASE_URL` and `ACUCARE_SERVICE_TOKEN` are read only by the Premier Plus server and must not use a `VITE_` prefix. Development uses `http://127.0.0.1:4000/api`; production uses the ACuCare Nginx HTTPS API URL. Vite runs on port 3000 and its `/api` proxy targets the Premier Plus server on port 4001. In production, the ACuCare backend is reachable by Nginx over the internal Docker network, not through a host-published port.
