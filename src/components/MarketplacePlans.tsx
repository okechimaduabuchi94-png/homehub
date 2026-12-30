import { useEffect, useState } from "react"
import { CreditCard, Landmark, Sparkles } from "lucide-react"
import { supabase } from "@/lib/chantan-db"
import { formatNaira, type Listing } from "@/lib/marketplace"

type Product = { id: string; code: string; title: string; description: string; product_kind: string; price_ngn: number; duration_days: number; active: boolean }
type BankSettings = { bank_name: string; account_name: string; account_number: string; transfer_instructions: string }

export default function MarketplacePlans({ userId, listings }: { userId: string; listings: Listing[] }) {
  const [products, setProducts] = useState<Product[]>([])
  const [bank, setBank] = useState<BankSettings | null>(null)
  const [selected, setSelected] = useState<Product | null>(null)
  const [listingId, setListingId] = useState("")
  const [method, setMethod] = useState("bank_transfer")
  const [reference, setReference] = useState("")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    Promise.all([
      supabase.from("marketplace_products").select("*").eq("active", true).order("created_at", { ascending: false }),
      supabase.from("marketplace_payment_settings").select("bank_name, account_name, account_number, transfer_instructions").eq("id", true).maybeSingle(),
    ]).then(([p, b]) => { if (active) { setProducts((p.data || []) as Product[]); setBank(b.data as BankSettings | null) } })
    return () => { active = false }
  }, [])

  async function requestPayment() {
    if (!selected) return
    if (selected.product_kind === "boost" && !listingId) { setError("Choose one of your listings to boost."); return }
    if (!reference.trim()) { setError("Enter the payment reference so the admin can match your transfer."); return }
    setBusy(true); setError(""); setNotice("")
    const { error: saveError } = await supabase.from("marketplace_payment_requests").insert({
      id: crypto.randomUUID(), user_id: userId, product_id: selected.id,
      listing_id: selected.product_kind === "boost" ? listingId : null,
      payment_method: method, payment_reference: reference.trim(),
    })
    if (saveError) setError(saveError.message)
    else { setNotice("Payment request submitted. Your plan or boost starts after an admin confirms payment."); setReference(""); setSelected(null) }
    setBusy(false)
  }

  return <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7"><div className="flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles size={19} /></span><div><h2 className="text-2xl font-extrabold">Plans &amp; boosts</h2><p className="mt-1 text-sm text-muted-foreground">Choose a plan or lift one of your listings. Admin-confirmed payments activate it.</p></div></div>
    {error && <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{notice && <p className="mt-4 rounded-xl bg-success/10 p-3 text-sm text-foreground">{notice}</p>}
    {!products.length ? <p className="mt-5 rounded-xl bg-muted p-5 text-sm text-muted-foreground">Plans and boost prices haven’t been published by the HomeHubs admin yet.</p> : <div className="mt-5 grid gap-4 md:grid-cols-2">{products.map(product => <article key={product.id} className="rounded-xl border border-border p-4"><p className="text-xs font-bold uppercase tracking-wider text-primary">{product.product_kind === "boost" ? "Listing boost" : "Agent plan"}</p><h3 className="mt-2 text-lg font-extrabold">{product.title}</h3><p className="mt-2 text-sm text-muted-foreground">{product.description}</p><p className="mt-4 text-xl font-extrabold">{formatNaira(Number(product.price_ngn))}<span className="ml-2 text-sm font-medium text-muted-foreground">· {product.duration_days} days</span></p><button className="action-secondary mt-4 min-h-10 w-full" onClick={() => { setSelected(product); setError("") }}>Request this {product.product_kind === "boost" ? "boost" : "plan"}</button></article>)}</div>}
    {selected && <div className="mt-5 rounded-xl border border-primary/30 bg-background p-4"><h3 className="font-bold">Payment for {selected.title}</h3>{selected.product_kind === "boost" && <div className="mt-3"><label className="field-label" htmlFor="boost-listing">Choose your listing</label><select id="boost-listing" className="field" value={listingId} onChange={e => setListingId(e.target.value)}><option value="">Select a listing</option>{listings.map(home => <option key={home.id} value={home.id}>{home.title}</option>)}</select></div>}
      <div className="mt-3"><label className="field-label" htmlFor="pay-method">Payment method</label><select id="pay-method" className="field" value={method} onChange={e => setMethod(e.target.value)}><option value="bank_transfer">Bank transfer</option><option value="payoneer">Payoneer (manual confirmation)</option></select></div>
      {method === "bank_transfer" && bank && <div className="mt-3 rounded-lg bg-muted p-3 text-sm"><p><strong>Bank:</strong> {bank.bank_name}</p><p><strong>Account name:</strong> {bank.account_name}</p><p><strong>Account number:</strong> {bank.account_number}</p>{bank.transfer_instructions && <p className="mt-2">{bank.transfer_instructions}</p>}</div>}
      {method === "bank_transfer" && !bank && <p className="mt-3 text-sm text-muted-foreground">The admin hasn’t added bank transfer details yet.</p>}
      <div className="mt-3"><label className="field-label" htmlFor="payment-reference">Transfer/reference ID</label><input id="payment-reference" className="field" value={reference} onChange={e => setReference(e.target.value)} placeholder="Enter your payment reference" /></div>
      <div className="mt-4 flex flex-wrap gap-3"><button disabled={busy} className="action-primary" onClick={() => void requestPayment()}>{busy ? "Sending…" : "Submit payment reference"}</button><button className="action-secondary" onClick={() => setSelected(null)}>Cancel</button></div>
      <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground"><Landmark size={15} className="mt-0.5 shrink-0" />Card payments (including Visa and Mastercard) still need a payment provider connection. No card details are collected here.</p><span className="sr-only"><CreditCard /></span>
    </div>}
  </section>
}
