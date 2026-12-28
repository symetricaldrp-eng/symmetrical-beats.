# SYMMETRICAL Beat Store

Next.js 15 beat-store starter with selectable beat licenses and Stripe / PayPal checkout routes.

## License catalogue

- Basic MP3 Lease: €25 — tagged MP3, non-exclusive, commercial use, 5,000–10,000 stream range as currently displayed.
- WAV + MP3 Lease: €45 — tagged WAV and MP3, non-exclusive rights.
- Full Exclusive: €450 — exclusive rights / ownership transfer, subject to a written agreement.

The six beat entries in `app/page.tsx` are sample catalogue entries. Replace them with your actual beats, previews and delivery files before launch.

## Environment variables

Set these in Vercel Project Settings → Environment Variables. Never put secret values in client-side code or commit them to Git.

```env
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_SITE_URL=https://your-domain.example
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
PAYPAL_ENV=sandbox
```

Use Stripe test keys and PayPal sandbox credentials while testing. Switch to live credentials only after successful end-to-end testing. `PAYPAL_ENV=live` selects PayPal live API; any other value uses sandbox.

## Apple Pay

Apple Pay is provided through Stripe Checkout on supported Apple devices and verified domains. Enable Apple Pay / wallets in Stripe and register each production domain. Availability depends on Stripe, browser/device support, domain verification and the customer's wallet setup.

## Production work still required

- Add a Stripe webhook and verify signatures before treating Stripe payments as paid.
- Persist orders and payment status in a database.
- Build secure post-payment delivery of purchased audio files, including the correct tagged MP3/WAV variants.
- Finalize license terms, especially whether the MP3 stream limit is 5,000 or 10,000, and implement an explicit exclusive-agreement acceptance step.
- Replace demo catalogue entries with real beat metadata, previews and files.
- Test Stripe and PayPal in sandbox/test mode before enabling live transactions.

The checkout routes calculate prices on the server from the fixed catalogue rather than trusting prices sent by the browser. The current checkout starter does not yet include a webhook, persistent order records or secure file delivery.
