// Shared Meta Conversions API (CAPI) helper for Luxury Medical Group.
//
// OFF BY DEFAULT. Nothing is sent to Meta unless BOTH are set in Vercel:
//   META_CAPI_ENABLED = true        flip this on the day the new site goes live
//   META_CAPI_TOKEN   = <token>     the Conversions API access token (never commit it)
// Optional:
//   META_PIXEL_ID        defaults to 1733428704971975
//   META_TEST_EVENT_CODE from Events Manager > Test events, only while testing
//   META_API_VERSION     defaults to v26.0
//
// Health privacy: only the event name, page URL and hashed contact details go to Meta.
// Never add health details (treatments, conditions, appointment type) to the payload.

import crypto from "node:crypto";

const sha256 = (v) => crypto.createHash("sha256").update(v, "utf8").digest("hex");

export function metaEnabled() {
  return process.env.META_CAPI_ENABLED === "true" && Boolean(process.env.META_CAPI_TOKEN);
}

function norm(kind, value) {
  if (!value || typeof value !== "string") return null;
  let v = value.trim().toLowerCase();
  if (kind === "em") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return null;
  } else if (kind === "ph") {
    v = v.replace(/\D/g, "");
    if (v.length === 10) v = "1" + v; // US numbers without country code
    if (v.length < 11) return null;
  } else {
    v = v.replace(/[^\p{L}\p{M}]/gu, ""); // names: letters only
  }
  return v ? sha256(v) : null;
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  return (fwd ? String(fwd).split(",")[0] : req.socket?.remoteAddress || "").trim() || undefined;
}

// Sends one event. Never throws: tracking must never break a booking.
export async function sendMetaEvent(req, { eventName, eventId, eventSourceUrl, user = {}, fbp, fbc }) {
  if (!metaEnabled()) return { sent: false, reason: "disabled" };
  try {
    const user_data = {
      client_ip_address: clientIp(req),
      client_user_agent: req.headers["user-agent"],
    };
    const em = norm("em", user.email);
    const ph = norm("ph", user.phone);
    const fn = norm("fn", user.firstName);
    const ln = norm("ln", user.lastName);
    if (em) user_data.em = [em];
    if (ph) user_data.ph = [ph];
    if (fn) user_data.fn = [fn];
    if (ln) user_data.ln = [ln];
    if (typeof fbp === "string" && fbp.startsWith("fb.")) user_data.fbp = fbp;
    if (typeof fbc === "string" && fbc.startsWith("fb.")) user_data.fbc = fbc;

    const event = {
      event_name: eventName,
      event_time: Math.floor(Date.now() / 1000),
      action_source: "website",
      user_data,
    };
    if (typeof eventId === "string" && eventId && eventId.length <= 100) event.event_id = eventId;
    if (typeof eventSourceUrl === "string" && eventSourceUrl) event.event_source_url = eventSourceUrl.slice(0, 500);

    const payload = { data: [event] };
    if (process.env.META_TEST_EVENT_CODE) payload.test_event_code = process.env.META_TEST_EVENT_CODE;

    const pixel = process.env.META_PIXEL_ID || "1733428704971975";
    const version = process.env.META_API_VERSION || "v26.0";
    const r = await fetch(
      `https://graph.facebook.com/${version}/${pixel}/events?access_token=${encodeURIComponent(process.env.META_CAPI_TOKEN)}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
    );
    const out = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("Meta CAPI error", r.status, out?.error?.message);
      return { sent: false, reason: "meta_error" };
    }
    return { sent: true, events_received: out.events_received };
  } catch (e) {
    console.error("Meta CAPI exception", e?.message);
    return { sent: false, reason: "exception" };
  }
}
