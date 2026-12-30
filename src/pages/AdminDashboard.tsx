import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react"
import { BadgeCheck, Building2, Check, CreditCard, Landmark, ShieldCheck, Sparkles, X } from "lucide-react"
import { supabase } from "@/lib/chantan-db"
import { useAuth } from "@/contexts/AuthContext"
import MarketplaceHeader from "@/components/MarketplaceHeader"
import { formatNaira, type Listing } from "@/lib/marketplace"

type Product = { id: string; title: string; description: string; product_kind: string; price_ngn: number; duration_days: number; active: boolean }
type Payment = { id: string; user_id: string; product_id: string; listing_id: string | null; amount_ngn: number; payment_method: string; payment_reference: string; status: string; admin_note: string | null; created_at: string }
type Agent = { user_id: string; display_name: string; phone: string | null; verification_status: string }
type Note = { id: string; subject_type: string; listing_id: string | null; subject_user_id: string; summary: string; concerns: unknown; created_at: string }
type BankSettings = { bank_name: string; account_name: string; account_number: string; transfer_instructions: string }

export default function AdminDashboard() {
  const { user } = useAuth()
  const [listings, setListings] = useState<Listing[]>([])
  const [agents, setAgents] = useState<Agent[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [bank, setBank] = useState<BankSettings>({ bank_name: "", account_name: "", account_number: "", transfer_instructions: "" })
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)

  async function load() {
    const [l, a, n, p, r, b] = await Promise.all([
      supabase.from("listings").select("*").order("created_at", { ascending: false }),
      supabase.from("agent_profiles").select("user_id, display_name, phone, verification_status").order("created_at", { ascending: false }),
      supabase.from("ai_review_notes").select("*").order("created_at", { ascending: false }).limit(30),
      supabase.from("marketplace_products").select("*").order("created_at", { ascending: false }),
      supabase.from("marketplace_payment_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("marketplace_payment_settings").select("bank_name, account_name, account_number, transfer_instructions").eq("id", true).maybeSingle(),
    ])
    const failure = l.error || a.error || n.error || p.error || r.error || b.error
    if (failure) setError(failure.message)
    setListings((l.data || []) as Listing[]); setAgents((a.data || []) as Agent[]); setNotes((n.data || []) as Note[]); setProducts((p.data || []) as Product[]); setPayments((r.data || []) as Payment[])
    if (b.data) setBank(b.data as BankSettings)
  }
  useEffect(() => { void load() }, [])
  const pendingListings = useMemo(() => listings.filter(row => row.review_status !== "approved"), [listings])
  const pendingAgents = useMemo(() => agents.filter(row => row.verification_status !== "verified"), [agents])

  async function approveListing(listing: Listing) {
    const { error: actionError } = await supabase.from("listings").update({ review_status: "approved", status: "active" }).eq("id", listing.id)
    if (actionError) setError(actionError.message); else { setNotice("Listing approved and published."); await load() }
  }
  async function verifyAgent(agent: Agent) {
    const { error: actionError } = await supabase.from("agent_profiles").update({ verification_status: "verified" }).eq("user_id", agent.user_id)
    if (actionError) setError(actionError.message); else { setNotice("Agent marked verified. This is an admin decision, not an AI identity check."); await load() }
  }
  async function reviewPayment(payment: Payment, status: "paid" | "rejected") {
    const { error: actionError } = await supabase.from("marketplace_payment_requests").update({ status, admin_note: status === "paid" ? "Payment manually confirmed by admin." : "Payment not confirmed." }).eq("id", payment.id)
    if (actionError) setError(actionError.message); else { setNotice(status === "paid" ? "Payment confirmed; the plan or boost has been activated." : "Payment request rejected."); await load() }
  }
  async function saveBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("")
    const { error: saveError } = await supabase.from("marketplace_payment_settings").upsert({ id: true, ...bank, updated_at: new Date().toISOString() })
    if (saveError) setError(saveError.message); else setNotice("Bank transfer instructions saved.")
    setBusy(false)
  }
  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("")
    const form = new FormData(event.currentTarget)
    const { error: saveError } = await supabase.from("marketplace_products").insert({ id: crypto.randomUUID(), code: String(form.get("code") || "").trim(), title: String(form.get("title") || "").trim(), description: String(form.get("description") || "").trim(), product_kind: String(form.get("product_kind") || "plan"), price_ngn: Number(form.get("price_ngn")), duration_days: Number(form.get("duration_days")), active: true })
    if (saveError) setError(saveError.message); else { setNotice("Offer added to the agent marketplace."); event.currentTarget.reset(); await load() }
    setBusy(false)
  }
  async function toggleProduct(product: Product) {
    const { error: actionError } = await supabase.from("marketplace_products").update({ active: !product.active }).eq("id", product.id)
    if (actionError) setError(actionError.message); else await load()
  }

  return <div className="min-h-screen bg-background"><MarketplaceHeader /><main className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-12"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="flex items-center gap-2 text-sm font-bold text-primary"><ShieldCheck size={17} /> HomeHubs administration</p><h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Review, protect, grow</h1><p className="mt-2 text-muted-foreground">AI can flag gaps; people make every verification and payment decision.</p></div><p className="text-sm text-muted-foreground">Signed in as {user?.email}</p></div>{error && <p className="mt-5 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}{notice && <p className="mt-5 rounded-xl bg-success/10 p-4 text-sm text-foreground">{notice}</p>}
    <div className="mt-7 grid gap-4 sm:grid-cols-3"><Stat label="Listings to review" value={pendingListings.length} icon={<Building2 />} /><Stat label="Agents awaiting review" value={pendingAgents.length} icon={<BadgeCheck />} /><Stat label="Payment requests" value={payments.filter(row => row.status === "pending").length} icon={<CreditCard />} /></div>
    <section className="mt-8 grid gap-6 lg:grid-cols-2"><div className="rounded-2xl border border-border bg-card p-5 shadow-sm"><h2 className="text-xl font-extrabold">Property review</h2><div className="mt-4 space-y-3">{pendingListings.map(item => <article key={item.id} className="rounded-xl border border-border p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-bold">{item.title}</p><p className="mt-1 text-sm text-muted-foreground">{item.neighborhood}, {item.city} · {formatNaira(Number(item.price))}</p></div><span className="rounded-full bg-accent px-3 py-1 text-xs font-bold">{item.review_status || "Needs review"}</span></div><div className="mt-3 flex gap-2"><button className="action-primary min-h-10 px-3 text-sm" onClick={() => void approveListing(item)}><Check size={15} /> Approve listing</button><a href={`/property/${item.slug}`} className="action-secondary min-h-10 px-3 text-sm">Preview</a></div></article>)}{!pendingListings.length && <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">No properties are waiting for review.</p>}</div></div>
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm"><h2 className="text-xl font-extrabold">Agent verification</h2><div className="mt-4 space-y-3">{pendingAgents.map(agent => <article key={agent.user_id} className="rounded-xl border border-border p-4"><div className="flex items-center justify-between gap-3"><div><p className="font-bold">{agent.display_name}</p><p className="mt-1 text-xs text-muted-foreground">{agent.phone || "No phone supplied"}</p></div><button className="action-primary min-h-10 px-3 text-sm" onClick={() => void verifyAgent(agent)}><BadgeCheck size={15} /> Mark verified</button></div></article>)}{!pendingAgents.length && <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">No agents are waiting for review.</p>}</div></div></section>
    <section className="mt-7 rounded-2xl border border-border bg-card p-5 shadow-sm"><h2 className="text-xl font-extrabold">AI co-admin notes</h2><p className="mt-1 text-sm text-muted-foreground">These are review aids only. Confirm identity and property facts independently.</p><div className="mt-4 grid gap-3 md:grid-cols-2">{notes.map(note => <article key={note.id} className="rounded-xl border border-border p-4"><p className="text-xs font-bold uppercase tracking-wide text-primary">{note.subject_type} · {new Date(note.created_at).toLocaleDateString()}</p><p className="mt-2 text-sm leading-6">{note.summary}</p>{note.concerns && <pre className="mt-2 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs">{JSON.stringify(note.concerns, null, 2)}</pre>}</article>)}{!notes.length && <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">AI review notes will appear when agents request a review.</p>}</div></section>
    <section className="mt-7 grid gap-6 lg:grid-cols-2"><div className="rounded-2xl border border-border bg-card p-5 shadow-sm"><h2 className="text-xl font-extrabold">Agent plans &amp; listing boosts</h2><form onSubmit={addProduct} className="mt-4 grid gap-3 sm:grid-cols-2"><input className="field" name="title" placeholder="Offer name" required /><input className="field" name="code" placeholder="Short code" required /><select className="field" name="product_kind"><option value="plan">Agent plan</option><option value="boost">Listing boost</option></select><input className="field" name="price_ngn" type="number" min="1" placeholder="Price in NGN" required /><input className="field" name="duration_days" type="number" min="1" placeholder="Duration in days" required /><input className="field sm:col-span-2" name="description" placeholder="What this offer includes" required /><button disabled={busy} className="action-primary sm:col-span-2"><Sparkles size={16} /> Add offer</button></form><div className="mt-5 space-y-2">{products.map(product => <div key={product.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"><div><p className="font-bold">{product.title}</p><p className="text-sm text-muted-foreground">{formatNaira(Number(product.price_ngn))} · {product.duration_days} days</p></div><button className="action-secondary min-h-9 px-3 text-xs" onClick={() => void toggleProduct(product)}>{product.active ? "Pause" : "Activate"}</button></div>)}</div></div>
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm"><h2 className="text-xl font-extrabold">Payment review &amp; bank details</h2><div className="mt-4 space-y-3">{payments.filter(row => row.status === "pending").map(payment => <article key={payment.id} className="rounded-xl border border-border p-4"><p className="font-bold">{products.find(p => p.id === payment.product_id)?.title || "Marketplace offer"}</p><p className="mt-1 text-sm text-muted-foreground">{formatNaira(Number(payment.amount_ngn))} · {payment.payment_method} · Ref {payment.payment_reference}</p><div className="mt-3 flex gap-2"><button className="action-primary min-h-10 px-3 text-sm" onClick={() => void reviewPayment(payment, "paid")}><Check size={15} /> Confirm received</button><button className="action-secondary min-h-10 px-3 text-sm" onClick={() => void reviewPayment(payment, "rejected")}><X size={15} /> Reject</button></div></article>)}{!payments.some(row => row.status === "pending") && <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">No payment requests need review.</p>}</div><form onSubmit={saveBank} className="mt-5 border-t border-border pt-5"><p className="mb-3 flex items-center gap-2 font-bold"><Landmark size={17} /> Nigerian bank transfer instructions</p><div className="grid gap-3 sm:grid-cols-2"><input className="field" value={bank.bank_name} onChange={e => setBank({ ...bank, bank_name: e.target.value })} placeholder="Bank name" /><input className="field" value={bank.account_name} onChange={e => setBank({ ...bank, account_name: e.target.value })} placeholder="Account name" /><input className="field" value={bank.account_number} onChange={e => setBank({ ...bank, account_number: e.target.value })} placeholder="Account number" /><input className="field" value={bank.transfer_instructions} onChange={e => setBank({ ...bank, transfer_instructions: e.target.value })} placeholder="Transfer instructions" /></div><button disabled={busy} className="action-secondary mt-3 min-h-10">Save bank details</button><p className="mt-2 text-xs text-muted-foreground">Do not mark a request paid until you confirm funds have arrived.</p></form></div></section>
    </main></div>
}
function Stat({ label, value, icon }: { label: string; value: number; icon: ReactNode }) { return <article className="rounded-2xl border border-border bg-card p-5 shadow-sm"><div className="flex items-center justify-between text-muted-foreground"><span>{label}</span><span className="text-primary">{icon}</span></div><p className="mt-4 text-3xl font-extrabold">{value}</p></article> }
