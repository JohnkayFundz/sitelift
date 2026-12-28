import { useEffect, useRef, useState } from "react";

const INTERESTS = [
  "Website audit and improvements",
  "Business website",
  "E-commerce website",
  "Website redesign",
  "Custom web application",
  "Collaboration or other"
];

export default function LeadEnquiryForm() {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const captchaRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!siteKey || !captchaRef.current) return undefined;

    const renderWidget = () => {
      if (!window.turnstile || !captchaRef.current || widgetIdRef.current !== null) return;
      widgetIdRef.current = window.turnstile.render(captchaRef.current, {
        sitekey: siteKey,
        callback: (token) => setCaptchaToken(token),
        "expired-callback": () => setCaptchaToken(""),
        "error-callback": () => setCaptchaToken("")
      });
    };

    if (window.turnstile) {
      renderWidget();
      return () => {
        if (widgetIdRef.current !== null && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
    }

    let script = document.querySelector('script[data-sitelift-turnstile="true"]');
    const ownsScript = !script;
    if (!script) {
      script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.siteliftTurnstile = "true";
      document.head.appendChild(script);
    }
    script.addEventListener("load", renderWidget);
    return () => {
      script.removeEventListener("load", renderWidget);
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      if (ownsScript && script.parentNode) script.parentNode.removeChild(script);
    };
  }, [siteKey]);

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus("");
    if (!captchaToken) {
      setStatus("Please complete the anti-spam check before submitting.");
      return;
    }

    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      company: String(data.get("company") || "").trim(),
      contactName: String(data.get("contactName") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      website: String(data.get("website") || "").trim(),
      serviceInterest: String(data.get("serviceInterest") || ""),
      message: String(data.get("message") || "").trim(),
      contactConsent: data.get("contactConsent") === "on",
      companyWebsite: String(data.get("companyWebsite") || ""),
      submissionId: crypto.randomUUID(),
      turnstileToken: captchaToken
    };

    setLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your enquiry could not be submitted. Please try again.");
      form.reset();
      setCaptchaToken("");
      if (window.turnstile && widgetIdRef.current !== null) {
        window.turnstile.reset(widgetIdRef.current);
      }
      setStatus(result.message || "Thank you. Your enquiry has been received.");
    } catch (error) {
      setStatus(error.message || "Your enquiry could not be submitted. Please try again.");
      if (window.turnstile && widgetIdRef.current !== null) {
        window.turnstile.reset(widgetIdRef.current);
        setCaptchaToken("");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="lead-enquiry-section" id="enquiry">
      <div className="lead-enquiry-intro">
        <span className="section-kicker">LET'S TALK ABOUT YOUR PROJECT</span>
        <h2>Tell me what you want to improve or build.</h2>
        <p>Share a few details and request a conversation. Your free SiteLift audit does not create a CRM lead unless you choose to contact me.</p>
        <p className="lead-enquiry-privacy">Your details are used to review and respond to this enquiry. No automated marketing messages are sent.</p>
        <a className="button button-secondary" href="mailto:johnkayfundz@gmail.com?subject=SiteLift%20project%20enquiry">Prefer email? Contact JohnKay ↗</a>
      </div>

      {!siteKey ? (
        <div className="lead-enquiry-unavailable" role="status">
          <strong>The secure enquiry form is being configured.</strong>
          <p>Please use the email link to contact JohnKay Fundz in the meantime.</p>
        </div>
      ) : (
        <form className="lead-enquiry-form" onSubmit={handleSubmit}>
          <div className="lead-form-grid">
            <label>Business or organisation name *
              <input name="company" type="text" minLength="2" maxLength="120" autoComplete="organization" required />
            </label>
            <label>Your name *
              <input name="contactName" type="text" minLength="2" maxLength="100" autoComplete="name" required />
            </label>
            <label>Email address *
              <input name="email" type="email" maxLength="254" autoComplete="email" required />
            </label>
            <label>Phone / WhatsApp (optional)
              <input name="phone" type="tel" maxLength="40" autoComplete="tel" />
            </label>
            <label className="lead-form-full">Current website (optional)
              <input name="website" type="text" inputMode="url" maxLength="2048" placeholder="https://yourbusiness.com" />
            </label>
            <label className="lead-form-full">What do you need help with? *
              <select name="serviceInterest" defaultValue="" required>
                <option value="" disabled>Select a service</option>
                {INTERESTS.map((interest) => <option key={interest} value={interest}>{interest}</option>)}
              </select>
            </label>
            <label className="lead-form-full">A little about your project (optional)
              <textarea name="message" rows="4" maxLength="1200" placeholder="What would you like to achieve?" />
            </label>
          </div>

          <label className="lead-honeypot" aria-hidden="true">
            Leave this field empty
            <input name="companyWebsite" type="text" tabIndex="-1" autoComplete="off" />
          </label>

          <div className="lead-captcha-wrap">
            <div ref={captchaRef} />
          </div>
          <label className="lead-consent">
            <input name="contactConsent" type="checkbox" required />
            <span>I agree that JohnKay Fundz may use these details to contact me about this enquiry. *</span>
          </label>
          <button className="button button-primary" type="submit" disabled={loading || !captchaToken}>
            {loading ? "Sending enquiry…" : "Send enquiry securely →"}
          </button>
          <p className="lead-form-status" role="status" aria-live="polite">{status}</p>
          <p className="lead-form-footnote">Fields marked * are required. Please do not include passwords, payment details, or other sensitive information.</p>
        </form>
      )}
    </section>
  );
}
