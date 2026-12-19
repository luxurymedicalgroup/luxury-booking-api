// Browser-to-server relay for Meta Conversions API events that don't pass through
// another endpoint (the website's Lead form). The website's lmg-meta.js posts here with
// the same event_id it gave the Pixel so Meta can deduplicate.
// Schedule is sent directly by submit-booking.js, so it is not accepted here.
// Off until META_CAPI_ENABLED=true (see lib/meta-capi.js).

import { metaEnabled, sendMetaEvent } from "../lib/meta-capi.js";

const ALLOWED_ORIGIN = /^https:\/\/(www\.)?luxurymedicalgroup\.com$/;
const ALLOWED_EVENTS = new Set(["Lead"]);

export default async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (ALLOWED_ORIGIN.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!ALLOWED_ORIGIN.test(origin)) return res.status(403).json({ error: "Origin not allowed" });
  if (!metaEnabled()) return res.status(202).json({ ok: true, sent: false, reason: "disabled" });

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  } catch {
    return res.status(400).json({ error: "Invalid JSON" });
  }
  const { event_name, event_id, event_source_url, user = {}, fbp, fbc } = body;
  if (!ALLOWED_EVENTS.has(event_name) || typeof event_id !== "string" || event_id.length > 100) {
    return res.status(400).json({ error: "Invalid event" });
  }
  const result = await sendMetaEvent(req, {
    eventName: event_name,
    eventId: event_id,
    eventSourceUrl: event_source_url,
    user: { email: user.email, phone: user.phone, firstName: user.first_name, lastName: user.last_name },
    fbp,
    fbc,
  });
  return res.status(result.sent ? 200 : 202).json({ ok: true, ...result });
}
