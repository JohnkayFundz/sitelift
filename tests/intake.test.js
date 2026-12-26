import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/intake.js";

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    }
  };
}

function validBody(overrides = {}) {
  return {
    company: "Example Company",
    contactName: "Alex Example",
    email: "alex@example.com",
    phone: "",
    website: "https://example.com",
    serviceInterest: "Business website",
    message: "Please contact me about a new website.",
    contactConsent: true,
    companyWebsite: "",
    submissionId: "a6d6c4d2-51ab-4a65-ae8c-8e6a41c81a09",
    turnstileToken: "test-token",
    ...overrides
  };
}

test("intake endpoint rejects methods other than POST", async () => {
  const res = createResponse();
  await handler({ method: "GET", headers: {} }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, "POST");
});

test("intake endpoint rejects cross-origin requests", async () => {
  const res = createResponse();
  await handler({
    method: "POST",
    headers: { origin: "https://attacker.example", host: "sitelift.vercel.app" },
    body: validBody()
  }, res);
  assert.equal(res.statusCode, 403);
});

test("intake endpoint requires explicit contact consent", async () => {
  const res = createResponse();
  await handler({
    method: "POST",
    headers: { origin: "https://sitelift.vercel.app", host: "sitelift.vercel.app" },
    body: validBody({ contactConsent: false })
  }, res);
  assert.equal(res.statusCode, 400);
});

test("intake endpoint fails closed when server integration secrets are absent", async () => {
  const names = [
    "CRM_SUPABASE_URL",
    "CRM_SUPABASE_SERVICE_ROLE_KEY",
    "CRM_OWNER_ID",
    "TURNSTILE_SECRET_KEY"
  ];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => delete process.env[name]);
  try {
    const res = createResponse();
    await handler({
      method: "POST",
      headers: { origin: "https://sitelift.vercel.app", host: "sitelift.vercel.app" },
      body: validBody()
    }, res);
    assert.equal(res.statusCode, 503);
  } finally {
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("honeypot submissions receive a generic acknowledgement without CRM configuration", async () => {
  const res = createResponse();
  await handler({
    method: "POST",
    headers: { origin: "https://sitelift.vercel.app", host: "sitelift.vercel.app" },
    body: validBody({ companyWebsite: "spam.example" })
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
});
