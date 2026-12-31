import { NextResponse } from "next/server";
import Stripe from "stripe";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const url = new URL(request.url);
  const provider = url.searchParams.get("provider");
  const reference = url.searchParams.get("reference");
  if (!reference || (provider !== "stripe" && provider !== "paypal")) return NextResponse.json({ error: "Missing or invalid payment reference." }, { status: 400 });
  try {
    if (provider === "stripe") {
      if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Stripe verification is not configured." }, { status: 503 });
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2026-08-26.dahlia" });
      const session = await stripe.checkout.sessions.retrieve(reference, { expand: ["line_items"] });
      const items = (session.metadata?.items || "").split(",").filter(Boolean).map(value => {
        const [title, license] = value.split(":");
        return { title, license, exclusive: license === "exclusive" };
      });
      return NextResponse.json({ provider, reference, paid: session.payment_status === "paid", buyerName: session.customer_details?.name || "", buyerEmail: session.customer_details?.email || "", items });
    }
    const clientId = process.env.PAYPAL_CLIENT_ID, secret = process.env.PAYPAL_CLIENT_SECRET;
    if (!clientId || !secret) return NextResponse.json({ error: "PayPal verification is not configured." }, { status: 503 });
    const origin = process.env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const auth = Buffer.from(clientId + ":" + secret).toString("base64");
    const tokenResponse = await fetch(origin + "/v1/oauth2/token", { method: "POST", headers: { Authorization: "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials", cache: "no-store" });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error("PayPal authentication failed.");
    const orderResponse = await fetch(origin + "/v2/checkout/orders/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + tokenData.access_token }, cache: "no-store" });
    const order = await orderResponse.json();
    if (!orderResponse.ok) throw new Error("PayPal order could not be verified.");
    const unit = order.purchase_units?.[0];
    const items = (unit?.items || []).map((item: { name?: string }) => {
      const name = item.name || "";
      const exclusive = name.toLowerCase().includes("exclusive");
      return { title: name.split(" — ")[0] || "Purchased beat", license: exclusive ? "exclusive" : "lease", exclusive };
    });
    const payer = order.payer || {};
    return NextResponse.json({ provider, reference, paid: order.status === "COMPLETED", buyerName: [payer.name?.given_name,payer.name?.surname].filter(Boolean).join(" "), buyerEmail: payer.email_address || "", items });
  } catch (error) {
    console.error("Purchase verification error", error);
    return NextResponse.json({ error: "Unable to verify this payment. Please contact SYMMETRICAL support with your payment reference." }, { status: 500 });
  }
}
