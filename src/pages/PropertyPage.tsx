import { useEffect, useState, type FormEvent } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Bath, BedDouble, CalendarClock, Check, Heart, Mail, MapPin, MessageCircle, MessageSquareText, Ruler } from "lucide-react"
import { supabase } from "@/lib/chantan-db"
import { useAuth } from "@/contexts/AuthContext"
import { formatAddress, formatPrice, type AgentProfile, type Listing } from "@/lib/marketplace"
import MarketplaceHeader from "@/components/MarketplaceHeader"
import PropertyMap from "@/components/PropertyMap"

export default function PropertyPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [home, setHome] = useState<Listing | null>(null)
  const [agent, setAgent] = useState<AgentProfile | null>(null)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [booked, setBooked] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [viewing, setViewing] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      const { data, error: loadError } = await supabase.from("listings").select("*").eq("slug", slug).eq("status", "active").maybeSingle()
      if (!active) return
      if (loadError) setError(loadError.message)
      if (!data) { setHome(null); setLoading(false); return }
      const listing = data as Listing; setHome(listing)
      if (listing.agent_id) { const { data: profile } = await supabase.from("agent_profiles").select("*").eq("user_id", listing.agent_id).maybeSingle(); if (active && profile) setAgent(profile as AgentProfile) }
      if (user) { const { data: save } = await supabase.from("saved_properties").select("id").eq("user_id", user.id).eq("listing_id", listing.id).maybeSingle(); if (active) setSaved(!!save) }
      setLoading(false)
    }
    void load(); return () => { active = false }
  }, [slug, user])

  async function toggleSave() {
    if (!home) return
    if (!user) { navigate("/login"); return }
    const result = saved ? await supabase.from("saved_properties").delete().eq("user_id", user.id).eq("listing_id", home.id) : await supabase.from("saved_properties").insert({ user_id: user.id, listing_id: home.id })
    if (result.error) setError(result.error.message); else setSaved(!saved)
  }
  async function openChat() {
    if (!user || !home?.agent_id) { navigate("/login"); return }
    if (user.id === home.agent_id) { setError("This is your listing. A different HomeHubs account can message you here."); return }
    setError("")
    const pair = `and(user_one.eq.${user.id},user_two.eq.${home.agent_id}),and(user_one.eq.${home.agent_id},user_two.eq.${user.id})`
    const { data: existing } = await supabase.from("conversations").select("id").eq("listing_id", home.id).or(pair).maybeSingle()
    if (existing?.id) { navigate(`/chat/${existing.id}`); return }
    const { data, error: chatError } = await supabase.from("conversations").insert({ id: crypto.randomUUID(), listing_id: home.id, user_one: user.id, user_two: home.agent_id }).select("id").single()
    if (chatError || !data) setError(chatError?.message || "The conversation could not be opened."); else navigate(`/chat/${data.id}`)
  }
  async function sendInquiry(event: FormEvent) {
    event.preventDefault(); if (!home) return
    if (!user) { navigate("/login"); return }
    if (user.user_metadata?.account_type === "agent") { setError("Agent accounts manage listings and respond to inquiries. Sign in as a seeker to contact an agent."); return }
    setBusy(true); setError("")
    const { error: saveError } = await supabase.from("inquiries").insert({ client_id: user.id, agent_id: home.agent_id, listing_id: home.id, client_name: String(user.user_metadata?.full_name || "Home seeker"), client_email: user.email || "", message: message.trim() || `Hi, I’d like to know more about ${home.title}.`, viewing_requested: viewing })
    if (saveError) setError(saveError.message); else { setSent(true); setMessage("") }
    setBusy(false)
  }
  async function bookInspection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!home || !user) { navigate("/login"); return }
    const form = new FormData(event.currentTarget); const requestedAt = String(form.get("requested_at") || "")
    if (!requestedAt) { setError("Choose a date and time for your inspection request."); return }
    setBusy(true); setError("")
    const { error: bookingError } = await supabase.from("inspection_bookings").insert({ id: crypto.randomUUID(), listing_id: home.id, client_id: user.id, agent_id: home.agent_id, requested_at: new Date(requestedAt).toISOString(), note: String(form.get("note") || "").trim() })
    if (bookingError) setError(bookingError.message); else setBooked(true)
    setBusy(false)
  }

  if (loading) return <div className="min-h-screen bg-background"><MarketplaceHeader /><p className="py-24 text-center text-muted-foreground">Loading this home…</p></div>
  if (!home) return <div className="min-h-screen bg-background"><MarketplaceHeader /><main className="mx-auto max-w-3xl px-5 py-20 text-center"><h1 className="text-3xl font-bold">This listing isn’t available</h1><p className="mt-3 text-muted-foreground">It may have been removed or is no longer active.</p><Link to="/" className="action-primary mt-6">Back to home search</Link></main></div>
  const photos = [home.image_url, ...(home.slug === "cedar-house" ? ["/assets/cedar-house-living-room.webp"] : [])]
  const rawPhone = (agent?.phone || "").replace(/\D/g, "")
  const whatsAppPhone = rawPhone.startsWith("234") ? rawPhone : rawPhone.startsWith("0") ? `234${rawPhone.slice(1)}` : rawPhone
  const whatsappUrl = whatsAppPhone ? `https://wa.me/${whatsAppPhone}?text=${encodeURIComponent(`Hello, I requested an inspection for ${home.title}.`)}` : ""

  return <div className="min-h-screen bg-background"><MarketplaceHeader /><main className="mx-auto max-w-7xl px-5 py-7 md:px-8 md:py-10"><Link to="/#homes" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={17} /> Back to homes</Link>{error && <p className="mt-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
    <div className="mt-5 grid gap-4 lg:grid-cols-[1.5fr_.8fr]"><div className="grid gap-3 sm:grid-cols-2"><img src={photos[0]} alt={`${home.title} exterior in ${home.neighborhood}`} className="aspect-[4/3] h-full w-full rounded-2xl object-cover sm:row-span-2" />{photos.slice(1).map(photo => <img key={photo} src={photo} alt={`${home.title} interior`} className="aspect-[4/3] w-full rounded-2xl object-cover" />)}</div><aside className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"><div className="flex items-start justify-between gap-3"><div><span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">{home.listing_type === "rent" ? "FOR RENT" : "FOR SALE"}</span><p className="mt-4 text-3xl font-extrabold">{formatPrice(Number(home.price), home.listing_type)}</p></div><button onClick={() => void toggleSave()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border" aria-label={saved ? "Remove saved home" : "Save home"}><Heart size={19} className={saved ? "fill-primary text-primary" : ""} /></button></div><h1 className="mt-3 text-2xl font-extrabold">{home.title}</h1>{home.is_demo && <span className="mt-2 inline-flex rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">Sample listing</span>}<p className="mt-2 flex items-start gap-2 text-muted-foreground"><MapPin size={18} className="mt-0.5 shrink-0" />{formatAddress(home)}</p><div className="mt-6 grid grid-cols-3 gap-2 border-y border-border py-5 text-center"><div><BedDouble size={18} className="mx-auto text-primary" /><p className="mt-2 font-bold">{home.bedrooms} beds</p></div><div><Bath size={18} className="mx-auto text-primary" /><p className="mt-2 font-bold">{home.bathrooms} baths</p></div><div><Ruler size={18} className="mx-auto text-primary" /><p className="mt-2 font-bold">{Number(home.square_feet).toLocaleString()} sq ft</p></div></div><p className="mt-5 font-bold">{agent?.display_name || home.agent_name}</p><p className="text-sm text-muted-foreground">Listing agent · {agent?.verification_status === "verified" ? "Verified on HomeHubs" : "Profile not yet verified"}</p><button onClick={() => void openChat()} className="action-primary mt-4 w-full"><MessageCircle size={17} /> Chat with agent</button>{agent?.business_email && <a href={`mailto:${agent.business_email}`} className="action-secondary mt-3 w-full"><Mail size={17} /> Email agent</a>}</aside></div>
    <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_.72fr]"><section><h2 className="text-2xl font-extrabold">About this home</h2><p className="mt-4 max-w-3xl whitespace-pre-line leading-8 text-muted-foreground">{home.description}</p><h3 className="mt-8 text-xl font-bold">Home details</h3><p className="mt-3 text-muted-foreground">{home.property_type} · {home.neighborhood} · {home.postal_code || "Nigeria"}</p><div className="mt-5 flex flex-wrap gap-2">{home.features.map(feature => <span key={feature} className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium">{feature}</span>)}</div><h2 className="mt-10 text-2xl font-extrabold">Home location</h2><p className="mb-4 mt-2 text-sm text-muted-foreground">The pin uses the coordinates entered by the listing agent.</p><PropertyMap latitude={home.latitude} longitude={home.longitude} label={`${home.neighborhood}, ${home.city}`} />{agent?.bio && <div className="mt-8 rounded-2xl bg-accent p-6"><h3 className="text-lg font-bold">A note from {agent.display_name}</h3><p className="mt-2 leading-7 text-muted-foreground">{agent.bio}</p></div>}</section>
    <div className="space-y-6"><section className="rounded-2xl border border-border bg-card p-6 shadow-sm"><div className="flex items-center gap-2"><MessageSquareText size={20} className="text-primary" /><h2 className="text-xl font-extrabold">Ask about this home</h2></div>{sent ? <div className="mt-5 rounded-xl bg-accent p-5"><p className="flex items-center gap-2 font-bold"><Check size={18} /> Your inquiry is in your account.</p><Link to="/dashboard/client" className="mt-4 inline-block font-semibold text-primary">View my inquiries</Link></div> : <form className="mt-5 space-y-4" onSubmit={sendInquiry}><div><label className="field-label" htmlFor="message">Your message</label><textarea id="message" className="field min-h-28 py-3" placeholder={`Hi, I’d like to know more about ${home.title}.`} value={message} onChange={e => setMessage(e.target.value)} /></div><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={viewing} onChange={e => setViewing(e.target.checked)} /> I’d like to request a viewing</label><button disabled={busy} className="action-primary w-full">{busy ? "Sending…" : "Send inquiry"}</button><p className="text-xs leading-5 text-muted-foreground">Sign in as a seeker to send a private inquiry.</p></form>}</section>
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm"><div className="flex items-center gap-2"><CalendarClock size={20} className="text-primary" /><h2 className="text-xl font-extrabold">Book an inspection</h2></div>{booked ? <div className="mt-4 rounded-xl bg-accent p-4"><p className="font-bold">Inspection request saved.</p>{whatsappUrl ? <a href={whatsappUrl} target="_blank" rel="noreferrer" className="action-primary mt-3 min-h-10 w-full">Continue to WhatsApp</a> : <p className="mt-2 text-sm text-muted-foreground">The agent has not added a WhatsApp number yet. They can follow up in HomeHubs chat.</p>}</div> : <form onSubmit={bookInspection} className="mt-4 space-y-3"><div><label className="field-label" htmlFor="inspection-time">Preferred date and time</label><input className="field" id="inspection-time" name="requested_at" type="datetime-local" required /></div><div><label className="field-label" htmlFor="inspection-note">Note for the agent</label><textarea className="field min-h-20 py-3" id="inspection-note" name="note" placeholder="Anything the agent should know?" /></div><button disabled={busy} className="action-secondary w-full">Request inspection</button><p className="text-xs text-muted-foreground">Your request is saved first; WhatsApp is an optional follow-up.</p></form>}</section></div></div>
  </main></div>
}
