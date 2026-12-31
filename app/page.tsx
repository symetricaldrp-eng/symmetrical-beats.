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
  { id: "mp3", name: "MP3 LEASE", price: 25, details: "Tagged MP3 · Non-exclusive · Commercial use · 5,000–10,000 streams" },
  { id: "wav", name: "WAV + MP3 LEASE", price: 45, details: "Tagged WAV + MP3 · Non-exclusive rights" },
  { id: "exclusive", name: "EXCLUSIVE LICENSE", price: 450, details: "Exclusive rights · Ownership transfer subject to written agreement" },
];

const beats: Beat[] = [
  { id: 1, title: "MIDNIGHT", genre: "Trap", bpm: 140, key: "F# Minor", color: "gold-one" },
  { id: 2, title: "NO LIMITS", genre: "Drill", bpm: 142, key: "D Minor", color: "gold-two" },
  { id: 3, title: "AFTER HOURS", genre: "R&B", bpm: 95, key: "G Minor", color: "gold-three" },
  { id: 4, title: "THE CROWN", genre: "Hip Hop", bpm: 90, key: "C Minor", color: "gold-four" },
  { id: 5, title: "DREAMSCAPE", genre: "Ambient", bpm: 80, key: "A Minor", color: "gold-five" },
  { id: 6, title: "SLOW MOTION", genre: "R&B", bpm: 88, key: "E Minor", color: "gold-six" },
];
const money = (amount: number) => "€" + amount.toFixed(2);

