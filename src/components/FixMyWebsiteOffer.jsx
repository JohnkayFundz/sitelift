const WHATSAPP_NUMBER = "2348188880165";

export default function FixMyWebsiteOffer() {
  const message = [
    "Hi JohnKay, I'm interested in the SiteLift Speed, Mobile & Technical SEO Tune-Up.",
    "Please discuss the scope and agreed key pages for my website."
  ].join(" ");

  return (
    <section className="package-section" id="fix-my-website">
      <div className="package-copy">
        <span className="section-kicker">FIX MY WEBSITE</span>
        <h2>Practical improvements, with a clear scope and price.</h2>
        <p>For one business website that needs a more usable mobile experience, better loading performance, and a technical SEO health check.</p>
        <div className="package-price">
          <strong>₦150,000</strong>
          <span>one website · fixed starting package</span>
        </div>
        <div className="package-payment">
          <strong>₦75,000 deposit to begin</strong>
          <span>50% upfront after written scope agreement. The remaining ₦75,000 is due upon completion and delivery of the before-and-after report.</span>
        </div>
        <a className="button button-primary" href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
          Discuss your website on WhatsApp ↗
        </a>
        <p className="package-payment-note">Work starts only after the deposit is received and confirmed. Online checkout is not yet enabled; verified Paystack details will be added before any payment button is published.</p>
      </div>
      <div className="package-includes">
        <h3>What's included</h3>
        <ul>
          <li>One website and mutually agreed key pages.</li>
          <li>Estimated delivery: 5–7 working days after the deposit, required access, and agreed scope are in place. Timing may vary with website condition and agreed work.</li>
          <li>Mobile responsiveness and layout fixes within the agreed scope.</li>
          <li>Image, asset, and loading-performance improvements.</li>
          <li>Technical SEO basics: titles, meta descriptions, heading structure, and indexing hygiene.</li>
          <li>Before-and-after Google PageSpeed Insights reports for the agreed device strategy.</li>
        </ul>
        <h3>Scope boundaries</h3>
        <p>Does not include a full redesign, new business features, paid plugins or hosting, ongoing maintenance, content writing, backlink campaigns, or guaranteed rankings, traffic, leads, or sales. Any additional work requires a separate quote and approval.</p>
      </div>
    </section>
  );
}
