import { NextResponse } from "next/server";
import Stripe from "stripe";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { provider, reference, name, email, accepted } = body;
    if (!reference || !name?.trim() || !email?.trim() || accepted !== true) return NextResponse.json({ error: "Enter your legal name and email address and accept the agreement." }, { status: 400 });
    if (provider === "stripe") {
      if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Agreement recording is not configured." }, { status: 503 });
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2026-08-26.dahlia" });
      const session = await stripe.checkout.sessions.retrieve(reference);
      if (session.payment_status !== "paid") return NextResponse.json({ error: "Payment must be completed before signing." }, { status: 403 });
      const items = (session.metadata?.items || "").split(",").filter(Boolean);
      if (!items.some((item: string) => item.endsWith(":exclusive"))) return NextResponse.json({ error: "No exclusive beat purchase was found for this payment." }, { status: 400 });
      await stripe.checkout.sessions.update(reference, { metadata: { ...session.metadata, exclusive_agreement_accepted: "true", agreement_buyer_name: name.trim().slice(0, 200), agreement_buyer_email: email.trim().slice(0, 200), agreement_accepted_at: new Date().toISOString(), agreement_version: "Option-A-2026-12-31" } });
      return NextResponse.json({ success: true, stored: "stripe_metadata" });
    }
    if (provider === "paypal") return NextResponse.json({ error: "PayPal payment is verified, but durable agreement-signature storage has not been configured for PayPal orders. Please contact SYMMETRICAL support to complete the signed agreement." }, { status: 503 });
    return NextResponse.json({ error: "Invalid payment provider." }, { status: 400 });
  } catch (error) {
    console.error("Agreement acceptance error", error);
    return NextResponse.json({ error: "Unable to record the agreement acceptance. Please contact support." }, { status: 500 });
  }
}
