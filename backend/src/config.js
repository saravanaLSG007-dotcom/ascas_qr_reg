import "dotenv/config";

const apiBaseUrl = process.env.ACUCARE_API_BASE_URL || "http://127.0.0.1:4000/api";
const parsedApiBaseUrl = new URL(apiBaseUrl);
const acucareRouteMode = process.env.ACUCARE_ROUTE_MODE || (process.env.NODE_ENV === "production" ? "nginx" : "direct");

if (!["direct", "nginx"].includes(acucareRouteMode)) {
  throw new Error("ACUCARE_ROUTE_MODE must be either direct or nginx.");
}

if (process.env.NODE_ENV === "production" && parsedApiBaseUrl.protocol !== "https:") {
  throw new Error("ACUCARE_API_BASE_URL must use HTTPS in production.");
}
if (process.env.NODE_ENV === "production" && acucareRouteMode !== "nginx") {
  throw new Error("Production Premier Plus requests must use the ACuCare Nginx routes.");
}

export const config = {
  port: Number(process.env.QR_BACKEND_PORT || 4001),
  host: process.env.QR_BACKEND_HOST || "127.0.0.1",
  trustProxy: process.env.QR_TRUST_PROXY || "",
  acucareApiBaseUrl: apiBaseUrl.replace(/\/$/, ""),
  acucareRouteMode,
  acucareServiceToken: process.env.ACUCARE_SERVICE_TOKEN || "",
  mockMode: process.env.NODE_ENV !== "production" && process.env.QR_MOCK_MODE === "true",
  corsOrigins: (process.env.QR_CORS_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};

if (process.env.NODE_ENV === "production" && (!config.acucareServiceToken || config.acucareServiceToken.length < 32 || config.acucareServiceToken === "local-premier-plus-development-token")) {
  throw new Error("ACUCARE_SERVICE_TOKEN must be a production secret with at least 32 characters.");
}
