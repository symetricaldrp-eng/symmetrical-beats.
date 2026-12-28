"use client";

import { useEffect, useMemo, useRef, useState } from "react";

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => {
      initCheckoutFormSdk: (options: { clientSecret: string; appearance: Record<string, unknown> }) => {
        createForm: (options: { layout: "expanded" }) => {
          mount: (selector: string) => void;
          on: (event: "confirm", callback: (event: unknown) => void) => void;
          unmount?: () => void;
        };
        loadActions: () => Promise<{ type: string; actions?: { confirm: (options: { formConfirmEvent: unknown }) => Promise<unknown> } }>;
      };
    };
  }
}

type LicenseId = "mp3" | "wav" | "exclusive";
type License = { id: LicenseId; name: string; price: number; details: string };
type Beat = { id: number; title: string; genre: string; bpm: number; key: string; color: string };
type CartItem = { beat: Beat; license: LicenseId };

const licenses: License[] = [
  { id: "mp3", name: "BASIC MP3 LEASE", price: 25, details: "Tagged MP3 · Non-exclusive · Commercial use · 5,000–10,000 streams" },
  { id: "wav", name: "WAV + MP3 LEASE", price: 45, details: "Tagged WAV + MP3 · Non-exclusive rights" },
  { id: "exclusive", name: "FULL EXCLUSIVE", price: 450, details: "Exclusive rights · Ownership transfer subject to written agreement" },
];

const beats: Beat[] = [
  { id: 1, title: "MIDNIGHT", genre: "Trap", bpm: 140, key: "F Minor", color: "violet" },
  { id: 2, title: "AFTER HOURS", genre: "R&B", bpm: 95, key: "C Minor", color: "pink" },
  { id: 3, title: "NO LIMITS", genre: "Hip Hop", bpm: 145, key: "G Minor", color: "blue" },
  { id: 4, title: "DREAM STATE", genre: "Afrobeat", bpm: 120, key: "A Minor", color: "purple" },
  { id: 5, title: "DARK MATTER", genre: "Dancehall", bpm: 138, key: "D Minor", color: "violet" },
  { id: 6, title: "SLOW MOTION", genre: "R&B", bpm: 88, key: "E Minor", color: "pink" },
];

const money = (amount: number) => "€" + amount.toFixed(2);

