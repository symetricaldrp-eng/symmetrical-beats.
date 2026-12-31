"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

type Purchase = { provider: "stripe" | "paypal"; reference: string; buyerName: string; buyerEmail: string; items: { title: string; license: string; exclusive: boolean }[]; paid: boolean };
const clauses = [
  ["1. Transfer", "Upon cleared payment of €450 for the identified beat, the Seller transfers to the Buyer the Seller's transferable rights and ownership interest in the beat's original master recording and original musical composition, to the extent those rights are owned or controlled by the Seller. The transfer does not include third-party material or rights the Seller does not own or have authority to transfer."],
  ["2. Earlier non-exclusive licences (Option A)", "Any valid non-exclusive licence sold before the effective date of this exclusive transfer remains valid and enforceable under the terms originally granted to that customer. The Buyer acknowledges those earlier licensees may continue exercising their existing rights. This purchase does not cancel, revoke, or diminish those earlier licences."],
  ["3. No new licences after transfer", "From the effective date of this transfer, the Seller will stop offering or granting new licences to the identified beat, including new non-exclusive leases. The Seller will not knowingly make new sales or grants that conflict with the rights transferred to the Buyer."],
  ["4. Prior licence disclosure", "The Seller will disclose to the Buyer any known earlier non-exclusive licences for the beat. The Seller does not represent that the beat is free of all earlier licences unless that has been expressly confirmed in a separate written agreement."],
  ["5. Third-party rights and credits", "Any samples, loops, co-producer contributions, publishing splits, performer rights, or other third-party interests must be disclosed where known and remain subject to their own terms. This agreement transfers only the rights the Seller can lawfully transfer and does not override third-party rights."],
  ["6. Delivery", "After payment and acceptance of this agreement, the Seller will provide the untagged final beat files and any agreed stems or project assets listed in the purchase confirmation. Items not expressly listed are not included."],
  ["7. Entire agreement", "This agreement records the exclusive transfer terms for the beat identified in the purchase confirmation. Any additional warranties, clean-exclusivity promises, releases from earlier licensees, or special rights must be set out in a separate written agreement signed by both parties."]
];

function AgreementContent() {
  const params = useSearchParams();
  const provider = params.get("provider") === "paypal" ? "paypal" : "stripe";
  const reference = params.get(provider === "paypal" ? "order_id" : "session_id") || "";
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!reference) { setError("The payment reference is missing. Please use the return link from your completed checkout."); setLoading(false); return; }
    fetch("/api/purchase/verify?provider="+provider+"&reference="+encodeURIComponent(reference), { cache: "no-store" })
      .then(async r => { const data=await r.json(); if(!r.ok) throw new Error(data.error||"Payment could not be verified."); return data as Purchase; })
      .then(data => { setPurchase(data); setName(data.buyerName||""); setEmail(data.buyerEmail||""); if(!data.items.some(x=>x.exclusive)) setDone(true); })
      .catch(e => setError(e instanceof Error?e.message:"Payment verification failed."))
      .finally(()=>setLoading(false));
  }, [provider,reference]);

  async function signAgreement() {
    if(!purchase || !accepted || !name.trim() || !email.trim()) return;
    setSubmitting(true); setError("");
    try {
      const response=await fetch("/api/purchase/agreement",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider,reference,name:name.trim(),email:email.trim(),accepted:true})});
      const data=await response.json(); if(!response.ok) throw new Error(data.error||"Agreement could not be recorded.");
      setDone(true);
    } catch(e) { setError(e instanceof Error?e.message:"Agreement could not be recorded."); }
    finally { setSubmitting(false); }
  }

  return <main className="agreement-page"><div className="agreement-shell">
    <a className="agreement-brand" href="/">SYMMETRICAL <span> MUSIC PRODUCTIONS</span></a>
    {loading?<div className="agreement-state"><div className="agreement-spinner"/>VERIFYING YOUR PAYMENT…</div>:error&&!purchase?<div className="agreement-state agreement-error"><h1>PAYMENT VERIFICATION</h1><p>{error}</p><a href="/">RETURN TO STORE</a></div>:purchase&&!purchase.paid?<div className="agreement-state agreement-error"><h1>PAYMENT NOT COMPLETED</h1><p>This purchase has not been confirmed as paid. No exclusive transfer or download is available yet.</p><a href="/">RETURN TO STORE</a></div>:purchase&&!purchase.items.some(x=>x.exclusive)?<div className="agreement-state"><h1>THANK YOU FOR YOUR PURCHASE</h1><p>Your payment has been confirmed. Your non-exclusive licence is governed by the terms shown at checkout.</p><a href="/">RETURN TO STORE</a></div>:purchase&&done?<div className="agreement-state"><div className="agreement-success">✓</div><h1>AGREEMENT ACCEPTED</h1><p>Your exclusive purchase for {purchase.items.filter(x=>x.exclusive).map(x=>x.title).join(", ")} has been verified and the agreement acceptance has been submitted.</p><p className="agreement-small">Keep a copy of this page for your records. Beat-file delivery must be completed through the store's configured secure delivery process.</p><a href="/">RETURN TO STORE</a></div>:purchase?<>
      <div className="agreement-kicker">EXCLUSIVE PURCHASE · PAYMENT CONFIRMED</div><h1>DIGITAL EXCLUSIVE BEAT<br/><em>OWNERSHIP TRANSFER AGREEMENT</em></h1>
      <p className="agreement-intro">Review and accept this agreement to complete your exclusive beat purchase. This agreement preserves any valid earlier non-exclusive licences under their original terms (Option A).</p>
      <div className="agreement-purchase"><span>BEAT(S)</span><strong>{purchase.items.filter(x=>x.exclusive).map(x=>x.title).join(", ")}</strong><span>BUYER</span><strong>{purchase.buyerName||"Enter your legal name below"}</strong><span>PAYMENT</span><strong>CONFIRMED · €450 PER EXCLUSIVE BEAT</strong></div>
      <div className="agreement-clauses">{clauses.map(([title,body])=><section key={title}><h2>{title}</h2><p>{body}</p></section>)}</div>
      <div className="agreement-sign"><h2>BUYER ACCEPTANCE & ELECTRONIC SIGNATURE</h2><p>Enter your legal details and type your full legal name as your electronic signature.</p>
        <label>FULL LEGAL NAME<input value={name} onChange={e=>setName(e.target.value)} autoComplete="name" placeholder="Your full legal name"/></label>
        <label>EMAIL ADDRESS<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com"/></label>
        <label className="agreement-check"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>I have read and agree to the terms above. I intend my typed name to act as my electronic signature.</span></label>
        {error&&<p className="agreement-form-error" role="alert">{error}</p>}
        <button disabled={!accepted||!name.trim()||!email.trim()||submitting} onClick={signAgreement}>{submitting?"RECORDING ACCEPTANCE…":"SIGN & ACCEPT AGREEMENT"}</button>
      </div>
      <p className="agreement-disclaimer">This is a commercial agreement template, not legal advice. Have a qualified lawyer review it for the applicable jurisdiction and your actual ownership, sample, co-producer and publishing arrangements.</p>
    </>:null}
  </div></main>;
}
export default function ExclusiveAgreementPage(){return <Suspense fallback={<main className="agreement-page"><div className="agreement-state">LOADING…</div></main>}><AgreementContent/></Suspense>}
