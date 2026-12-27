import express from "express";
import { config } from "./config.js";

const PUBLIC_RATE_WINDOW_MS = 15 * 60 * 1000;
const PUBLIC_RATE_LIMIT = 30;

const upstreamPaths = config.acucareRouteMode === "nginx"
  ? {
      availability: "/integrations/premier-plus/availability",
      register: "/integrations/premier-plus/register",
      book: "/integrations/premier-plus/book",
    }
  : {
      availability: "/appointments/integrations/premier-plus/availability",
      register: "/patients/integrations/premier-plus/register",
      book: "/appointments/integrations/premier-plus/book",
    };

function rateLimit() {
  const clients = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || "unknown";
    const current = clients.get(key);
    if (!current || current.resetAt <= now) {
      clients.set(key, { count: 1, resetAt: now + PUBLIC_RATE_WINDOW_MS });
      return next();
    }
    if (current.count >= PUBLIC_RATE_LIMIT) {
      return res.status(429).json({ error: { message: "Too many requests. Please try again later." } });
    }
    current.count += 1;
    return next();
  };
}

async function forward(res, path, method, body, idempotencyKey) {
  try {
    const upstream = await fetch(`${config.acucareApiBaseUrl}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        "X-PremierPlus-Service-Token": config.acucareServiceToken,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
    const contentType = upstream.headers.get("content-type");
    if (contentType) res.setHeader("Content-Type", contentType);
    res.status(upstream.status).send(await upstream.text());
  } catch {
    res.status(502).json({ error: { message: "The clinic service is temporarily unavailable. Please try again." } });
  }
}

const mockPatientsByPhone = new Map();
let mockPatientSeq = 1;
let mockCoupleSeq = 1;

function handleMockRegister(req, res) {
  const patient = req.body?.patient;
  const partner = req.body?.partner;
  if (!patient || typeof patient !== "object") {
    return res.status(400).json({ error: { message: "Patient details are required." } });
  }
  const firstName = String(patient.first_name || "").trim();
  const lastName = String(patient.last_name || "").trim();
  const phone = String(patient.phone || "").replace(/\D/g, "");

  if (!firstName || !lastName || !/^[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({ error: { message: "Please provide valid required patient details." } });
  }

  if (mockPatientsByPhone.has(phone)) {
    return res.status(409).json({ error: { message: "Patient 1's WhatsApp mobile number is already registered." } });
  }

  let partnerClean = null;
  if (partner && typeof partner === "object") {
    const pFirstName = String(partner.first_name || "").trim();
    const pLastName = String(partner.last_name || "").trim();
    const pPhone = String(partner.phone || "").replace(/\D/g, "");
    if (!pFirstName || !pLastName || !/^[6-9]\d{9}$/.test(pPhone)) {
      return res.status(400).json({ error: { message: "Please provide valid required details for Patient 2." } });
    }
    if (pPhone === phone) {
      return res.status(400).json({ error: { message: "Patient 2's mobile number must be different from Patient 1." } });
    }
    if (mockPatientsByPhone.has(pPhone)) {
      return res.status(409).json({ error: { message: "Patient 2's WhatsApp mobile number is already registered." } });
    }
    partnerClean = { pFirstName, pLastName, pPhone };
  }

  const year = new Date().getFullYear();
  const coupleId = partnerClean ? `CPL-${year}-${String(mockCoupleSeq++).padStart(4, "0")}` : null;
  const patientId = `ASC-${year}-${String(mockPatientSeq++).padStart(4, "0")}`;
  const fullName = patient.full_name || [patient.title, firstName, lastName].filter(Boolean).join(" ");
  const record = {
    patient_id: patientId,
    couple_id: coupleId || undefined,
    full_name: fullName,
    title: patient.title,
    purpose: patient.purpose,
    first_name: firstName,
    last_name: lastName,
    email: patient.email,
    phone,
    gender: patient.gender,
    date_of_birth: patient.date_of_birth,
    age: patient.age,
    blood_group: patient.blood_group,
    area_of_residency: patient.area_of_residency,
    referral_source: patient.referral_source,
  };
  mockPatientsByPhone.set(phone, record);

  let partnerRecord = null;
  if (partnerClean) {
    const partnerId = `ASC-${year}-${String(mockPatientSeq++).padStart(4, "0")}`;
    const pFullName = partner.full_name || [partner.title, partnerClean.pFirstName, partnerClean.pLastName].filter(Boolean).join(" ");
    partnerRecord = {
      patient_id: partnerId,
      couple_id: coupleId,
      full_name: pFullName,
      title: partner.title,
      purpose: partner.purpose || patient.purpose,
      first_name: partnerClean.pFirstName,
      last_name: partnerClean.pLastName,
      email: partner.email,
      phone: partnerClean.pPhone,
      gender: partner.gender,
      date_of_birth: partner.date_of_birth,
      age: partner.age,
      blood_group: partner.blood_group,
      area_of_residency: partner.area_of_residency,
      referral_source: partner.referral_source || patient.referral_source,
    };
    mockPatientsByPhone.set(partnerClean.pPhone, partnerRecord);
  }

  return res.status(201).json({
    data: {
      patient: record,
      ...(partnerRecord ? { partner: partnerRecord, couple_id: coupleId } : {}),
    },
  });
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  if (config.trustProxy) app.set("trust proxy", config.trustProxy);
  app.use((req, res, next) => {
    const origin = req.get("Origin");
    if (origin) {
      if (!config.corsOrigins.includes(origin.replace(/\/$/, ""))) {
        return res.status(403).json({ error: { message: "Origin is not allowed." } });
      }
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Idempotency-Key");
    res.setHeader("Access-Control-Max-Age", "600");
    if (req.method === "OPTIONS") return res.status(204).end();
    return next();
  });
  app.use(express.json({ limit: "32kb" }));
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/qr/")) {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
    }
    next();
  });

  app.get("/api/qr/health", (_req, res) => res.json({ status: "ok" }));

  app.get("/api/qr/availability", rateLimit(), async (req, res) => {
    const branch = typeof req.query.branch === "string" ? req.query.branch : "Kodambakkam";
    const date = typeof req.query.date === "string" ? req.query.date : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: { message: "A valid appointment date is required." } });
    }
    const query = new URLSearchParams({ branch, date });
    return forward(res, `${upstreamPaths.availability}?${query}`, "GET");
  });

  app.post("/api/qr/register", rateLimit(), (req, res) => {
    const idempotencyKey = String(req.get("Idempotency-Key") || "");
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      return res.status(400).json({ error: { message: "A valid Idempotency-Key header is required." } });
    }
    if (config.mockMode) {
      return handleMockRegister(req, res);
    }
    return forward(res, upstreamPaths.register, "POST", req.body, idempotencyKey);
  });

  app.post("/api/qr/book", rateLimit(), (req, res) => {
    const idempotencyKey = String(req.get("Idempotency-Key") || "");
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      return res.status(400).json({ error: { message: "A valid Idempotency-Key header is required." } });
    }
    return forward(res, upstreamPaths.book, "POST", req.body, idempotencyKey);
  });

  app.use((_req, res) => res.status(404).json({ error: { message: "Route not found." } }));
  return app;
}