export default function Home() {
  const [genre, setGenre] = useState("All");
  const [selectedLicense, setSelectedLicense] = useState<Record<number, LicenseId>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [menu, setMenu] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [busy, setBusy] = useState<"stripe" | "paypal" | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null);
  const stripeFormRef = useRef<{ unmount?: () => void } | null>(null);


  useEffect(() => {
    if (!stripeClientSecret) return;
    let cancelled = false;
    let mountedForm: { unmount?: () => void } | null = null;

    const mountStripeForm = async () => {
      const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
      if (!publishableKey || !window.Stripe) {
        setCheckoutError("Stripe Checkout Form could not load. Check NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY and reload the page.");
        return;
      }

      const stripe = window.Stripe(publishableKey);
      const checkout = stripe.initCheckoutFormSdk({
        clientSecret: stripeClientSecret,
        appearance: {
          theme: "stripe",
          labels: "auto",
          inputs: "spaced",
          variables: {
            borderRadius: "4px",
            colorBackground: "#ffffff",
            colorDanger: "#df1b41",
            colorPrimary: "#783bc0",
            colorSuccess: "#00c853",
            colorText: "#30313d",
            fontFamily: "default",
            fontSizeBase: "16px",
            spacingUnit: "4px",
          },
        },
      });
      const form = checkout.createForm({ layout: "expanded" });
      mountedForm = form;
      stripeFormRef.current = form;
      form.mount("#stripe-checkout-form");

      const loadActionsResult = await checkout.loadActions();
      if (cancelled) return;
      if (loadActionsResult.type === "success" && loadActionsResult.actions) {
        form.on("confirm", async (event) => {
          try {
            await loadActionsResult.actions!.confirm({ formConfirmEvent: event });
          } catch (error) {
            setCheckoutError(error instanceof Error ? error.message : "Payment confirmation failed. Please try again.");
          }
        });
      } else {
        setCheckoutError("Stripe could not prepare the payment form. Please try again.");
      }
    };

    mountStripeForm().catch((error) => {
      setCheckoutError(error instanceof Error ? error.message : "Stripe Checkout Form could not be loaded.");
    });

    return () => {
      cancelled = true;
      mountedForm?.unmount?.();
      stripeFormRef.current = null;
    };
  }, [stripeClientSecret]);

  const filtered = genre === "All" ? beats : beats.filter((beat) => beat.genre === genre);
  const total = useMemo(
    () => cart.reduce((sum, item) => sum + licenses.find((license) => license.id === item.license)!.price, 0),
    [cart]
  );

  const addToCart = (beat: Beat) => {
    const license = selectedLicense[beat.id] ?? "mp3";
    setCart((items) => [...items.filter((item) => item.beat.id !== beat.id), { beat, license }]);
    setCartOpen(true);
    setCheckoutError("");
  };

  const removeFromCart = (beatId: number) => setCart((items) => items.filter((item) => item.beat.id !== beatId));

  async function checkout(provider: "stripe" | "paypal") {
    if (!cart.length || busy) return;
    setBusy(provider);
    setCheckoutError("");
    try {
      const response = await fetch("/api/checkout/" + provider, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart.map((item) => ({ beatId: item.beat.id, license: item.license })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout could not be started. Please try again.");
      if (provider === "stripe") {
        if (!data.client_secret) throw new Error("Stripe did not return a Checkout Form client secret.");
        setStripeClientSecret(data.client_secret);
        setBusy(null);
        return;
      }
      if (!data.url) throw new Error("PayPal did not return a checkout link.");
      window.location.assign(data.url);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Checkout could not be started.");
      setBusy(null);
    }
  }

  return (
    <main>
      <nav className="navbar">
        <a href="#top" className="logo">SYMMETRICAL SHOP<span>.</span></a>
        <div className={"navlinks " + (menu ? "show" : "")}>
          <a href="#beats" onClick={() => setMenu(false)}>BEATS</a>
          <a href="#licenses" onClick={() => setMenu(false)}>LICENSING</a>
          <a href="#collab" onClick={() => setMenu(false)}>COLLABORATE</a>
          <a href="#contact" onClick={() => setMenu(false)}>CONTACT</a>
        </div>
        <button className="cart-button" onClick={() => setCartOpen(true)}>BAG ({cart.length}) · {money(total)}</button>
        <button className="menu-button" onClick={() => setMenu(!menu)} aria-label="Toggle navigation">☰</button>
      </nav>

      <section className="hero" id="top">
        <div className="hero-content">
          <div className="eyebrow">INDEPENDENT SOUND. UNLIMITED VISION.</div>
          <h1>CREATE<br />WITHOUT <span>LIMITS.</span></h1>
          <p>Premium instrumentals for artists who refuse to sound like everybody else.</p>
          <a href="#beats" className="primary-button">EXPLORE THE BEATS ↗</a>
          <div className="hero-stats">
            <div><strong>PREMIUM</strong><small>Sound quality</small></div>
            <div><strong>FLEXIBLE</strong><small>Licensing options</small></div>
            <div><strong>INDEPENDENT</strong><small>Artist focused</small></div>
          </div>
        </div>
        <div className="hero-art"><div className="orb"></div><div className="hero-art-text">S / M<br /><span>THE SOUND OF SYMMETRY</span></div></div>
      </section>

      <section className="ticker"><span>MAKE MUSIC</span> ✦ <span>BREAK RULES</span> ✦ <span>CREATE YOUR LEGACY</span> ✦</section>

      <section className="beats-section" id="beats">
        <div className="section-heading">
          <div><div className="eyebrow">THE COLLECTION</div><h2>FIND YOUR <span>SOUND.</span></h2></div>
          <p>Curated instrumentals.<br />Made for your next record.</p>
        </div>
        <div className="filters">
          {["All", "Hip Hop", "Dancehall", "Trap", "R&B", "Afrobeat"].map((item) => (
            <button key={item} className={genre === item ? "filter active" : "filter"} onClick={() => setGenre(item)}>{item}</button>
          ))}
        </div>
        <div className="beat-grid">
          {filtered.map((beat) => {
            const choice = selectedLicense[beat.id] ?? "mp3";
            const license = licenses.find((item) => item.id === choice)!;
            return (
              <article className="beat-card" key={beat.id}>
                <div className={"cover " + beat.color}>
                  <span className="cover-mark">S.</span><span className="cover-name">{beat.title}</span><span className="cover-sub">SYMMETRICAL SHOP AUDIO</span>
                </div>
                <div className="beat-info">
                  <div><h3>{beat.title}</h3><p>{beat.genre} · {beat.bpm} BPM · {beat.key}</p></div>
                  <strong>{money(license.price)}</strong>
                </div>
                <label className="license-select-label" htmlFor={"license-" + beat.id}>CHOOSE YOUR LICENSE</label>
                <select
                  id={"license-" + beat.id}
                  className="license-select"
                  value={choice}
                  onChange={(event) => setSelectedLicense((current) => ({ ...current, [beat.id]: event.target.value as LicenseId }))}
                >
                  {licenses.map((item) => <option value={item.id} key={item.id}>{item.name} — {money(item.price)}</option>)}
                </select>
                <p className="license-detail">{license.details}</p>
                <button className="add-button" onClick={() => addToCart(beat)}>
                  {cart.some((item) => item.beat.id === beat.id) ? "UPDATE IN BAG ↻" : "ADD TO BAG +"}
                </button>
              </article>
            );
          })}
        </div>
        <p className="demo-note">Demo catalogue only. Replace sample beat names and metadata with your own releases and upload your preview and delivery files before launch.</p>
      </section>

      <section className="license-section" id="licenses">
        <div className="eyebrow">OWN YOUR SOUND</div>
        <h2>THE RIGHT LICENSE.<br /><span>THE RIGHT FREEDOM.</span></h2>
        <div className="license-grid">
          <article><span>01 / MP3 LEASE</span><h3>€25</h3><p>Tagged MP3 · Non-exclusive rights · Commercial use · Stream allowance set at 5,000–10,000.</p></article>
          <article><span>02 / WAV + MP3 LEASE</span><h3>€45</h3><p>Tagged WAV and MP3 files · Non-exclusive rights.</p></article>
          <article><span>03 / FULL EXCLUSIVE</span><h3>€450</h3><p>Exclusive rights and ownership transfer, documented in a separate written agreement. Earlier valid non-exclusive licenses remain active under their original terms; no new licenses are sold after the transfer.</p></article>
        </div>
      </section>

      <section className="collab-section" id="collab">
        <div className="eyebrow">MORE THAN MUSIC</div>
        <h2>LET'S CREATE<br /><span>SOMETHING DIFFERENT.</span></h2>
        <p>Artists, vocalists and producers. Let's build something together.</p>
        <a href="mailto:hello@symmetricalbeats.com?subject=Collaboration%20Inquiry" className="primary-button">START A COLLABORATION ↗</a>
      </section>

      <footer id="contact">
        <a href="#top" className="logo">SYMMETRICAL SHOP<span>.</span></a>
        <p>INDEPENDENT SOUND. UNLIMITED VISION.</p>
        <div className="socials">
          <a href="https://www.instagram.com/symmetrical_drp" target="_blank" rel="noopener noreferrer" aria-label="SYMMETRICAL on Instagram">INSTAGRAM</a>
          <a href="https://youtube.com/@symmetricaldrp" target="_blank" rel="noopener noreferrer" aria-label="SYMMETRICAL on YouTube">YOUTUBE</a>
          <a href="https://www.tiktok.com/@symmetrical_drp" target="_blank" rel="noopener noreferrer" aria-label="SYMMETRICAL on TikTok">TIKTOK</a>
        </div>
        <small>© {new Date().getFullYear()} SYMMETRICAL SHOP. ALL RIGHTS RESERVED.</small>
      </footer>

      {cartOpen && (
        <div className="cart-backdrop" onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="cart-heading">
              <div><div className="eyebrow">YOUR SELECTION</div><h2>YOUR BAG <span>({cart.length})</span></h2></div>
              <button className="close-cart" onClick={() => setCartOpen(false)} aria-label="Close bag">×</button>
            </div>
            {stripeClientSecret ? (
              <section className="stripe-embedded-checkout">
                <div className="eyebrow">SECURE STRIPE CHECKOUT</div>
                <h3>COMPLETE YOUR PAYMENT</h3>
                <div id="stripe-checkout-form" />
                <button className="back-to-bag" onClick={() => setStripeClientSecret(null)}>BACK TO BAG</button>
              </section>
            ) : !cart.length ? <p className="empty-cart">Your bag is empty. Find a beat and choose a license to get started.</p> : (
              <>
                <div className="cart-items">
                  {cart.map((item) => {
                    const license = licenses.find((entry) => entry.id === item.license)!;
                    return (
                      <div className="cart-item" key={item.beat.id}>
                        <div><strong>{item.beat.title}</strong><p>{license.name}</p><button className="remove-item" onClick={() => removeFromCart(item.beat.id)}>REMOVE</button></div>
                        <strong>{money(license.price)}</strong>
                      </div>
                    );
                  })}
                </div>
                <div className="cart-total"><span>TOTAL</span><strong>{money(total)}</strong></div>
                <p className="payment-note">Secure checkout. Apple Pay appears on supported Apple devices and verified domains through Stripe.</p>
                <button className="checkout-button" disabled={!!busy} onClick={() => checkout("stripe")}>{busy === "stripe" ? "CONNECTING TO STRIPE…" : "PAY WITH CARD / APPLE PAY"}</button>
                <button className="paypal-button" disabled={!!busy} onClick={() => checkout("paypal")}>{busy === "paypal" ? "CONNECTING TO PAYPAL…" : "CHECK OUT WITH PAYPAL"}</button>
                {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
              </>
            )}
            <p className="cart-footnote">Exclusive purchases require acceptance of the separate exclusive-rights agreement before beat delivery. Earlier valid non-exclusive licenses remain active under their original terms.</p>
          </aside>
        </div>
      )}
    </main>
  );
}
