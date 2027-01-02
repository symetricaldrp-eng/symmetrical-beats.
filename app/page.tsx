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
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<Record<number, LicenseId>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [busy, setBusy] = useState<"stripe" | "paypal" | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const stripeFormRef = useRef<{ unmount?: () => void } | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("symmetrical-shop-cart-v1");
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        const valid = parsed.filter((item) => item && beats.some((beat) => beat.id === item.beat?.id) && licenses.some((license) => license.id === item.license));
        setCart(valid.map((item) => ({ beat: beats.find((beat) => beat.id === item.beat.id)!, license: item.license })));
      }
    } catch { window.localStorage.removeItem("symmetrical-shop-cart-v1"); }
    setCartReady(true);
  }, []);

  useEffect(() => {
    if (cartReady) window.localStorage.setItem("symmetrical-shop-cart-v1", JSON.stringify(cart));
  }, [cart, cartReady]);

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
  const changeCartLicense = (beatId: number, license: LicenseId) => setCart((items) => items.map((item) => item.beat.id === beatId ? { ...item, license } : item));
  const clearCart = () => { setCart([]); setCheckoutError(""); };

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

  return <main id="top" className="storefront">
    <header className="store-header">
      <a className="header-logo" href="#top"><img src="/symmetrical-logo.svg" alt="SYMMETRICAL Music Productions"/></a>
      <nav className={menu ? "main-nav nav-visible" : "main-nav"}>
        <a className="nav-active" href="#top" onClick={()=>setMenu(false)}>HOME</a>
        <a href="#beats" onClick={()=>setMenu(false)}>BEATS</a>
        <a href="#licenses" onClick={()=>setMenu(false)}>LICENSING</a>
        <a href="#about" onClick={()=>setMenu(false)}>ABOUT</a>
        <a href="#contact" onClick={()=>setMenu(false)}>CONTACT</a>
      </nav>
      <div className="header-actions">
        <button className="search-toggle" aria-label="Search beats" onClick={()=>setSearchOpen((open)=>!open)}>⌕</button>
        <button className="header-cart" aria-label={"Shopping cart, "+cart.length+" items"} onClick={()=>setCartOpen(true)}>🛒<span>{cart.length}</span></button>
        <button className="menu-toggle" onClick={()=>setMenu(!menu)} aria-label="Toggle navigation">☰</button>
      </div>
    </header>
    {searchOpen&&<div className="search-overlay"><label htmlFor="beat-search">SEARCH THE BEAT STORE</label><div><input id="beat-search" autoFocus value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search beats, genres or BPM"/><button onClick={()=>{setSearch("");setSearchOpen(false)}} aria-label="Close search">×</button></div></div>}

    <section className="visual-hero">
      <div className="hero-shade"/>
      <div className="hero-inner">
        <img className="hero-brand" src="/symmetrical-logo.svg" alt="SYMMETRICAL Music Productions"/>
        <h1>{["PREMIUM BEATS","FIND YOUR SOUND","MADE FOR CREATORS"][activeSlide]}</h1>
        <div className="hero-subtitle">{["FOR CREATORS","BUILT FOR YOUR VISION","YOUR SOUND. YOUR SIGNATURE."][activeSlide]}</div>
        <p>{["Elevate your sound with professional, high-quality beats.","Discover distinctive sounds for your next release.","Premium production. Unmistakable identity."][activeSlide]}</p>
        <a className="hero-button" href="#beats">EXPLORE BEATS <span>→</span></a>
      </div>
      <button className="hero-arrow hero-prev" onClick={()=>setActiveSlide((activeSlide+2)%3)} aria-label="Previous slide">‹</button>
      <button className="hero-arrow hero-next" onClick={()=>setActiveSlide((activeSlide+1)%3)} aria-label="Next slide">›</button>
      <div className="hero-pagination">{[0,1,2].map(n=><button key={n} className={activeSlide===n?"current":""} onClick={()=>setActiveSlide(n)} aria-label={"Slide "+(n+1)}/>)}</div>
    </section>

    <section className="beat-section" id="beats">
      <div className="line-heading"><h2>FEATURED BEATS</h2><span/><a href="#all-beats">VIEW ALL BEATS <b>→</b></a></div>
      <div className="beat-grid" id="all-beats">
        {beats.slice(0,5).filter(b=>(genre==="All"||b.genre===genre)&&(b.title+" "+b.genre+" "+b.bpm+" "+b.key).toLowerCase().includes(search.trim().toLowerCase())).map((beat,index)=>{
          const license=licenses.find(l=>l.id===(selectedLicense[beat.id]??"mp3"))!;
          return <article className="beat-tile" key={beat.id}>
            <div className="beat-image"><img src={"/beat-cover-"+Math.min(beat.id,5)+".svg"} alt={beat.title+" beat artwork"}/><span className="genre-pill">{beat.genre}</span><button className="play-preview" onClick={()=>setCheckoutError("Audio preview for "+beat.title+" will be available when its audio file is uploaded.")} aria-label={"Preview "+beat.title}>▶</button><div className="waveform" aria-hidden="true">{Array.from({length:34},(_,i)=><i key={i} style={{height:(7+((i*17+beat.id*11)%23))+"px"}}/>)}</div></div>
            <div className="beat-details"><h3>{beat.title}</h3><p>{beat.bpm} BPM <span>·</span> {beat.key}</p><div className="beat-buy-row"><strong>{money(license.price)}<small>+</small></strong><button onClick={()=>addToCart(beat)} aria-label={"Add "+beat.title+" to cart"}>🛒</button></div></div><label className="beat-license-label">LICENSE<select className="beat-license" aria-label={"Choose a license for "+beat.title} value={selectedLicense[beat.id]??"mp3"} onChange={e=>setSelectedLicense(current=>({...current,[beat.id]:e.target.value as LicenseId}))}>{licenses.map(option=><option key={option.id} value={option.id}>{option.name} · {money(option.price)}</option>)}</select></label>
          </article>;
        })}
        {!beats.some(b=>(genre==="All"||b.genre===genre)&&(b.title+" "+b.genre+" "+b.bpm+" "+b.key).toLowerCase().includes(search.trim().toLowerCase()))&&<p className="empty-results">No beats found. Try another search or genre.</p>}
      </div>
      {checkoutError && !cartOpen && <p className="inline-notice" role="status">{checkoutError}</p>}
    </section>

    <section className="license-section" id="licenses">
      <div className="line-heading"><h2>LICENSING OPTIONS</h2><span/><a href="#licenses">LEARN MORE <b>→</b></a></div>
      <div className="license-grid">
        <article className="license-card"><div className="license-icon">♫</div><div className="license-price">€25</div><h3>MP3 LEASE</h3><ul><li>Non-Exclusive Rights</li><li>Streaming Limit: 5K – 10K</li></ul><button onClick={()=>addToCart(beats[0],"mp3")}>ADD TO CART</button></article>
        <article className="license-card highlighted"><div className="popular-tag">MOST POPULAR</div><div className="license-icon">〽</div><div className="license-price">€45</div><h3>WAV + MP3 LEASE</h3><ul><li>Non-Exclusive Rights</li><li>WAV & MP3 Formats</li></ul><button onClick={()=>addToCart(beats[0],"wav")}>ADD TO CART</button></article>
        <article className="license-card"><div className="license-icon">♛</div><div className="license-price">€450</div><h3>EXCLUSIVE LICENCE</h3><ul><li>Full Ownership Rights*</li><li>Unlimited Use</li></ul><button onClick={()=>addToCart(beats[0],"exclusive")}>ADD TO CART</button></article>
      </div>
      <p className="license-clarifier">*Exclusive transfer is subject to the written agreement. Earlier valid non-exclusive licenses remain in force under their original terms.</p>
    </section>

    <section className="service-bar">
      <div className="service-item"><span className="service-icon">♢</span><div><b>Secure Payments</b><small>Powered by Stripe & PayPal</small></div></div>
      <div className="payment-logos"><b>VISA</b><b className="mastercard">●●</b><b> Pay</b><b className="gpay">G Pay</b><b className="paypal-word">PayPal</b></div>
      <div className="service-item support-item"><span className="service-icon">♧</span><div><b>24/7 Support</b><small>Get in touch anytime</small></div></div>
      <a className="contact-button" href="mailto:hello@symmetricalbeats.com">CONTACT US <span>→</span></a>
    </section>
    <footer className="store-footer" id="contact">
      <a href="#top" className="footer-brand"><img src="/symmetrical-logo.svg" alt="SYMMETRICAL Music Productions"/></a>
      <nav><a href="#top">Home</a><a href="#beats">Beats</a><a href="#licenses">Licensing</a><a href="#about">About</a><a href="#contact">Contact</a></nav>
      <div className="social-links" aria-label="Follow SYMMETRICAL">
        <a href="https://www.instagram.com/symmetrical_drp/" target="_blank" rel="noopener noreferrer" aria-label="Follow SYMMETRICAL on Instagram" title="Instagram">
          <svg viewBox="0 0 24 24" role="img" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="17.7" cy="6.5" r="1.1" fill="currentColor"/></svg>
        </a>
        <a href="https://www.youtube.com/@symmetricaldrp" target="_blank" rel="noopener noreferrer" aria-label="Subscribe to SYMMETRICAL on YouTube" title="YouTube">
          <svg viewBox="0 0 24 24" role="img" aria-hidden="true"><path d="M21.3 7.1a2.8 2.8 0 0 0-2-2C17.5 4.6 12 4.6 12 4.6s-5.5 0-7.3.5a2.8 2.8 0 0 0-2 2A29 29 0 0 0 2.2 12a29 29 0 0 0 .5 4.9 2.8 2.8 0 0 0 2 2c1.8.5 7.3.5 7.3.5s5.5 0 7.3-.5a2.8 2.8 0 0 0 2-2 29 29 0 0 0 .5-4.9 29 29 0 0 0-.5-4.9Z" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="m10 8.8 5 3.2-5 3.2Z" fill="currentColor"/></svg>
        </a>
        <a href="https://www.tiktok.com/@symmetrical_drp" target="_blank" rel="noopener noreferrer" aria-label="Follow SYMMETRICAL on TikTok" title="TikTok">
          <svg viewBox="0 0 24 24" role="img" aria-hidden="true"><path d="M14 3v11.1a4.2 4.2 0 1 1-3.5-4.1" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/><path d="M14 3c.4 3.1 2.2 4.9 5 5.2" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/></svg>
        </a>
        <p>YOUR SOUND. YOUR SIGNATURE.</p>
      </div>/div>
    </footer>

    {cartOpen&&<div className="cart-backdrop bag-backdrop" onClick={()=>setCartOpen(false)}><aside className="cart-drawer bag-drawer" onClick={e=>e.stopPropagation()}>
      <div className="bag-topline"><span>SYMMETRICAL / CHECKOUT</span><button className="bag-close" onClick={()=>setCartOpen(false)} aria-label="Close shopping bag">×</button></div>
      <div className="bag-title-row"><div><div className="gold-overline">YOUR SELECTION</div><h2>SHOPPING CART</h2><p>{cart.length} {cart.length===1?"beat":"beats"} selected for your next release</p></div><div className="bag-count">{cart.length.toString().padStart(2,"0")}</div></div>
      {stripeClientSecret?<section className="stripe-embedded-checkout"><div className="gold-overline">SECURE STRIPE CHECKOUT</div><h3>COMPLETE YOUR PAYMENT</h3><div id="stripe-checkout-form"/><button className="back-to-bag" onClick={()=>setStripeClientSecret(null)}>BACK TO BAG</button></section>:!cart.length?<div className="bag-empty"><div className="bag-empty-icon">♬</div><h3>YOUR NEXT SOUND STARTS HERE</h3><p>Your shopping cart is empty. Browse the collection and choose a beat to get started.</p><button onClick={()=>setCartOpen(false)}>EXPLORE BEATS <span>→</span></button></div>:<>
        <div className="bag-list-heading"><span>YOUR BEATS</span><button onClick={clearCart}>CLEAR CART</button></div>
        <div className="cart-items bag-items">{cart.map(item=>{const license=licenses.find(l=>l.id===item.license)!;return <article className="cart-item bag-item" key={item.beat.id}>
          <img className="bag-thumb" src={"/beat-cover-"+Math.min(item.beat.id,5)+".svg"} alt=""/>
          <div className="bag-item-info"><div className="bag-item-title">{item.beat.title}</div><div className="bag-item-meta">{item.beat.genre} <span>·</span> {item.beat.bpm} BPM <span>·</span> {item.beat.key}</div>
            <label className="cart-license-label bag-license-label">LICENSE<select value={item.license} aria-label={"Change license for "+item.beat.title} onChange={e=>changeCartLicense(item.beat.id,e.target.value as LicenseId)}>{licenses.map(option=><option key={option.id} value={option.id}>{option.name} · {money(option.price)}</option>)}</select></label>
            <button className="remove-item bag-remove" onClick={()=>removeFromCart(item.beat.id)}>REMOVE FROM CART</button>
          </div><strong className="cart-item-price bag-item-price">{money(license.price)}</strong>
        </article>})}</div>
        <div className="bag-summary"><div><span>ITEMS</span><strong>{cart.length}</strong></div><div className="bag-total"><span>ORDER TOTAL</span><strong>{money(total)}</strong></div><p>Digital delivery · Secure payment · Licence agreement included</p></div>
        <button className="checkout-button bag-stripe-button" disabled={!!busy} onClick={()=>checkout("stripe")}>{busy==="stripe"?"CONNECTING TO STRIPE…":"PAY WITH CARD / APPLE PAY"}</button>
        <button className="paypal-button bag-paypal-button" disabled={!!busy} onClick={()=>checkout("paypal")}>{busy==="paypal"?"CONNECTING TO PAYPAL…":"CHECK OUT WITH PAYPAL"}</button>
        {checkoutError&&<p className="checkout-error" role="alert">{checkoutError}</p>}
        <button className="continue-shopping bag-continue" onClick={()=>setCartOpen(false)}>← CONTINUE SHOPPING</button>
        <p className="payment-note bag-secure-note">Your shopping cart is saved on this device. Payment methods shown depend on browser, device and domain verification.</p>
      </>}
      <p className="cart-footnote bag-legal-note">Exclusive purchases require acceptance of the separate exclusive-rights agreement before delivery. Earlier valid non-exclusive licenses remain active under their original terms.</p>
    </aside></div>}
  </main>;
}
