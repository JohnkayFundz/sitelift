import { createHmac } from "node:crypto";
import { isIP } from "node:net";

const MAX_BODY_BYTES = 8 * 1024;
const ALLOWED_INTERESTS = new Set([
  "Website audit and improvements",
  "Business website",
  "E-commerce website",
  "Website redesign",
  "Custom web application",
  "Collaboration or other"
]);

function send(res, status, payload) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.json(payload);
}

function clean(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validEmail(value) {
  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value) && value.length <= 254;
}

function validWebsite(value) {
  if (!value) return true;
  try {
    const url = new URL(/^https?:\\/\\//i.test(value) ? value : `https://${value}`);
    return ["http:", "https:"].includes(url.protocol) &&
      Boolean(url.hostname.includes(".")) &&
      !url.username && !url.password &&
      url.hostname.length <= 253;
  } catch {
    return false;
  }
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const originUrl = new URL(origin);
    const requestHost = req.headers["x-forwarded-host"] || req.headers.host;
    return originUrl.protocol === "https:" && originUrl.host === requestHost;
  } catch {
    return false;
  }
}

// Only trust Vercel's platform-provided client IP header. Never fall back to
// x-forwarded-for, which may contain attacker-controlled values.
function trustedVercelIp(req) {
  const value = req.headers["x-vercel-forwarded-for"];
  if (typeof value !== "string" || !value.trim()) return "";
  const candidate = value.split(",")[0].trim();
  return isIP(candidate) ? candidate : "";
}

async function verifyTurnstile(token, secret, remoteIp, expectedHost) {
  const body = new URLSearchParams({ secret, response: token });
  body.set("remoteip", remoteIp);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) return false;
  const result = await response.json();
  return result.success === true && result.hostname === expectedHost;
}

async function applyRateLimit(ip, supabaseUrl, serviceKey) {
  const baseUrl = supabaseUrl.endsWith("/") ? supabaseUrl.slice(0, -1) : supabaseUrl;
  const ipHash = createHmac("sha256", serviceKey).update(ip).digest("hex");
  const response = await fetch(`${baseUrl}/rest/v1/rpc/consume_sitelift_rate_limit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`
    },
    body: JSON.stringify({ p_ip_hash: ipHash }),
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error("Rate limiter unavailable");
  return (await response.json()) === true;
}

function bodyByteLength(body) {
  try {
    if (typeof body === "string" || Buffer.isBuffer(body)) return Buffer.byteLength(body);
    return Buffer.byteLength(JSON.stringify(body));
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }
  if (!sameOrigin(req)) return send(res, 403, { error: "Request could not be verified." });

  const rawLengthHeader = req.headers["content-length"];
  if (rawLengthHeader !== undefined) {
    const declaredLength = Number(rawLengthHeader);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0 || declaredLength > MAX_BODY_BYTES) {
      return send(res, 413, { error: "Please shorten your enquiry and try again." });
    }
  }

  if (bodyByteLength(req.body) > MAX_BODY_BYTES) {
    return send(res, 413, { error: "Please shorten your enquiry and try again." });
  }

  let body = req.body;
  if (typeof body === "string" || Buffer.isBuffer(body)) {
    try { body = JSON.parse(body.toString()); } catch { body = null; }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return send(res, 400, { error: "Please check the form and try again." });
  }

  const company = clean(body.company, 120);
  const contactName = clean(body.contactName, 100);
  const email = clean(body.email, 254).toLowerCase();
  const phone = clean(body.phone, 40);
  const website = clean(body.website, 2048);
  const serviceInterest = clean(body.serviceInterest, 80);
  const message = clean(body.message, 1200);
  const submissionId = clean(body.submissionId, 36);
  const token = clean(body.turnstileToken, 2048);
  const honeypot = clean(body.companyWebsite, 200);

  if (honeypot) return send(res, 200, { success: true, message: "Thank you. Your enquiry has been received." });
  if (
    company.length < 2 || contactName.length < 2 ||
    !validEmail(email) || !validWebsite(website) ||
    !ALLOWED_INTERESTS.has(serviceInterest) ||
    body.contactConsent !== true ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId) ||
    !token
  ) {
    return send(res, 400, { error: "Please complete the required fields and consent before submitting." });
  }

  const supabaseUrl = process.env.CRM_SUPABASE_URL;
  const serviceKey = process.env.CRM_SUPABASE_SERVICE_ROLE_KEY;
  const ownerId = process.env.CRM_OWNER_ID;
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  if (!supabaseUrl || !serviceKey || !ownerId || !turnstileSecret) {
    return send(res, 503, { error: "The enquiry service is temporarily unavailable. Please use the email contact option." });
  }

  const remoteIp = trustedVercelIp(req);
  if (!remoteIp) return send(res, 403, { error: "Request could not be verified." });

  try {
    if (!(await applyRateLimit(remoteIp, supabaseUrl, serviceKey))) {
      return send(res, 429, { error: "Too many attempts. Please wait a few minutes and try again." });
    }
    const expectedHost = req.headers["x-forwarded-host"] || req.headers.host;
    if (!(await verifyTurnstile(token, turnstileSecret, remoteIp, expectedHost))) {
      return send(res, 400, { error: "Please complete the anti-spam check and try again." });
    }

    const normalizedWebsite = website
      ? (/^https?:\\/\\//i.test(website) ? website : `https://${website}`)
      : "";
    const payload = { company, contactName, email, phone, website: normalizedWebsite, serviceInterest, message };
    const payloadHash = createHmac("sha256", serviceKey).update(JSON.stringify(payload)).digest("hex");
    const response = await fetch(`${supabaseUrl.replace(/\\/$/, "")}/rest/v1/rpc/submit_sitelift_lead`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      },
      body: JSON.stringify({
        p_submission_id: submissionId,
        p_payload_hash: payloadHash,
        p_owner_id: ownerId,
        p_company: company,
        p_contact_name: contactName,
        p_email: email,
        p_phone: phone || null,
        p_website: normalizedWebsite || null,
        p_service_interest: serviceInterest,
        p_message: message
      }),
      signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) return send(res, 503, { error: "We could not save your enquiry right now. Please try again shortly." });

    return send(res, 200, {
      success: true,
      message: "Thank you. Your enquiry has been received. JohnKay Fundz will review it and respond."
    });
  } catch {
    return send(res, 503, { error: "The enquiry service is temporarily unavailable. Please try again shortly." });
  }
}
