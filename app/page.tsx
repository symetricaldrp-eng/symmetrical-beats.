"use client";

import { useMemo, useState } from "react";

type Beat = {
  id: number;
  name: string;
  genre: string;
  bpm: number;
  price: number;
  audio?: string;
};

const initialBeats: Beat[] = [
  { id: 1, name: "AFTER HOURS", genre: "Trap", bpm: 142, price: 29.99 },
  { id: 2, name: "NO MERCY", genre: "Drill", bpm: 145, price: 39.99 },
  { id: 3, name: "DARK MATTER", genre: "Trap", bpm: 130, price: 29.99 },
  { id: 4, name: "PURPLE SKY", genre: "R&B", bpm: 92, price: 24.99 },
];

export default function Home() {
  const [beats, setBeats] = useState(initialBeats);
  const [genre, setGenre] = useState("All");
  const [tab, setTab] = useState("Store");
  const [name, setName] = useState("");
  const [bpm, setBpm] = useState("140");
  const [price, setPrice] = useState("29.99");
  const [style, setStyle] = useState("Trap");
  const [audio, setAudio] = useState("");
  const [message, setMessage] = useState("");

  const visibleBeats = useMemo(
    () => beats.filter(b => genre === "All" || b.genre === genre),
    [beats, genre]
  );

  function uploadBeat(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim() || !audio) {
      setMessage("Please enter a beat name and choose an audio file.");
      return;
    }

    setBeats(old => [
      ...old,
      {
        id: Date.now(),
        name: name.toUpperCase(),
        genre: style,
        bpm: Number(bpm),
        price: Number(price),
        audio,
      },
    ]);

    setName("");
    setAudio("");
    setMessage("Beat added to this preview! Connect cloud storage to publish permanently.");
  }

  return (
    <main>
      <header className="topbar">
        <a className="logo" href="#">SYMMETRICAL<span>.</span></a>
        <nav>
          {["Store", "Studio", "Licensing", "Connect"].map(item => (
            <button
              key={item}
              className={tab === item ? "navlink active" : "navlink"}
              onClick={() => setTab(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </header>

      {tab === "Store" && (
        <>
          <section className="hero">
            <div className="eyebrow">INDEPENDENT SOUND. UNLIMITED POSSIBILITIES.</div>
            <h1>CREATE YOUR<br /><span>NEXT HIT.</span></h1>
            <p>Premium beats. Unique sound. Your next record starts here.</p>
            <a className="primary" href="#beats">EXPLORE BEATS ↗</a>
            <div className="orb orb1" />
            <div className="orb orb2" />
          </section>

          <section className="section" id="beats">
            <div className="section-heading">
              <div>
                <div className="eyebrow">THE SOUND LIBRARY</div>
                <h2>Latest beats<span>.</span></h2>
              </div>
              <span className="count">{visibleBeats.length} BEATS</span>
            </div>

            <div className="filters">
              {["All", "Trap", "Drill", "R&B"].map(g => (
                <button
                  key={g}
                  onClick={() => setGenre(g)}
                  className={genre === g ? "filter selected" : "filter"}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="beat-grid">
              {visibleBeats.map(beat => (
                <article className="beat-card" key={beat.id}>
                  <div className="cover">
                    <div className="cover-mark">S<span>.</span></div>
                    <div className="cover-tag">{beat.genre}</div>
                  </div>
                  <div className="beat-info">
                    <div>
                      <h3>{beat.name}</h3>
                      <p>{beat.bpm} BPM · {beat.genre}</p>
                    </div>
                    <strong>€{beat.price.toFixed(2)}</strong>
                  </div>
                  {beat.audio && (
                    <audio controls src={beat.audio} className="audio" />
                  )}
                  <button
                    className="buy"
                    onClick={() => alert("Checkout will be available after payment integration.")}
                  >
                    SELECT LICENSE ↗
                  </button>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {tab === "Studio" && (
        <section className="section dashboard">
          <div className="eyebrow">YOUR CONTROL ROOM</div>
          <h2>Producer studio<span>.</span></h2>
          <div className="stats">
            <div><small>BEATS IN THIS SESSION</small><strong>{beats.length}</strong></div>
            <div><small>SALES</small><strong>€0.00</strong></div>
            <div><small>ORDERS</small><strong>0</strong></div>
          </div>
          <form className="upload-form" onSubmit={uploadBeat}>
            <h3>Upload a new beat</h3>
            <label>Beat name<input value={name} onChange={e => setName(e.target.value)} placeholder="Enter beat name" /></label>
            <div className="form-row">
              <label>Genre<select value={style} onChange={e => setStyle(e.target.value)}>
                <option>Trap</option><option>Drill</option><option>R&B</option>
              </select></label>
              <label>BPM<input type="number" value={bpm} onChange={e => setBpm(e.target.value)} /></label>
              <label>Price (€)<input type="number" step="0.01" value={price} onChange={e => setPrice(e.target.value)} /></label>
            </div>
            <label>Audio preview<input type="file" accept="audio/mpeg,audio/wav,audio/*" onChange={e => {
              const file = e.target.files?.[0];
              if (file) setAudio(URL.createObjectURL(file));
            }} /></label>
            <button className="primary" type="submit">ADD BEAT +</button>
            {message && <p className="notice">{message}</p>}
          </form>
          <p className="notice">Demo mode: uploaded audio and beats are stored only in this browser session. Permanent storage and secure publishing still need to be connected.</p>
        </section>
      )}

      {tab === "Licensing" && (
        <section className="section">
          <div className="eyebrow">OWN YOUR SOUND</div>
          <h2>Choose your license<span>.</span></h2>
          <div className="license-grid">
            {[
              ["MP3 LEASE", "€29.99", "MP3 audio file"],
              ["WAV LEASE", "€49.99", "High-quality WAV"],
              ["TRACKOUT", "€99.99", "Individual stems"],
              ["EXCLUSIVE", "Contact us", "Exclusive rights by agreement"]
            ].map(([n, p, d]) => (
              <div className="license" key={n}>
                <h3>{n}</h3><strong>{p}</strong><p>{d}</p>
              </div>
            ))}
          </div>
          <p className="notice">Prices are examples. Final licenses and contracts must be configured before sales.</p>
        </section>
      )}

      {tab === "Connect" && (
        <section className="section">
          <div className="eyebrow">FOLLOW THE MOVEMENT</div>
          <h2>Stay connected<span>.</span></h2>
          <div className="social-grid">
            {["Instagram", "TikTok", "YouTube", "SoundCloud", "Facebook", "Spotify"].map(s => (
              <div className="social" key={s}>{s}<span>ADD YOUR LINK ↗</span></div>
            ))}
          </div>
          <div className="upload-form">
            <h3>Artist collaborations</h3>
            <p>For placements, custom beats and collaborations.</p>
            <a className="primary" href="mailto:collaborations@symmetricalbeats.com">CONTACT SYMMETRICAL ↗</a>
          </div>
        </section>
      )}

      <footer>
        <a className="logo" href="#">SYMMETRICAL<span>.</span></a>
        <p>CREATE. CONNECT. SELL.</p>
        <small>© 2026 SYMMETRICAL. ALL RIGHTS RESERVED.</small>
      </footer>
    </main>
  );
}
