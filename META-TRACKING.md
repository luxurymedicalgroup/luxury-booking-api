# Meta Pixel + Conversions API: go-live checklist

Pixel ID: 1733428704971975. Everything below is OFF until the new site is live on luxurymedicalgroup.com.

## 1. Website (LuxuryMedicalGroup repo, branch V3)
- `assets/js/lmg-meta.js` loads GA4 and the Meta Pixel on every page, including the Meta landing
  page (/meta-wellness) and /booking.html. It only sends on luxurymedicalgroup.com; elsewhere it
  logs to `window.__lmgMetaLog`.
- All pages: PageView. Home, service pages and /meta-wellness: ViewContent. Book/calculator clicks: AddToCart.
- booking.html: PageView, InitiateCheckout (time picked), Lead (patient form submitted),
  Schedule (booking confirmed). Lead and Schedule also go server side with the same event_id.
- Lead server copy: browser posts to `https://luxury-booking-api.vercel.app/api/meta-capi`.
- Schedule server copy: sent by `api/submit-booking.js` after Boulevard confirms.

## 2. Booking API (Vercel project luxury-booking-api)
Repo: luxurymedicalgroup/luxury-booking-api (copies in server/meta-capi/booking-api of the site repo).
- `lib/meta-capi.js`: shared helper. Hashes email, phone and names with SHA-256, adds IP and user agent.
- `api/meta-capi.js`: relay for the website Lead event (only accepts requests from luxurymedicalgroup.com).
- `api/submit-booking.js`: after Boulevard checkout succeeds, sends Schedule to Meta server side.
  It never blocks or fails a booking if Meta is down.

Vercel > Settings > Environment Variables:
- `META_CAPI_TOKEN`: the token from Meta. Never put it in code or git.
- `META_CAPI_ENABLED`: set to `true` on launch day. Until then nothing is sent.
- Optional: `META_TEST_EVENT_CODE` while testing in Events Manager > Test events (remove after).

## 3. booking.html
Already wired (lmg-meta.js in <head>, Lead on submit, Schedule on success).

## 4. Check before launch
In Events Manager > Test events, confirm PageView, ViewContent, AddToCart, Lead, InitiateCheckout and
Schedule arrive, and that Lead and Schedule show as deduplicated.

## Privacy
No health details (treatments, conditions, quiz answers, appointment type) are sent in any event.
Keep it that way.

## Still open
- Purchase: depends on where patients pay.
- The old Pixel 2125100464766664 on the live jesse, karmel, sophia and thank-you pages.
