# Stripe Integration TODO

This file is the single source of truth for the remaining Stripe setup.

## Values to Replace

The existing Checkout Session already has real, server-generated cart line items and a one-time payment mode. Its existing success page was reused as the embedded form return destination, retaining the `{CHECKOUT_SESSION_ID}` token. No sample Price IDs or placeholder return URLs were added.

**Environment values required before testing:**

| Field | Current Value | What to Set |
|-------|---------------|-------------|
| `STRIPE_SECRET_KEY` | Environment variable | Add your Stripe test secret key (`sk_test_...`) to Vercel Preview and Development; use a live secret key only in Production. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Missing | Add the matching Stripe publishable key (`pk_test_...`) for Preview/Development and the live publishable key for Production. This key is intentionally public and is used by Stripe.js in the browser. |
| `NEXT_PUBLIC_SITE_URL` | Optional fallback to request origin | Set this to the canonical HTTPS URL of Symmetrical Shop for production return URLs. |

Never commit secret keys to GitHub or paste them into source files.

## Configured Parameters

**File containing Checkout Session parameters:**
- [app/api/checkout/stripe/route.ts](app/api/checkout/stripe/route.ts)

| Parameter | Value |
|-----------|-------|
| `ui_mode` | `form` |
| `mode` | `payment` (existing one-time cart checkout preserved) |
| `billing_address_collection` | `auto` |
| `phone_number_collection.enabled` | `false` |
| `automatic_tax.enabled` | `false` |
| `submit_type` | `auto` |
| `integration_identifier` | `custom_embedded_web_0001` |
| `return_url` | Existing success destination, reused as `/?checkout=success&session_id={CHECKOUT_SESSION_ID}` |
| `line_items` | Existing dynamic cart items and server-side EUR prices preserved |
| `payment_method_types` | Removed so Stripe Dashboard dynamic payment methods can select eligible methods and wallets, including Apple Pay |
| `metadata.items` | Existing cart item metadata preserved |

`payment_method_collection` is omitted because this store uses one-time `payment` mode; Stripe only accepts that parameter for subscription mode.

## Setup and Next Steps

1. In Vercel Project Settings → Environment Variables, add `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` for the appropriate environments. Use test keys in Preview/Development and live keys only in Production.
2. Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS store URL.
3. Redeploy after adding or changing environment variables.
4. In Stripe, verify that Checkout Form is enabled for your account and test the embedded form in test mode.
5. Test successful payments, declines, refreshes, and the return URL using Stripe test cards. For example, use Stripe's standard successful test card `4242 4242 4242 4242`, a future expiry date, any CVC and a valid test postal code. Never use real card details in test mode.
6. In Stripe Dashboard → Settings → Payment methods, enable Cards and Apple Pay where available. In Payment method domains, register every production domain that displays the embedded form (for the current Vercel production alias: `symmetrical-beats-symmetrical1.vercel.app`). Apple Pay availability also depends on the buyer's supported Apple device/browser and an active Apple Pay wallet.
7. Add a Stripe webhook with signature verification before treating a payment as paid. Handle `checkout.session.completed` and any asynchronous success events you enable.
8. Persist paid orders and payment status, then securely deliver the purchased tagged MP3/WAV files. Do not rely on the browser return page alone for fulfillment.
9. Add the separate exclusive-license agreement acceptance and store its accepted version with the order before delivering exclusive rights.

## How the Integration Works

1. The customer selects beats and licenses in the store.
2. The existing server route validates beat IDs and license types, calculates prices in EUR on the server and creates a Checkout Session.
3. The server returns the Session `client_secret`; the browser initializes Stripe's Checkout Form SDK and mounts the embedded payment form.
4. Stripe confirms the payment and returns the customer to the existing store success URL with the Checkout Session ID.
5. A verified webhook and server-side order fulfillment still need to be implemented before production delivery.

## Project Files

- `app/api/checkout/stripe/route.ts` — creates the embedded Checkout Session.
- `app/page.tsx` — initializes and mounts the Stripe Checkout Form in the bag drawer.
- `app/layout.tsx` — loads Stripe.js directly from Stripe using Next.js Script.
- `app/globals.css` — styles the embedded form container.
- `package.json` — upgrades the Stripe Node SDK to a release supporting API version `2026-03-25.dahlia`.

## Resources

- [Stripe API keys](https://dashboard.stripe.com/apikeys)
- [Stripe Checkout Form documentation](https://docs.stripe.com/payments/checkout/embedded)
- [Stripe testing](https://docs.stripe.com/testing)
- [Stripe support](https://support.stripe.com)
- [Stripe MCP documentation](https://docs.stripe.com/mcp)
