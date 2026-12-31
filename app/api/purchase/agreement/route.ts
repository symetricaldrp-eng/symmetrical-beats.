import { NextResponse } from "next/server";
import Stripe from "stripe";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { provider, reference, name, email, accepted } = body;
    if (!reference || typeof name !== "string" || !name.trim() || typeof email !== "string" || !email.trim() || accepted !== true) return NextResponse.json({ error: "Enter your legal name and email address and accept the agreement." }, { status: 400 });
    if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Secure agreement recording is not configured. Please contact SYMMETRICAL support." }, { status: 503 });
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2026-08-26.dahlia" });
    const acceptedAt = new Date().toISOString();
    const legalName = name.trim().slice(0, 200);
    const buyerEmail = email.trim().slice(0, 200).toLowerCase();
    const version = "Option-A-2026-12-31";

    if (provider === "stripe") {
      const session = await stripe.checkout.sessions.retrieve(reference);
      if (session.payment_status !== "paid") return NextResponse.json({ error: "Payment must be completed before signing." }, { status: 403 });
      const items = (session.metadata?.items || "").split(",").filter(Boolean);
      if (!items.some((item: string) => item.endsWith(":exclusive"))) return NextResponse.json({ error: "No exclusive beat purchase was found for this payment." }, { status: 400 });
      await stripe.checkout.sessions.update(reference, { metadata: { ...session.metadata, exclusive_agreement_accepted: "true", agreement_buyer_name: legalName, agreement_buyer_email: buyerEmail, agreement_accepted_at: acceptedAt, agreement_version: version } });
      return NextResponse.json({ success: true, stored: "stripe_checkout_session" });
    }

    if (provider === "paypal") {
      const clientId = process.env.PAYPAL_CLIENT_ID, secret = process.env.PAYPAL_CLIENT_SECRET;
      if (!clientId || !secret) return NextResponse.json({ error: "PayPal verification is not configured." }, { status: 503 });
      const origin = process.env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
      const auth = Buffer.from(clientId + ":" + secret).toString("base64");
      const tokenResponse = await fetch(origin + "/v1/oauth2/token", { method: "POST", headers: { Authorization: "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials", cache: "no-store" });
      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok || !tokenData.access_token) throw new Error("PayPal authentication failed.");
      const orderResponse = await fetch(origin + "/v2/checkout/orders/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + tokenData.access_token }, cache: "no-store" });
      const order = await orderResponse.json();
      if (!orderResponse.ok || order.status !== "COMPLETED") return NextResponse.json({ error: "The PayPal payment must be completed before signing." }, { status: 403 });
      const items = (order.purchase_units?.[0]?.items || []) as Array<{ name?: string }>;
      if (!items.some(item => (item.name || "").toLowerCase().includes("exclusive"))) return NextResponse.json({ error: "No exclusive beat purchase was found for this PayPal order." }, { status: 400 });
      const paypalBuyerEmail = (order.payer?.email_address || buyerEmail).toLowerCase();
      await stripe.customers.create({
        name: legalName,
        email: paypalBuyerEmail,
        metadata: { record_type: "exclusive_beat_agreement_acceptance", payment_provider: "paypal", paypal_order_id: reference.slice(0, 200), agreement_buyer_name: legalName, agreement_buyer_email: buyerEmail, agreement_accepted_at: acceptedAt, agreement_version: version, exclusive_items: items.map(item => item.name || "Exclusive beat").join(" | ").slice(0, 450) }
      }, { idempotencyKey: "symmetrical-exclusive-agreement-" + reference });
      return NextResponse.json({ success: true, stored: "stripe_customer_agreement_record" });
    }
    return NextResponse.json({ error: "Invalid payment provider." }, { status: 400 });
  } catch (error) {
    console.error("Agreement acceptance error", error);
    return NextResponse.json({ error: "Unable to record the agreement acceptance. Please contact support." }, { status: 500 });
  }
}
