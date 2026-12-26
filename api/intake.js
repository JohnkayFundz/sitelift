import { createHash } from "node:crypto";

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
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.json(payload);
}

function clean(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

function validWebsite(value) {
  if (!value) return true;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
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

async function verifyTurnstile(token, secret, remoteIp) {
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) return false;
  const result = await response.json();
  return result.success === true;
}

async function applyRateLimit(ip) {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!baseUrl || !token) throw new Error("Rate limiter is not configured");
  const key = createHash("sha256").update(ip || "unknown").digest("hex");
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
  const pipeline = await fetch(`${baseUrl}/pipeline`, {
    method: "POST",
    headers,
    body: JSON.stringify([
      ["INCR", `sitelift:intake:${key}`],
      ["EXPIRE", `sitelift:intake:${key}`, 600]
    ]),
    signal: AbortSignal.timeout(4000)
  });
  if (!pipeline.ok) throw new Error("Rate limiter unavailable");
  const result = await pipeline.json();
  const count = Number(result?.[0]?.result);
  return Number.isFinite(count) && count <= 5;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }
  if (!sameOrigin(req)) return send(res, 403, { error: "Request could not be verified." });

  const rawLength = Number(req.headers["content-length"] || 0);
  if (rawLength > MAX_BODY_BYTES) return send(res, 413, { error: "Please shorten your enquiry and try again." });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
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
    message.length > 1200 || phone.length > 40 || !token
  ) {
    return send(res, 400, { error: "Please complete the required fields and consent before submitting." });
  }

  const supabaseUrl = process.env.CRM_SUPABASE_URL;
  const serviceKey = process.env.CRM_SUPABASE_SERVICE_ROLE_KEY;
  const ownerId = process.env.CRM_OWNER_ID;
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  const rateLimitConfigured = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!supabaseUrl || !serviceKey || !ownerId || !turnstileSecret || !rateLimitConfigured) {
    return send(res, 503, { error: "The enquiry service is temporarily unavailable. Please use the email contact option." });
  }

  const forwardedFor = req.headers["x-forwarded-for"];
  const remoteIp = req.headers["x-vercel-forwarded-for"] ||
    (typeof forwardedFor === "string" ? forwardedFor.split(",")[0].trim() : "");

  try {
    if (!(await applyRateLimit(remoteIp))) {
      return send(res, 429, { error: "Too many attempts. Please wait a few minutes and try again." });
    }
    if (!(await verifyTurnstile(token, turnstileSecret, remoteIp))) {
      return send(res, 400, { error: "Please complete the anti-spam check and try again." });
    }

    const normalizedWebsite = website
      ? (/^https?:\/\//i.test(website) ? website : `https://${website}`)
      : "";
    const payload = {
      company,
      contactName,
      email,
      phone,
      website: normalizedWebsite,
      serviceInterest,
      message
    };
    const payloadHash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
    const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/submit_sitelift_lead`, {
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
