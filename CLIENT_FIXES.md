# Client review fixes — December 2, 2026

## Booking and accounts

Unauthenticated session endpoints now return explicit readiness flags without requiring a configured database. Real database failures also expose an unavailable readiness state, without authenticating anyone. Registration, OTP verification and saved orders still require real database/SMS configuration; no authentication bypass was added.

When SMS or account services are unavailable, the pickup page accepts a name, Indian mobile number, electronics category, quantity, address or GPS pin, and preferred collection details. It prepares a WhatsApp message to the published business number. The customer must open WhatsApp and tap Send; the page does not claim a submission, saved order or confirmed collection. Login/profile pages offer the same booking alternative.

The homepage validates a 10-digit Indian number before navigating. Contact callbacks open the modal with a preferred time and prepare a real WhatsApp request instead of simulated success. Failed geolocation no longer fabricates an address.

## Catalog and content

The public catalog, calculator, booking categories and admin editor accept electronics and electrical appliances only (18 existing reference-priced products). Old saved catalogs are filtered on read; historical customer orders are preserved. Competitor rates were not copied. UPS and AC cards use clear local vector illustrations; product names wrap rather than truncate. Unsupported press endorsements, numerical milestones, certification tiles and promotional/testimonial claims were removed from the homepage.

Eight separate electronics guides replace the duplicate article destinations. Each has original practical content, a unique URL, page metadata and BlogPosting structured data. Unknown social profile links and unused newsletter subscription simulations were removed. Sharing uses native sharing or a clipboard fallback.

## Layout, accessibility and SEO

Estimator counts distinct products, limits its expanded height and reserves bottom space; floating actions hide while expanded. Calculator selects suppress the native duplicate chevron. Prices use real font weights without shadow/faux-bold artifacts. Desktop/mobile navigation order and active states match. Overflow and blog filter scrolling are constrained. Empty image placeholders and headings were removed. The original header logo is reused in the professional shared footer and as the favicon. Edit `templates/footer.html` and run `python scripts/sync-footer.py` to keep all 18 public footers synchronized.

Public pages include unique descriptions/canonicals, robots directives, icons, Open Graph/Twitter metadata and structured data (Organization/LocalBusiness, WebSite, breadcrumbs, Service/OfferCatalog, ContactPage and BlogPosting where relevant). No unsupported certification claim is embedded in schema. The root includes sitemap.xml and robots.txt.

Tailwind Play CDN and inline runtime configuration were removed. Run `npm ci` then `npm run build:css` to generate the single 85 KB minified production stylesheet. Run `node scripts/render-brand-assets.cjs` if changing the code-native share-card/icon layouts.

## Validation

- 108 responsive page/viewport checks across all 18 public pages: 320, 375, 390, 768, 1024 and 1440 pixels, including overflow, broken images, empty headings and page metadata.
- Normal-motion checks at 375/1440px verify floating hero illustrations, the visible phone-field outline, animated step rings and equal-height step cards; reduced-motion preferences remain supported.
- Browser flows: invalid/valid hero phone, menu focus/escape, WhatsApp booking payload (without sending), API-outage fallback, distinct estimator count and 60vh cap, callback modal, eight article destinations/filtering, JSON-LD parsing and session readiness.
- Existing synthetic OTP/pickup and account integration suites pass, including authorization isolation, CSRF, rate limits, duplicate requests and private receipt escaping.
- 32 admin integration assertions pass, including persistence, visibility, concurrent edits, CSRF/origin checks, image validation, login/password lifecycle and rate limits.
- PHP syntax checks pass. Browser report/screenshots are in `.local-tests/client-review/` and are excluded from deployment.

## GoDaddy deployment

Run `python scripts/package-site.py` to build `godaddy-client-fixes.zip`. Back up current website files and private content before deployment. Extract the archive into public_html, preserving private `hal-site-data`, database configuration and existing images/uploads. Never upload tests, node_modules, credentials, database exports or the repository metadata. Move the ZIP out of public_html after extraction. Keep directories at 0755 and files at 0644.

No production database, SMS provider credentials, customer messages or customer order data were changed by these fixes. Real OTP sign-in remains dependent on valid provider/database configuration. WhatsApp booking is the working independent path.
