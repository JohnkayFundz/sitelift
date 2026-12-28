import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/intake.js";

const ENV = {
  CRM_SUPABASE_URL: "https://staging.example.supabase.co",
  CRM_SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  CRM_OWNER_ID: "11111111-1111-4111-8111-111111111111",
  TURNSTILE_SECRET_KEY: "test-turnstile-secret"
};

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; return this; },
    json(value) { this.body = value; return this; }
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

function request(body = validBody(), headers = {}) {
  return {
    method: "POST",
    headers: {
      origin: "https://sitelift-preview.example.vercel.app",
      host: "sitelift-preview.example.vercel.app",
      "x-forwarded-host": "sitelift-preview.example.vercel.app",
      "x-vercel-forwarded-for": "203.0.113.10",
      ...headers
    },
    body
  };
}

function withEnvironment(values, fn) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
  return Promise.resolve().then(fn).finally(() => {
    Object.keys(values).forEach((key) => {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    });
  });
}

function mockFetch(implementation) {
  const previous = globalThis.fetch;
  globalThis.fetch = implementation;
  return () => { globalThis.fetch = previous; };
}

function jsonResponse(value, ok = true) {
  return { ok, json: async () => value };
}

test("intake endpoint rejects methods other than POST", async () => {
  const res = createResponse();
  await handler({ method: "GET", headers: {} }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, "POST");
});

test("intake endpoint rejects cross-origin requests", async () => {
  const res = createResponse();
  await handler(request(validBody(), { origin: "https://attacker.example" }), res);
  assert.equal(res.statusCode, 403);
});

test("intake endpoint rejects missing or untrusted client IP instead of trusting x-forwarded-for", async () => {
  await withEnvironment(ENV, async () => {
    let calls = 0;
    const restore = mockFetch(async () => { calls += 1; return jsonResponse(true); });
    try {
      const res = createResponse();
      await handler(request(validBody(), {
        "x-vercel-forwarded-for": undefined,
        "x-forwarded-for": "198.51.100.77"
      }), res);
      assert.equal(res.statusCode, 403);
      assert.equal(calls, 0);
    } finally { restore(); }
  });
});

test("intake endpoint rejects oversized parsed bodies even without Content-Length", async () => {
  const res = createResponse();
  await handler(request(validBody({ message: "x".repeat(9000) }), { "content-length": undefined }), res);
  assert.equal(res.statusCode, 413);
});

test("intake endpoint rejects oversized declared Content-Length", async () => {
  const res = createResponse();
  await handler(request(validBody(), { "content-length": "9000" }), res);
  assert.equal(res.statusCode, 413);
});

test("intake endpoint rejects invalid JSON", async () => {
  const res = createResponse();
  await handler(request("{not-json}"), res);
  assert.equal(res.statusCode, 400);
});

test("intake endpoint requires explicit contact consent", async () => {
  const res = createResponse();
  await handler(request(validBody({ contactConsent: false })), res);
  assert.equal(res.statusCode, 400);
});

test("intake endpoint rejects malformed website URLs", async () => {
  const res = createResponse();
  await handler(request(validBody({ website: "javascript:alert(1)" })), res);
  assert.equal(res.statusCode, 400);
});

test("intake endpoint fails closed when server integration secrets are absent", async () => {
  await withEnvironment({
    CRM_SUPABASE_URL: undefined,
    CRM_SUPABASE_SERVICE_ROLE_KEY: undefined,
    CRM_OWNER_ID: undefined,
    TURNSTILE_SECRET_KEY: undefined
  }, async () => {
    const res = createResponse();
    await handler(request(), res);
    assert.equal(res.statusCode, 503);
  });
});

test("honeypot submissions receive a generic acknowledgement without CRM writes", async () => {
  let calls = 0;
  const restore = mockFetch(async () => { calls += 1; return jsonResponse(true); });
  try {
    const res = createResponse();
    await handler(request(validBody({ companyWebsite: "spam.example" })), res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(calls, 0);
  } finally { restore(); }
});

test("rate limiter rejection stops processing before Turnstile or CRM writes", async () => {
  await withEnvironment(ENV, async () => {
    let calls = 0;
    const restore = mockFetch(async () => { calls += 1; return jsonResponse(false); });
    try {
      const res = createResponse();
      await handler(request(), res);
      assert.equal(res.statusCode, 429);
      assert.equal(calls, 1);
    } finally { restore(); }
  });
});

test("failed Turnstile verification prevents CRM writes", async () => {
  await withEnvironment(ENV, async () => {
    let calls = 0;
    const restore = mockFetch(async () => {
      calls += 1;
      return calls === 1 ? jsonResponse(true) : jsonResponse({ success: false, hostname: "attacker.example" });
    });
    try {
      const res = createResponse();
      await handler(request(), res);
      assert.equal(res.statusCode, 400);
      assert.equal(calls, 2);
    } finally { restore(); }
  });
});

test("valid enquiry is rate-limited, Turnstile-verified, and sent to the CRM RPC", async () => {
  await withEnvironment(ENV, async () => {
    const calls = [];
    const restore = mockFetch(async (url, options) => {
      calls.push({ url: String(url), options });
      if (String(url).includes("consume_sitelift_rate_limit")) return jsonResponse(true);
      if (String(url).includes("siteverify")) return jsonResponse({ success: true, hostname: "sitelift-preview.example.vercel.app" });
      if (String(url).includes("submit_sitelift_lead")) return jsonResponse({ success: true, duplicate: false, lead_id: 42 });
      throw new Error("Unexpected fetch URL");
    });
    try {
      const res = createResponse();
      await handler(request(), res);
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.success, true);
      assert.equal(calls.length, 3);
      assert.match(calls[0].url, /consume_sitelift_rate_limit/);
      assert.match(calls[1].url, /siteverify/);
      assert.match(calls[2].url, /submit_sitelift_lead/);
      assert.equal(calls[1].options.headers["Content-Type"], "application/x-www-form-urlencoded");
      assert.match(calls[2].options.headers.Authorization, /^Bearer /);
    } finally { restore(); }
  });
});

test("CRM outage returns a generic service-unavailable response", async () => {
  await withEnvironment(ENV, async () => {
    let calls = 0;
    const restore = mockFetch(async (url) => {
      calls += 1;
      if (String(url).includes("consume_sitelift_rate_limit")) return jsonResponse(true);
      if (String(url).includes("siteverify")) return jsonResponse({ success: true, hostname: "sitelift-preview.example.vercel.app" });
      return jsonResponse({ message: "internal database error" }, false);
    });
    try {
      const res = createResponse();
      await handler(request(), res);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.error, "We could not save your enquiry right now. Please try again shortly.");
      assert.equal(calls, 3);
    } finally { restore(); }
  });
});
