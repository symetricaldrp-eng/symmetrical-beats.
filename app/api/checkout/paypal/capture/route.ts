import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || url.origin;
  if (!token || !clientId || !secret) return NextResponse.redirect(baseUrl + "/?checkout=paypal-error");
  try {
    const origin = process.env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const auth = Buffer.from(clientId + ":" + secret).toString("base64");
    const tokenResponse = await fetch(origin + "/v1/oauth2/token", { method: "POST", headers: { Authorization: "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error("PayPal authentication failed.");
    const captureResponse = await fetch(origin + "/v2/checkout/orders/" + encodeURIComponent(token) + "/capture", { method: "POST", headers: { Authorization: "Bearer " + tokenData.access_token, "Content-Type": "application/json" } });
    const capture = await captureResponse.json();
    if (!captureResponse.ok || capture.status !== "COMPLETED") throw new Error("PayPal payment was not completed.");
    return NextResponse.redirect(baseUrl + "/purchase-complete?provider=paypal&order_id=" + encodeURIComponent(token));
  } catch (error) {
    console.error("PayPal capture error", error);
    return NextResponse.redirect(baseUrl + "/?checkout=paypal-error");
  }
}
