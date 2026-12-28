import { NextResponse } from "next/server";
import Stripe from "stripe";

const catalog: Record<number, { title: string }> = {
  1: { title: "MIDNIGHT" }, 2: { title: "AFTER HOURS" }, 3: { title: "NO LIMITS" },
  4: { title: "DREAM STATE" }, 5: { title: "DARK MATTER" }, 6: { title: "SLOW MOTION" },
};
const licenseCatalog = {
  mp3: { name: "Basic MP3 Lease", amount: 2500, description: "Tagged MP3; non-exclusive; commercial use; 5,000–10,000 streams" },
  wav: { name: "WAV + MP3 Lease", amount: 4500, description: "Tagged WAV + MP3; non-exclusive rights" },
  exclusive: { name: "Full Exclusive", amount: 45000, description: "Exclusive rights and ownership transfer, subject to written agreement" },
} as const;

export async function POST(request: Request) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Stripe is not configured yet. Add STRIPE_SECRET_KEY in Vercel Environment Variables." }, { status: 503 });
    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) return NextResponse.json({ error: "Your bag is empty or contains too many items." }, { status: 400 });
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
    const orderItems: string[] = [];
    for (const item of body.items) {
      const beat = catalog[Number(item.beatId)];
      const license = licenseCatalog[item.license as keyof typeof licenseCatalog];
      if (!beat || !license) return NextResponse.json({ error: "An item in your bag is invalid. Please refresh and try again." }, { status: 400 });
      lineItems.push({ quantity: 1, price_data: { currency: "eur", unit_amount: license.amount, product_data: { name: beat.title + " — " + license.name, description: license.description } } });
      orderItems.push(beat.title + ":" + item.license);
    }
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: lineItems,
      billing_address_collection: "required",
      success_url: baseUrl + "/?checkout=success&session_id={CHECKOUT_SESSION_ID}",
      cancel_url: baseUrl + "/?checkout=cancelled",
      metadata: { items: orderItems.join(",").slice(0, 500) },
    });
    if (!session.url) return NextResponse.json({ error: "Stripe did not return a checkout link." }, { status: 502 });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Stripe checkout error", error);
    return NextResponse.json({ error: "Unable to create Stripe checkout. Check your Stripe configuration." }, { status: 500 });
  }
}
