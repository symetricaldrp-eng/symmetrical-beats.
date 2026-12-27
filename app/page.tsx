
"use client";

import { useState } from "react";

const beats = [
  { id: 1, title: "MIDNIGHT", genre: "Trap", bpm: 140, key: "F Minor", price: 29.99, color: "violet" },
  { id: 2, title: "AFTER HOURS", genre: "R&B", bpm: 95, key: "C Minor", price: 34.99, color: "pink" },
  { id: 3, title: "NO LIMITS", genre: "Drill", bpm: 145, key: "G Minor", price: 39.99, color: "blue" },
  { id: 4, title: "DREAM STATE", genre: "Melodic", bpm: 120, key: "A Minor", price: 29.99, color: "purple" },
  { id: 5, title: "DARK MATTER", genre: "Trap", bpm: 138, key: "D Minor", price: 34.99, color: "violet" },
  { id: 6, title: "SLOW MOTION", genre: "R&B", bpm: 88, key: "E Minor", price: 29.99, color: "pink" }
];

export default function Home() {
  const [genre, setGenre] = useState("All");
  const [cart, setCart] = useState<number[]>([]);
  const [menu, setMenu] = useState(false);

  const filtered = genre === "All"
    ? beats
    : beats.filter((beat) => beat.genre === genre);

  return (
    <main>
      <nav className="navbar">
        <a href="#" className="logo">SYMMETRICAL<span>.</span></a>
        <div className={`navlinks ${menu ? "show" : ""}`}>
          <a href="#beats" onClick={() => setMenu(false)}>BEATS</a>
          <a href="#licenses" onClick={() => setMenu(false)}>LICENSING</a>
          <a href="#collab" onClick={() => setMenu(false)}>COLLABORATE</a>
          <a href="#contact" onClick={() => setMenu(false)}>CONTACT</a>
        </div>
        <button className="cart-button" onClick={() => document.getElementById("beats")?.scrollIntoView({ behavior: "smooth" })}>
          BAG ({cart.length})
        </button>
        <button className="menu-button" onClick={() => setMenu(!menu)}>☰</button>
      </nav>

      <section className="hero">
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
        <div className="hero-art">
          <div className="orb"></div>
          <div className="hero-art-text">S / M<br/><span>THE SOUND OF SYMMETRY</span></div>
        </div>
      </section>

      <section className="ticker">
        <span>MAKE MUSIC</span> ✦ <span>BREAK RULES</span> ✦ <span>CREATE YOUR LEGACY</span> ✦
      </section>

      <section className="beats-section" id="beats">
        <div className="section-heading">
          <div>
            <div className="eyebrow">THE COLLECTION</div>
            <h2>FIND YOUR <span>SOUND.</span></h2>
          </div>
          <p>Curated instrumentals.<br/>Made for your next record.</p>
        </div>

        <div className="filters">
          {["All", "Trap", "R&B", "Drill", "Melodic"].map((item) => (
            <button key={item} className={genre === item ? "filter active" : "filter"} onClick={() => setGenre(item)}>
              {item}
            </button>
          ))}
        </div>

        <div className="beat-grid">
          {filtered.map((beat) => (
            <article className="beat-card" key={beat.id}>
              <div className={`cover ${beat.color}`}>
                <span className="cover-mark">S.</span>
                <span className="cover-name">{beat.title}</span>
                <span className="cover-sub">SYMMETRICAL AUDIO</span>
              </div>
              <div className="beat-info">
                <div>
                  <h3>{beat.title}</h3>
                  <p>{beat.genre} · {beat.bpm} BPM · {beat.key}</p>
                </div>
                <strong>€{beat.price.toFixed(2)}</strong>
              </div>
              <button className="add-button" onClick={() => setCart([...cart, beat.id])}>
                ADD TO BAG +
              </button>
            </article>
          ))}
        </div>
        <p className="demo-note">Sample catalog for design preview. Replace these listings with your own beats before launch.</p>
      </section>

      <section className="license-section" id="licenses">
        <div className="eyebrow">OWN YOUR SOUND</div>
        <h2>THE RIGHT LICENSE.<br/><span>THE RIGHT FREEDOM.</span></h2>
        <div className="license-grid">
          <article><span>01 / MP3</span><h3>STARTER</h3><p>For independent artists getting started.</p></article>
          <article><span>02 / WAV</span><h3>PREMIUM</h3><p>Higher-quality files for serious releases.</p></article>
          <article><span>03 / EXCLUSIVE</span><h3>UNLIMITED</h3><p>Exclusive rights, subject to a signed agreement.</p></article>
        </div>
      </section>

      <section className="collab-section" id="collab">
        <div className="eyebrow">MORE THAN MUSIC</div>
        <h2>LET'S CREATE<br/><span>SOMETHING DIFFERENT.</span></h2>
        <p>Artists, vocalists and producers. Let's build something together.</p>
        <a href="mailto:hello@symmetricalbeats.com?subject=Collaboration%20Inquiry" className="primary-button">START A COLLABORATION ↗</a>
      </section>

      <footer id="contact">
        <a href="#" className="logo">SYMMETRICAL<span>.</span></a>
        <p>INDEPENDENT SOUND. UNLIMITED VISION.</p>
        <div className="socials">
          <a href="https://instagram.com" target="_blank" rel="noreferrer">INSTAGRAM</a>
          <a href="https://youtube.com" target="_blank" rel="noreferrer">YOUTUBE</a>
          <a href="https://tiktok.com" target="_blank" rel="noreferrer">TIKTOK</a>
        </div>
        <small>© {new Date().getFullYear()} SYMMETRICAL. ALL RIGHTS RESERVED.</small>
      </footer>
    </main>
  );
}
