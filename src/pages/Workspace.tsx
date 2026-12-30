import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Building2, Check, Heart, LogOut, Mail, MapPin, Plus, Save, Trash2 } from "lucide-react"
import { supabase } from "@/lib/chantan-db"
import { useAuth } from "@/contexts/AuthContext"
import MarketplaceHeader from "@/components/MarketplaceHeader"
import MarketplacePlans from "@/components/MarketplacePlans"
import AgentAiReview from "@/components/AgentAiReview"
import ChatInbox from "@/components/ChatInbox"
import { formatPrice, type AgentProfile, type Listing } from "@/lib/marketplace"

type Inquiry = { id: string; listing_id: string; client_name: string; client_email: string; message: string; status: string; agent_id: string | null; created_at: string; listing?: { title: string; neighborhood: string } }
type SavedRow = { id: string; listing: Listing | null }

export default function Workspace() {
  const { user, signOut } = useAuth()
  const agentMode = user?.user_metadata?.account_type === "agent"
  const [listings, setListings] = useState<Listing[]>([])
  const [saved, setSaved] = useState<SavedRow[]>([])
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [profile, setProfile] = useState<AgentProfile | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [editing, setEditing] = useState<Listing | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState("")

  const refresh = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError("")
    if (agentMode) {
      const [listingResult, inquiryResult, profileResult] = await Promise.all([
        supabase.from("listings").select("*").order("created_at", { ascending: false }),
        supabase.from("inquiries").select("*, listing:listings(title, neighborhood)").order("created_at", { ascending: false }),
        supabase.from("agent_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      ])
      const firstError = listingResult.error || inquiryResult.error || profileResult.error
      if (firstError) setError(firstError.message)
      setListings((listingResult.data || []) as Listing[])
      setInquiries((inquiryResult.data || []) as Inquiry[])
      setProfile((profileResult.data as AgentProfile | null) || null)
    } else {
      const [savedResult, inquiryResult] = await Promise.all([
        supabase.from("saved_properties").select("id, listing:listings(*)").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("inquiries").select("*, listing:listings(title, neighborhood)").eq("client_id", user.id).order("created_at", { ascending: false }),
      ])
      const firstError = savedResult.error || inquiryResult.error
      if (firstError) setError(firstError.message)
      setSaved((savedResult.data || []) as unknown as SavedRow[])
      setInquiries((inquiryResult.data || []) as Inquiry[])
    }
    setLoading(false)
  }, [user, agentMode])

  useEffect(() => { void refresh() }, [refresh])

  async function removeSaved(id: string) {
    if (!user) return
    const { error: actionError } = await supabase.from("saved_properties").delete().eq("user_id", user.id).eq("listing_id", id)
    if (actionError) setError(actionError.message)
    else { setSaved(rows => rows.filter(row => row.listing?.id !== id)); setNotice("Home removed from your saved list.") }
  }

  async function claimInquiry(inquiry: Inquiry) {
    if (!user) return
    const { error: actionError } = await supabase.from("inquiries").update({ agent_id: user.id, status: "contacted" }).eq("id", inquiry.id).is("agent_id", null)
    if (actionError) setError(actionError.message)
    else { setNotice("Inquiry added to your agent inbox."); await refresh() }
  }

  async function claimListing(listing: Listing) {
    if (!user) return
    const name = profile?.display_name || String(user.user_metadata?.full_name || "Local agent")
    const { error: actionError } = await supabase.from("listings").update({ agent_id: user.id, agent_name: name }).eq("id", listing.id).is("agent_id", null)
    if (actionError) setError(actionError.message)
    else { setNotice("This listing is now in your portfolio."); await refresh() }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setBusy(true); setError(""); setNotice("")
    const form = new FormData(event.currentTarget)
    const { error: saveError } = await supabase.from("agent_profiles").upsert({
      user_id: user.id,
      display_name: String(form.get("display_name") || "").trim(),
      business_email: String(form.get("business_email") || "").trim() || null,
      phone: String(form.get("phone") || "").trim() || null,
      bio: String(form.get("bio") || "").trim(),
    })
    if (saveError) setError(saveError.message)
    else { setNotice("Agent profile saved."); await refresh() }
    setBusy(false)
  }

  async function saveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setBusy(true); setError(""); setNotice("")
    const form = new FormData(event.currentTarget)
    let imageUrl = editing?.image_url || "/assets/property-cedar-house.webp"
    const file = form.get("photo")
    try {
      if (file instanceof File && file.size > 0) {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
        const path = `listing-photos/${user.id}/${Date.now()}-${cleanName}`
        const { error: uploadError } = await supabase.storage.from("chantan-public").upload(path, file, { upsert: true })
        if (uploadError) throw new Error(uploadError.message)
        imageUrl = supabase.storage.from("chantan-public").getPublicUrl(path).data.publicUrl
      }
      const title = String(form.get("title") || "").trim()
      const payload = {
        agent_id: user.id,
        agent_name: profile?.display_name || String(user.user_metadata?.full_name || "Local agent"),
        title,
        address: String(form.get("address") || "").trim(),
        neighborhood: String(form.get("neighborhood") || "").trim(),
        city: String(form.get("city") || "Lagos").trim(),
        state: String(form.get("state") || "Lagos").trim(),
        postal_code: String(form.get("postal_code") || "").trim(),
        listing_type: String(form.get("listing_type") || "sale"),
        property_type: String(form.get("property_type") || "House"),
        price: Number(form.get("price")),
        bedrooms: Number(form.get("bedrooms")),
        bathrooms: Number(form.get("bathrooms")),
        square_feet: Number(form.get("square_feet")),
        description: String(form.get("description") || "").trim(),
        features: String(form.get("features") || "").split(",").map(value => value.trim()).filter(Boolean),
        image_url: imageUrl,
        status: "draft",
        review_status: "pending",
        latitude: String(form.get("latitude") || "").trim() ? Number(form.get("latitude")) : null,
        longitude: String(form.get("longitude") || "").trim() ? Number(form.get("longitude")) : null,
        is_demo: false,
      }
      const result = editing
        ? await supabase.from("listings").update(payload).eq("id", editing.id)
        : await supabase.from("listings").insert({ ...payload, slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${crypto.randomUUID().slice(0, 8)}` })
      if (result.error) throw new Error(result.error.message)
      setNotice(editing ? "Your listing has been updated." : "Your home is now listed.")
      setShowEditor(false); setEditing(null); await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The listing could not be saved.")
    } finally { setBusy(false) }
  }

  async function deleteListing(id: string) {
    const { error: deleteError } = await supabase.from("listings").delete().eq("id", id)
    if (deleteError) setError(deleteError.message)
    else { setListings(rows => rows.filter(row => row.id !== id)); setConfirmDelete(""); setNotice("Listing removed.") }
  }

  const displayName = String(user?.user_metadata?.full_name || (agentMode ? "Agent" : "Home seeker"))
  return <div className="min-h-screen bg-background"><MarketplaceHeader /><main className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-12">
    <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={16} /> Back to home search</Link>
    <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-semibold text-primary">{agentMode ? "Agent workspace" : "Client space"}</p><h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Good to see you, {displayName.split(" ")[0]}</h1><p className="mt-2 text-muted-foreground">{agentMode ? "Manage your homes and respond to people who reach out." : "Your saved homes and recent conversations, all together."}</p></div><button className="action-secondary" onClick={() => void signOut()}><LogOut size={17} /> Sign out</button></div>
    {error && <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
    {notice && <p className="mt-6 rounded-xl border border-success/40 bg-success/10 p-4 text-sm text-foreground">{notice}</p>}
    {loading ? <p className="py-16 text-center text-muted-foreground">Loading your space…</p> : agentMode ? <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
      <section className="space-y-8">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-2xl font-extrabold">My listings</h2><p className="mt-1 text-sm text-muted-foreground">Manage your active homes or claim an open starter listing.</p></div><button className="action-primary" onClick={() => { setEditing(null); setShowEditor(value => !value) }}><Plus size={17} /> Add a property</button></div>
          {showEditor && <ListingEditor editing={editing} busy={busy} onCancel={() => { setShowEditor(false); setEditing(null) }} onSubmit={saveListing} />}
          <div className="mt-6 space-y-4">{listings.map(home => <article key={home.id} className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:flex-row"><img src={home.image_url} alt={home.title} className="aspect-[4/3] w-full rounded-lg object-cover sm:w-36" /><div className="min-w-0 flex-1"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold capitalize">{home.status.replace("_", " ")}</span>{home.is_demo && <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold">Open starter listing</span>}</div><h3 className="mt-2 text-lg font-bold">{home.title}</h3><p className="mt-1 text-sm text-muted-foreground">{home.neighborhood} · {formatPrice(Number(home.price), home.listing_type)}</p><div className="mt-3 flex flex-wrap gap-2">{home.is_demo && !home.agent_id ? <button className="action-primary min-h-10 px-3 text-sm" onClick={() => void claimListing(home)}>Claim listing</button> : <><Link to={`/property/${home.slug}`} className="action-secondary min-h-10 px-3 text-sm">View</Link><button className="action-secondary min-h-10 px-3 text-sm" onClick={() => { setEditing(home); setShowEditor(true) }}>Edit</button><button className="action-secondary min-h-10 px-3 text-sm" onClick={() => setConfirmDelete(home.id)}><Trash2 size={15} /> Remove</button></>}</div>{confirmDelete === home.id && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-muted p-3 text-sm"><span>Remove this listing?</span><button className="font-bold text-destructive" onClick={() => void deleteListing(home.id)}>Yes, remove</button><button className="font-semibold" onClick={() => setConfirmDelete("")}>Keep it</button></div>}</div></article>)}{!listings.length && <p className="rounded-xl bg-muted p-6 text-muted-foreground">No homes listed yet. Add your first property to meet interested clients.</p>}</div>
        </div>
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><h2 className="text-2xl font-extrabold">Agent profile</h2><p className="mt-1 text-sm text-muted-foreground">This information appears beside your listings.</p><form onSubmit={saveProfile} className="mt-5 grid gap-4 sm:grid-cols-2"><div><label className="field-label" htmlFor="display_name">Display name</label><input className="field" id="display_name" name="display_name" defaultValue={profile?.display_name || displayName} required /></div><div><label className="field-label" htmlFor="business_email">Business email</label><input className="field" id="business_email" name="business_email" type="email" defaultValue={profile?.business_email || user?.email || ""} /></div><div><label className="field-label" htmlFor="phone">Phone</label><input className="field" id="phone" name="phone" type="tel" defaultValue={profile?.phone || ""} /></div><div className="sm:col-span-2"><label className="field-label" htmlFor="bio">Short introduction</label><textarea className="field min-h-24 py-3" id="bio" name="bio" defaultValue={profile?.bio || ""} /></div><button disabled={busy} className="action-primary sm:col-span-2 sm:w-fit"><Save size={17} /> Save profile</button></form></section>
      </section>
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><h2 className="text-2xl font-extrabold">Inquiries</h2><p className="mt-1 text-sm text-muted-foreground">Messages about your listings and open homes.</p><div className="mt-6 space-y-4">{inquiries.map(item => <article key={item.id} className="rounded-xl border border-border p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-bold">{item.client_name}</p><span className="text-xs font-bold capitalize text-primary">{item.status}</span></div><p className="mt-1 text-sm text-muted-foreground">{item.listing?.title || "Property inquiry"} · {item.listing?.neighborhood}</p><p className="mt-3 leading-6">{item.message}</p><a className="mt-3 inline-flex min-h-10 items-center gap-2 font-semibold text-primary" href={`mailto:${item.client_email}`}><Mail size={16} /> Reply to {item.client_email}</a>{!item.agent_id && <button className="action-secondary mt-2 min-h-10 w-full" onClick={() => void claimInquiry(item)}>Claim this inquiry</button>}</article>)}{!inquiries.length && <p className="rounded-xl bg-muted p-6 text-muted-foreground">No inquiries yet. They’ll appear here when clients reach out.</p>}</div></section>
      {user && <div className="lg:col-span-2"><AgentAiReview userId={user.id} profile={profile} listings={listings} /><div className="mt-6"><MarketplacePlans userId={user.id} listings={listings} /></div></div>}
      {user && <div className="lg:col-span-2"><AgentAiReview userId={user.id} profile={profile} listings={listings} /><div className="mt-6"><MarketplacePlans userId={user.id} listings={listings} /></div></div>}
    </div> : <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><div className="flex items-center gap-3"><Heart className="text-primary" /><div><h2 className="text-2xl font-extrabold">Saved homes</h2><p className="text-sm text-muted-foreground">Keep places you like together for easy comparison.</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2">{saved.map(row => row.listing && <article key={row.id} className="overflow-hidden rounded-xl border border-border"><Link to={`/property/${row.listing.slug}`}><img src={row.listing.image_url} alt={row.listing.title} className="aspect-[3/2] w-full object-cover" /></Link><div className="p-4"><p className="font-extrabold">{formatPrice(Number(row.listing.price), row.listing.listing_type)}</p><Link to={`/property/${row.listing.slug}`} className="mt-1 block font-bold">{row.listing.title}</Link><p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin size={14} />{row.listing.neighborhood}</p><button className="action-secondary mt-4 min-h-10 w-full text-sm" onClick={() => void removeSaved(row.listing!.id)}>Remove saved home</button></div></article>)}{!saved.length && <div className="rounded-xl bg-muted p-6 text-muted-foreground sm:col-span-2">Save homes you like to compare them here. <Link to="/#homes" className="ml-1 font-semibold text-primary">Browse homes</Link></div>}</div></section>
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><div className="flex items-center gap-3"><Mail className="text-primary" /><div><h2 className="text-2xl font-extrabold">Recent inquiries</h2><p className="text-sm text-muted-foreground">Messages you sent about a property.</p></div></div><div className="mt-6 space-y-4">{inquiries.map(item => <article key={item.id} className="rounded-xl border border-border p-4"><p className="font-bold">{item.listing?.title || "Property inquiry"}</p><p className="mt-1 text-sm text-muted-foreground">{item.listing?.neighborhood} · {new Date(item.created_at).toLocaleDateString()}</p><p className="mt-3 leading-6">{item.message}</p><p className="mt-3 text-xs font-bold capitalize text-primary">{item.status}</p></article>)}{!inquiries.length && <p className="rounded-xl bg-muted p-6 text-muted-foreground">Questions you send to agents will be saved here.</p>}</div><div className="mt-8 border-t border-border pt-5"><h3 className="font-bold">Account details</h3><p className="mt-2 text-sm text-muted-foreground">{user?.email}</p></div></section>
    </div>}
    {user && <ChatInbox userId={user.id} />}
  </main></div>
}

function ListingEditor({ editing, busy, onCancel, onSubmit }: { editing: Listing | null; busy: boolean; onCancel: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form onSubmit={onSubmit} className="mt-6 rounded-xl border border-border bg-background p-4 sm:p-5"><div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold">{editing ? "Edit property" : "Add a property"}</h3><button type="button" className="min-h-10 px-3 font-semibold text-muted-foreground" onClick={onCancel}>Cancel</button></div><div className="mt-4 grid gap-4 sm:grid-cols-2">
    <div><label className="field-label" htmlFor="title">Listing title</label><input className="field" id="title" name="title" defaultValue={editing?.title} required /></div>
    <div><label className="field-label" htmlFor="address">Street address</label><input className="field" id="address" name="address" defaultValue={editing?.address} required /></div>
    <div><label className="field-label" htmlFor="neighborhood">Neighborhood</label><input className="field" id="neighborhood" name="neighborhood" defaultValue={editing?.neighborhood} required /></div>
    <div><label className="field-label" htmlFor="city">City</label><input className="field" id="city" name="city" defaultValue={editing?.city || "Lagos"} required /></div>
    <div><label className="field-label" htmlFor="state">State</label><input className="field" id="state" name="state" defaultValue={editing?.state || "Lagos"} required /></div>
    <div><label className="field-label" htmlFor="postal_code">ZIP code</label><input className="field" id="postal_code" name="postal_code" defaultValue={editing?.postal_code} /></div>
    <div><label className="field-label" htmlFor="listing_type">Listing type</label><select className="field" id="listing_type" name="listing_type" defaultValue={editing?.listing_type || "sale"}><option value="sale">For sale</option><option value="rent">For rent</option></select></div>
    <div><label className="field-label" htmlFor="property_type">Property type</label><select className="field" id="property_type" name="property_type" defaultValue={editing?.property_type || "House"}><option>House</option><option>Apartment</option><option>Duplex</option><option>Loft</option><option>Townhome</option><option>Condo</option></select></div>
    <div><label className="field-label" htmlFor="price">Price (NGN)</label><input className="field" id="price" name="price" type="number" min="1" step="1" defaultValue={editing?.price} required /></div>
    <div><label className="field-label" htmlFor="bedrooms">Bedrooms</label><input className="field" id="bedrooms" name="bedrooms" type="number" min="0" defaultValue={editing?.bedrooms ?? 1} required /></div>
    <div><label className="field-label" htmlFor="bathrooms">Bathrooms</label><input className="field" id="bathrooms" name="bathrooms" type="number" min="0" step="0.5" defaultValue={editing?.bathrooms ?? 1} required /></div>
    <div><label className="field-label" htmlFor="square_feet">Floor area (sq ft)</label><input className="field" id="square_feet" name="square_feet" type="number" min="1" defaultValue={editing?.square_feet} required /></div>
    <div className="sm:col-span-2"><label className="field-label" htmlFor="description">Description</label><textarea className="field min-h-28 py-3" id="description" name="description" defaultValue={editing?.description} required /></div>
    <div className="sm:col-span-2"><label className="field-label" htmlFor="features">Features, separated by commas</label><input className="field" id="features" name="features" defaultValue={editing?.features.join(", ")} placeholder="Porch, updated kitchen, garden" /></div>
    <div><label className="field-label" htmlFor="latitude">Map latitude</label><input className="field" id="latitude" name="latitude" type="number" step="any" defaultValue={editing?.latitude ?? ""} placeholder="6.5244" /></div>
    <div><label className="field-label" htmlFor="longitude">Map longitude</label><input className="field" id="longitude" name="longitude" type="number" step="any" defaultValue={editing?.longitude ?? ""} placeholder="3.3792" /></div>
    <p className="sm:col-span-2 text-xs text-muted-foreground">Add map coordinates for a property pin. Listings are saved as drafts for admin review before they go live.</p>
    <div className="sm:col-span-2"><label className="field-label" htmlFor="photo">Listing photo</label><input className="field py-2" id="photo" name="photo" type="file" accept="image/*" /><p className="mt-1 text-xs text-muted-foreground">Choose a photo to upload or keep the current listing photo.</p></div>
    <button disabled={busy} className="action-primary sm:col-span-2 sm:w-fit"><Building2 size={17} />{busy ? "Saving…" : editing ? "Save changes" : "Publish listing"}</button>
  </div></form>
}
