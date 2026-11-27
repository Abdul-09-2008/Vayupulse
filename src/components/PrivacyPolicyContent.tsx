import React from 'react';

export const PrivacyPolicyContent: React.FC = () => {
  return (
    <div className="space-y-5 text-xs leading-relaxed text-[#374151]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E5E9] pb-3 text-[11px] text-[#64748B]">
        <span>Applies to: VayuPulse Urban Air Quality Monitor</span>
        <span className="font-mono">Effective Date: November 27, 2026</span>
      </div>

      <section aria-labelledby="pp-scope">
        <h3 id="pp-scope" className="text-sm font-semibold text-[#11161C]">
          1. Overview &amp; Scope
        </h3>
        <p className="mt-1.5 text-[#4B5563]">
          VayuPulse provides real-time urban air quality telemetry, personal inhaled dose simulations, pollution source fingerprinting, and community air quality advisory drafting. You can use the entire application without creating an account, signing in, or providing personal contact information.
        </p>
      </section>

      <section aria-labelledby="pp-data">
        <h3 id="pp-data" className="text-sm font-semibold text-[#11161C]">
          2. Information Processed &amp; Ephemeral Handling
        </h3>
        <ul className="mt-1.5 space-y-2 text-[#4B5563]">
          <li>
            <strong className="font-semibold text-[#11161C]">Location Information (Optional):</strong>{' '}
            On initial load, VayuPulse may perform a transient IP-to-city lookup solely in memory to display nearby air quality right away. Clicking{' '}
            <strong className="font-medium text-[#11161C]">Use My Location</strong> uses your browser&apos;s built-in geolocation prompt and accesses latitude/longitude coordinates only if you grant permission. Coordinates and IP addresses are never written to a database, user profile, or analytics log.
          </li>
          <li>
            <strong className="font-semibold text-[#11161C]">Simulator &amp; Preference Controls:</strong>{' '}
            Your selected activity mode, respiratory sensitivity, mask type, commute mode, departure hour, and trip duration remain strictly in temporary browser memory during your active session.
          </li>
          <li>
            <strong className="font-semibold text-[#11161C]">AI Assistant &amp; Civic Report Inputs:</strong>{' '}
            When you explicitly submit a question in{' '}
            <strong className="font-medium text-[#11161C]">Ask Air Assistant</strong> or click{' '}
            <strong className="font-medium text-[#11161C]">Generate Civic Report / School Advisory</strong>, only your prompt or template choice and the selected city&apos;s public telemetry snapshot are sent to our server to generate the text response. Conversation history is kept only in your browser tab and is cleared when you close or reload the page.
          </li>
        </ul>
      </section>

      <section aria-labelledby="pp-processors">
        <h3 id="pp-processors" className="text-sm font-semibold text-[#11161C]">
          3. Third-Party Services &amp; Data Sources
        </h3>
        <p className="mt-1.5 text-[#4B5563]">
          To deliver live environmental data and optional on-demand features, VayuPulse communicates over HTTPS with the following external services strictly when needed:
        </p>
        <ul className="mt-1.5 space-y-1.5 text-[#4B5563]">
          <li>
            <strong className="font-semibold text-[#11161C]">Open-Meteo APIs:</strong> Receives city search terms or geographic coordinates to fetch hourly AQI, pollutant, wind, and humidity forecasts.
          </li>
          <li>
            <strong className="font-semibold text-[#11161C]">Geocoding &amp; IP Lookup Providers (OpenStreetMap Nominatim, BigDataCloud, ipwho.is, GeoJS):</strong> Used only to match coordinates to a city/ward name or detect an approximate starting city.
          </li>
          <li>
            <strong className="font-semibold text-[#11161C]">Google Gemini API (Server-Side):</strong> Processes user-initiated Air Assistant messages and Civic Report drafts using the selected station&apos;s environmental metrics.
          </li>
        </ul>
      </section>

      <section aria-labelledby="pp-cookies">
        <h3 id="pp-cookies" className="text-sm font-semibold text-[#11161C]">
          4. Cookies, Tracking &amp; Advertising
        </h3>
        <p className="mt-1.5 text-[#4B5563]">
          VayuPulse does not use advertising networks, third-party behavioral tracking cookies, cross-site fingerprinting, or user profiling. We never sell, rent, or monetize location or usage data.
        </p>
      </section>

      <section aria-labelledby="pp-retention">
        <h3 id="pp-retention" className="text-sm font-semibold text-[#11161C]">
          5. Data Retention &amp; Security
        </h3>
        <p className="mt-1.5 text-[#4B5563]">
          VayuPulse operates without persistent user databases. Location lookups, AQI telemetry, dose simulations, and generated drafts exist transiently in memory and are discarded when your session ends. All API requests are transmitted over encrypted HTTPS connections.
        </p>
      </section>

      <section aria-labelledby="pp-disclaimer">
        <h3 id="pp-disclaimer" className="text-sm font-semibold text-[#11161C]">
          6. Informational &amp; Health Disclaimer
        </h3>
        <p className="mt-1.5 text-[#4B5563]">
          Air quality forecasts, PM₂.₅ inhaled dose estimates, cigarette-equivalent comparisons, and commute recommendations are informational environmental estimates derived from regional atmospheric models and do not constitute medical advice, diagnosis, or treatment. Always follow official public health guidance and consult a healthcare professional for respiratory conditions.
        </p>
      </section>

      <section aria-labelledby="pp-children">
        <h3 id="pp-children" className="text-sm font-semibold text-[#11161C]">
          7. Children&apos;s Privacy
        </h3>
        <p className="mt-1.5 text-[#4B5563]">
          Because VayuPulse requires no registration and stores no personal profiles, we do not knowingly collect or retain personal information from children under 13 (or the applicable age of consent in your jurisdiction).
        </p>
      </section>

      <section aria-labelledby="pp-rights">
        <h3 id="pp-rights" className="text-sm font-semibold text-[#11161C]">
          8. Your Controls, Policy Updates &amp; Contact
        </h3>
        <p className="mt-1.5 text-[#4B5563]">
          You can deny or revoke browser location permissions at any time in your browser settings and look up any city or coordinates manually. If we update this Privacy Policy, the revised effective date will appear at the top of this page. For privacy questions or publishing inquiries, contact{' '}
          <a
            href="mailto:abdulmuktadirchoudhury.345@gmail.com"
            className="font-medium text-[#1D4ED8] hover:underline underline-offset-2"
          >
            abdulmuktadirchoudhury.345@gmail.com
          </a>
          .
        </p>
      </section>
    </div>
  );
};
