const API_BASE_URL = "/api/qr";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } catch (cause) {
    const error = new Error("The clinic service could not be reached. Please try again.");
    error.cause = cause;
    throw error;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error?.message || data?.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export function getAvailability(branch, date) {
  const query = new URLSearchParams({ branch, date });
  return request(`/availability?${query}`);
}

export function registerPatient(payload, idempotencyKey) {
  return request("/register", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(payload),
  });
}

export function bookAppointment(payload, idempotencyKey) {
  return request("/book", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(payload),
  });
}
