import { NextResponse } from "next/server";

const catalog: Record<number, string> = { 1: "MIDNIGHT", 2: "AFTER HOURS", 3: "NO LIMITS", 4: "DREAM STATE", 5: "DARK MATTER", 6: "SLOW MOTION" };
const licenses = {
  mp3: { name: "Basic MP3 Lease", price: "25.00" },
  wav: { name: "WAV + MP3 Lease", price: "45.00" },
  exclusive: { name: "Full Exclusive", price: "450.00" },
} as const;

export async function POST(request: Request) {
  try {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const secret = process.env.PAYPAL_CLIENT_SECRET;
    if (!clientId || !secret) return NextResponse.json({ error: "PayPal is not configured yet. Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in Vercel Environment Variables." }, { status: 503 });
    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) return NextResponse.json({ error: "Your bag is empty or contains too many items." }, { status: 400 });
    const origin = process.env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const auth = Buffer.from(clientId + ":" + secret).toString("base64");
    const tokenResponse = await fetch(origin + "/v1/oauth2/token", { method: "POST", headers: { Authorization: "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error("PayPal authentication failed.");
    const items = body.items.map((item: { beatId: number; license: string }) => {
      const beat = catalog[Number(item.beatId)];
      const license = licenses[item.license as keyof typeof licenses];
      if (!beat || !license) throw new Error("An item in your bag is invalid.");
      return { name: beat + " — " + license.name, quantity: "1", unit_amount: { currency_code: "EUR", value: license.price }, category: "DIGITAL_GOODS" };
    });
    const total = items.reduce((sum: number, item: { unit_amount: { value: string } }) => sum + Number(item.unit_amount.value), 0).toFixed(2);
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const orderResponse = await fetch(origin + "/v2/checkout/orders", {
      method: "POST",
      headers: { Authorization: "Bearer " + tokenData.access_token, "Content-Type": "application/json" },
      body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ amount: { currency_code: "EUR", value: total, breakdown: { item_total: { currency_code: "EUR", value: total } } }, items, description: "SYMMETRICAL beat license purchase" }], application_context: { brand_name: "Symmetrical Shop", user_action: "PAY_NOW", return_url: baseUrl + "/api/checkout/paypal/capture", cancel_url: baseUrl + "/?checkout=cancelled" } }),
    });
    const order = await orderResponse.json();
    if (!orderResponse.ok) throw new Error(order.message || "PayPal order creation failed.");
    const approval = order.links?.find((link: { rel: string; href: string }) => link.rel === "approve");
    if (!approval?.href) throw new Error("PayPal did not return an approval link.");
    return NextResponse.json({ url: approval.href });
  } catch (error) {
    console.error("PayPal checkout error", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to create PayPal checkout." }, { status: 500 });
  }
}