export default function Home() {
  const [genre, setGenre] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedLicense, setSelectedLicense] = useState<Record<number, LicenseId>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [menu, setMenu] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [busy, setBusy] = useState<"stripe" | "paypal" | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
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
        appearance: { theme: "stripe", labels: "auto", inputs: "spaced", variables: {
          borderRadius: "4px", colorBackground: "#ffffff", colorDanger: "#df1b41",
          colorPrimary: "#b88a3d", colorSuccess: "#00a86b", colorText: "#30313d",
          fontFamily: "default", fontSizeBase: "16px", spacingUnit: "4px",
        }},
      });
      const form = checkout.createForm({ layout: "expanded" });
      mountedForm = form; stripeFormRef.current = form; form.mount("#stripe-checkout-form");
      const loaded = await checkout.loadActions();
      if (cancelled) return;
      if (loaded.type === "success" && loaded.actions) {
        form.on("confirm", async (event) => {
          try { await loaded.actions!.confirm({ formConfirmEvent: event }); }
          catch (error) { setCheckoutError(error instanceof Error ? error.message : "Payment confirmation failed. Please try again."); }
        });
      } else setCheckoutError("Stripe could not prepare the payment form. Please try again.");
    };
    mountStripeForm().catch((error) => setCheckoutError(error instanceof Error ? error.message : "Stripe Checkout Form could not be loaded."));
    return () => { cancelled = true; mountedForm?.unmount?.(); stripeFormRef.current = null; };
  }, [stripeClientSecret]);

  const filtered = useMemo(() => beats.filter((beat) =>
    (genre === "All" || beat.genre === genre) &&
    (beat.title + " " + beat.genre + " " + beat.bpm + " " + beat.key).toLowerCase().includes(search.toLowerCase())
  ), [genre, search]);
  const total = useMemo(() => cart.reduce((sum, item) => sum + licenses.find((license) => license.id === item.license)!.price, 0), [cart]);

  const addToCart = (beat: Beat, licenseOverride?: LicenseId) => {
    const license = licenseOverride ?? selectedLicense[beat.id] ?? "mp3";
    setCart((items) => [...items.filter((item) => item.beat.id !== beat.id), { beat, license }]);
    setCartOpen(true); setCheckoutError("");
  };
  const removeFromCart = (beatId: number) => setCart((items) => items.filter((item) => item.beat.id !== beatId));

  async function checkout(provider: "stripe" | "paypal") {
    if (!cart.length || busy) return;
    setBusy(provider); setCheckoutError("");
    try {
      const response = await fetch("/api/checkout/" + provider, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart.map((item) => ({ beatId: item.beat.id, license: item.license })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout could not be started. Please try again.");
      if (provider === "stripe") {
        if (!data.client_secret) throw new Error("Stripe did not return a Checkout Form client secret.");
        setStripeClientSecret(data.client_secret); setBusy(null); return;
      }
      if (!data.url) throw new Error("PayPal did not return a checkout link.");
      window.location.assign(data.url);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Checkout could not be started."); setBusy(null);
    }
  }

  return <main id="top">
    <nav className="topbar">
      <a href="#top" className="brand-lockup"><img src="/symmetrical-logo.svg" alt="SYMMETRICAL Music Productions" /></a>
      <div className={menu ? "nav-items nav-open" : "nav-items"}>
        <a href="#top" onClick={() => setMenu(false)}>HOME</a><a href="#beats" onClick={() => setMenu(false)}>BEATS</a>
        <a href="#licenses" onClick={() => setMenu(false)}>LICENSING</a><a href="#about" onClick={() => setMenu(false)}>ABOUT</a>
        <a href="#contact" onClick={() => setMenu(false)}>CONTACT</a>
      </div>
      <label className="nav-search"><span aria-hidden="true">⌕</span><input aria-label="Search beats" placeholder="Search beats" value={search} onChange={(e) => { setSearch(e.target.value); document.getElementById("beats")?.scrollIntoView({ behavior: "smooth" }); }} /></label>
      <button className="bag-trigger" onClick={() => setCartOpen(true)} aria-label={"Open shopping bag, " + cart.length + " items"}>♧ <span>{cart.length}</span></button>
      <button className="mobile-menu" onClick={() => setMenu(!menu)} aria-label="Toggle menu">☰</button>
    </nav>

    <section className={"cinema-hero hero-slide-" + activeSlide}>
      <div className="studio-glow"></div><div className="hero-speaker speaker-left"><i/><b/></div><div className="hero-speaker speaker-right"><i/><b/></div>
      <div className="hero-console console-left"></div><div className="hero-console console-right"></div>
      <div className="hero-copy">
        <img className="hero-logo" src="/symmetrical-logo.svg" alt="SYMMETRICAL Music Productions" />
        <p className="hero-kicker">INDEPENDENT SOUND · UNLIMITED VISION</p>
        <h1>{activeSlide === 1 ? <>OWN YOUR<br/><em>SOUND.</em></> : activeSlide === 2 ? <>MAKE IT<br/><em>TIMELESS.</em></> : <>PREMIUM BEATS<br/><em>FOR CREATORS</em></>}</h1>
        <p className="hero-description">Elevate your sound with distinctive, high-quality instrumentals.</p>
        <a href="#beats" className="gold-cta">EXPLORE BEATS <span>→</span></a>
      </div>
      <div className="hero-arrows"><button onClick={() => setActiveSlide((activeSlide + 2) % 3)} aria-label="Previous hero slide">‹</button><button onClick={() => setActiveSlide((activeSlide + 1) % 3)} aria-label="Next hero slide">›</button></div>
      <div className="hero-dots">{[0,1,2].map((n) => <button key={n} className={activeSlide === n ? "selected" : ""} onClick={() => setActiveSlide(n)} aria-label={"Show hero slide " + (n + 1)} />)}</div>
    </section>

    <section className="featured-section" id="beats">
      <div className="section-title-row"><h2>FEATURED <span>BEATS</span></h2><a href="#all-beats">VIEW ALL BEATS ↗</a></div>
      <div className="market-controls">
        <div className="genre-tabs">{["All","Trap","Drill","R&B","Hip Hop","Ambient"].map((item) => <button key={item} className={genre === item ? "active" : ""} onClick={() => setGenre(item)}>{item}</button>)}</div>
        <span className="result-count">{filtered.length} BEATS</span>
      </div>
      <div className="market-grid" id="all-beats">
        {filtered.map((beat, index) => {
          const choice = selectedLicense[beat.id] ?? "mp3";
          const license = licenses.find((item) => item.id === choice)!;
          return <article className="market-card" key={beat.id}>
            <div className={"artwork " + beat.color}><span className="artwork-index">0{index + 1}</span><span className="artwork-monogram">S</span><span className="artwork-title">{beat.title}</span><span className="artwork-stamp">SYMMETRICAL AUDIO</span><span className="preview-unavailable" title="Upload an audio preview file to enable playback">PREVIEW FILE REQUIRED</span></div>
            <div className="market-card-info"><div><h3>{beat.title}</h3><p>{beat.genre} · {beat.bpm} BPM · {beat.key}</p></div><strong>{money(license.price)}</strong></div>
            <label className="license-label" htmlFor={"license-" + beat.id}>LICENSE TYPE</label>
            <select id={"license-" + beat.id} value={choice} onChange={(e) => setSelectedLicense((current) => ({ ...current, [beat.id]: e.target.value as LicenseId }))}>
              {licenses.map((item) => <option key={item.id} value={item.id}>{item.name} — {money(item.price)}</option>)}
            </select>
            <button className="market-add" onClick={() => addToCart(beat)}>ADD TO BAG <span>＋</span></button>
          </article>;
        })}
        {!filtered.length && <p className="no-results">No beats match that search. Try another title or genre.</p>}
      </div>
    </section>

    <section className="license-showcase" id="licenses">
      <div className="license-heading"><p className="gold-overline">CHOOSE YOUR RIGHTS</p><h2>LICENSING <em>OPTIONS</em></h2><p>Clear terms. Flexible options. Your next release starts here.</p></div>
      <div className="license-panels">
        <article><span className="license-symbol">♫</span><p className="license-number">01 / MP3 LEASE</p><h3>€25</h3><h4>MP3 LEASE</h4><ul><li>Tagged MP3 delivery</li><li>Non-exclusive rights</li><li>Commercial use</li><li>5,000–10,000 streams</li></ul><button onClick={() => addToCart(beats[0], "mp3")}>SELECT MP3 LEASE</button></article>
        <article className="popular-license"><div className="popular-ribbon">MOST POPULAR</div><span className="license-symbol">◖♫◗</span><p className="license-number">02 / WAV + MP3</p><h3>€45</h3><h4>WAV + MP3 LEASE</h4><ul><li>Tagged WAV + MP3 delivery</li><li>Non-exclusive rights</li><li>Commercial use</li><li>High-quality formats</li></ul><button onClick={() => addToCart(beats[0], "wav")}>SELECT WAV + MP3</button></article>
        <article><span className="license-symbol">♛</span><p className="license-number">03 / EXCLUSIVE</p><h3>€450</h3><h4>EXCLUSIVE LICENSE</h4><ul><li>Exclusive rights transfer</li><li>Written transfer agreement</li><li>Earlier valid leases remain</li><li>No new leases after transfer</li></ul><button onClick={() => addToCart(beats[0], "exclusive")}>SELECT EXCLUSIVE</button></article>
      </div>
    </section>

    <section className="about-strip" id="about"><p className="gold-overline">THE SYMMETRICAL SOUND</p><h2>YOUR SOUND.<br/><em>YOUR SIGNATURE.</em></h2><p>Distinctive production for artists building something that lasts.</p><a className="outline-cta" href="https://www.instagram.com/symmetrical_drp" target="_blank" rel="noreferrer">CONNECT WITH US ↗</a></section>
    <section className="trust-strip"><div>♢ <span><b>SECURE PAYMENTS</b><small>Powered by Stripe & PayPal</small></span></div><div className="payment-brands">VISA　●●　 Pay　G Pay　PayPal</div><div>◉ <span><b>PRODUCER SUPPORT</b><small>Get in touch anytime</small></span></div><a href="mailto:hello@symmetricalbeats.com">CONTACT US →</a></section>
    <footer className="site-footer" id="contact"><a href="#top"><img src="/symmetrical-logo.svg" alt="SYMMETRICAL Music Productions"/></a><div><a href="#top">HOME</a><a href="#beats">BEATS</a><a href="#licenses">LICENSING</a><a href="#about">ABOUT</a><a href="#contact">CONTACT</a></div><p>YOUR SOUND. YOUR SIGNATURE.</p><small>© {new Date().getFullYear()} SYMMETRICAL MUSIC PRODUCTIONS</small></footer>

    {cartOpen && <div className="cart-backdrop" onClick={() => setCartOpen(false)}><aside className="cart-drawer" onClick={(event) => event.stopPropagation()}>
      <div className="cart-heading"><div><div className="gold-overline">YOUR SELECTION</div><h2>YOUR BAG <span>({cart.length})</span></h2></div><button className="close-cart" onClick={() => setCartOpen(false)} aria-label="Close bag">×</button></div>
      {stripeClientSecret ? <section className="stripe-embedded-checkout"><div className="gold-overline">SECURE STRIPE CHECKOUT</div><h3>COMPLETE YOUR PAYMENT</h3><div id="stripe-checkout-form"/><button className="back-to-bag" onClick={() => setStripeClientSecret(null)}>BACK TO BAG</button></section> : !cart.length ? <p className="empty-cart">Your bag is empty. Explore the collection and select a beat to get started.</p> : <>
        <div className="cart-items">{cart.map((item) => { const license = licenses.find((entry) => entry.id === item.license)!; return <div className="cart-item" key={item.beat.id}><div><strong>{item.beat.title}</strong><p>{license.name}</p><button className="remove-item" onClick={() => removeFromCart(item.beat.id)}>REMOVE</button></div><strong>{money(license.price)}</strong></div>; })}</div>
        <div className="cart-total"><span>TOTAL</span><strong>{money(total)}</strong></div><p className="payment-note">Secure checkout. Available payment methods depend on device, browser and Stripe domain verification.</p>
        <button className="checkout-button" disabled={!!busy} onClick={() => checkout("stripe")}>{busy === "stripe" ? "CONNECTING TO STRIPE…" : "PAY WITH CARD / APPLE PAY"}</button>
        <button className="paypal-button" disabled={!!busy} onClick={() => checkout("paypal")}>{busy === "paypal" ? "CONNECTING TO PAYPAL…" : "CHECK OUT WITH PAYPAL"}</button>
        {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
      </>}
      <p className="cart-footnote">Exclusive purchases require acceptance of the separate exclusive-rights agreement before delivery. Earlier valid non-exclusive licenses remain active under their original terms.</p>
    </aside></div>}
  </main>;
}
