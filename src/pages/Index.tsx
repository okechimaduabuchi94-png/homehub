import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRight, Bath, BedDouble, Heart, MapPin, Ruler, Search, SlidersHorizontal } from "lucide-react"
import { supabase } from "@/lib/chantan-db"
import { useAuth } from "@/contexts/AuthContext"
import { formatPrice, type Listing } from "@/lib/marketplace"
import MarketplaceHeader from "@/components/MarketplaceHeader"

export default function Index() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [listings, setListings] = useState<Listing[]>([])
  const [saved, setSaved] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState("all")
  const [maxPrice, setMaxPrice] = useState("")
  const [minBeds, setMinBeds] = useState("any")

  useEffect(() => {
    let active = true
    supabase.from("listings").select("*").eq("status", "active").order("created_at", { ascending: false }).then(({ data, error: fetchError }) => {
      if (!active) return
      if (fetchError) setError(fetchError.message)
      else setListings((data || []) as Listing[])
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!user) { setSaved([]); return }
    supabase.from("saved_properties").select("listing_id").eq("user_id", user.id).then(({ data }) => setSaved((data || []).map(row => row.listing_id)))
  }, [user])

  const results = useMemo(() => listings.filter(home => {
    const needle = query.trim().toLowerCase()
    const matchesText = !needle || [home.title, home.address, home.neighborhood, home.postal_code].some(text => text.toLowerCase().includes(needle))
    const matchesKind = kind === "all" || home.listing_type === kind
    const matchesPrice = !maxPrice || Number(home.price) <= Number(maxPrice)
    const matchesBeds = minBeds === "any" || home.bedrooms >= Number(minBeds)
    return matchesText && matchesKind && matchesPrice && matchesBeds
  }), [listings, query, kind, maxPrice, minBeds])

  async function toggleSaved(listing: Listing) {
    if (!user) { navigate("/login"); return }
    if (saved.includes(listing.id)) {
      const { error: saveError } = await supabase.from("saved_properties").delete().eq("user_id", user.id).eq("listing_id", listing.id)
      if (saveError) setError(saveError.message)
      else setSaved(ids => ids.filter(id => id !== listing.id))
    } else {
      const { error: saveError } = await supabase.from("saved_properties").insert({ user_id: user.id, listing_id: listing.id })
      if (saveError) setError(saveError.message)
      else setSaved(ids => [...ids, listing.id])
    }
  }

  return <div className="min-h-screen bg-background text-foreground">
    <MarketplaceHeader />
    <main>
      <section className="mx-auto grid max-w-7xl gap-8 px-5 pb-14 pt-8 md:grid-cols-[.95fr_1.05fr] md:items-center md:gap-10 md:px-8 md:pb-20 md:pt-12">
        <div className="order-2 md:order-1">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"><MapPin size={16} /> Nigeria’s homes, thoughtfully found</div>
          <h1 className="max-w-xl text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">A little more <span className="text-primary">home</span> in every search.</h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-muted-foreground">Compare homes, find the details that matter, and connect with the agent who knows the place.</p>
          <form onSubmit={e => { e.preventDefault(); document.getElementById("homes")?.scrollIntoView({ behavior: "smooth" }) }} className="mt-8 rounded-2xl border border-border bg-card p-4 shadow-md">
            <label className="field-label" htmlFor="hero-search">Where would you like to look?</label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} /><input id="hero-search" className="field pl-11" placeholder="Lagos, Abuja, Port Harcourt…" value={query} onChange={e => setQuery(e.target.value)} /></div>
              <button className="action-primary min-w-36"><Search size={17} /> Search homes</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[{ id: "all", label: "Buy or rent" }, { id: "sale", label: "For sale" }, { id: "rent", label: "For rent" }].map(option => <button key={option.id} type="button" onClick={() => setKind(option.id)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${kind === option.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`}>{option.label}</button>)}
            </div>
          </form>
          <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><Heart size={14} /></span> Save the homes you want to compare.</div>
        </div>
        <div className="order-1 relative min-h-[300px] overflow-hidden rounded-[2rem] md:order-2 md:min-h-[510px]">
          <img src="/assets/cedar-house-hero.webp" alt="Welcoming Nigerian family home surrounded by tropical greenery" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(28,23,20,.78),transparent)] p-6 pt-24 text-white sm:p-8 sm:pt-28"><p className="text-sm font-semibold">A place to begin</p><p className="mt-1 text-2xl font-bold">A welcoming front porch. Room to settle in.</p></div>
        </div>
      </section>

      <section id="homes" className="scroll-mt-20 border-y border-border bg-card/70">
        <div className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-sm font-semibold text-primary">The neighborhood board</p><h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Homes worth a closer look</h2><p className="mt-3 max-w-xl text-muted-foreground">Browse what’s available and find a place that feels like your next chapter.</p></div><p className="text-sm font-semibold text-muted-foreground">{results.length} {results.length === 1 ? "home" : "homes"} found</p></div>
          <div className="mt-8 grid gap-3 rounded-2xl border border-border bg-background p-4 md:grid-cols-[1fr_180px_180px_180px] md:items-end">
            <div><label className="field-label" htmlFor="filter-place"><span className="inline-flex items-center gap-2"><SlidersHorizontal size={15} /> Search area</span></label><input id="filter-place" className="field" placeholder="City, area, or street" value={query} onChange={e => setQuery(e.target.value)} /></div>
            <div><label className="field-label" htmlFor="filter-price">Max price</label><select id="filter-price" className="field" value={maxPrice} onChange={e => setMaxPrice(e.target.value)}><option value="">Any price</option><option value="10000000">₦10 million</option><option value="50000000">₦50 million</option><option value="100000000">₦100 million</option><option value="250000000">₦250 million</option><option value="500000000">₦500 million</option></select></div>
            <div><label className="field-label" htmlFor="filter-beds">Bedrooms</label><select id="filter-beds" className="field" value={minBeds} onChange={e => setMinBeds(e.target.value)}><option value="any">Any</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option></select></div>
            <button type="button" className="action-secondary" onClick={() => { setQuery(""); setKind("all"); setMaxPrice(""); setMinBeds("any") }}>Clear filters</button>
          </div>
          {error && <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
          {loading ? <p className="py-16 text-center text-muted-foreground">Finding available homes…</p> : results.length ? <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{results.map(home => <article key={home.id} className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md">
            <div className="relative"><Link to={`/property/${home.slug}`} aria-label={`View ${home.title}`}><img src={home.image_url} alt={`${home.title}, ${home.neighborhood}`} className="aspect-[3/2] w-full object-cover transition duration-300 group-hover:scale-[1.02]" /></Link><span className="absolute left-4 top-4 rounded-full bg-card px-3 py-1.5 text-xs font-bold text-card-foreground">{home.listing_type === "rent" ? "FOR RENT" : "FOR SALE"}</span><button onClick={() => void toggleSaved(home)} className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-card text-foreground shadow-sm" aria-label={saved.includes(home.id) ? "Remove saved home" : "Save home"}><Heart size={19} className={saved.includes(home.id) ? "fill-primary text-primary" : ""} /></button></div>
            <div className="p-5"><p className="text-xl font-extrabold">{formatPrice(Number(home.price), home.listing_type)}</p><Link to={`/property/${home.slug}`} className="mt-1 block text-lg font-bold hover:text-primary">{home.title}</Link><p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin size={15} /> {home.neighborhood}, {home.city}</p><div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-4 text-sm text-muted-foreground"><span className="inline-flex items-center gap-1.5"><BedDouble size={16} />{home.bedrooms} beds</span><span className="inline-flex items-center gap-1.5"><Bath size={16} />{home.bathrooms} baths</span><span className="inline-flex items-center gap-1.5"><Ruler size={16} />{Number(home.square_feet).toLocaleString()} sq ft</span></div><Link to={`/property/${home.slug}`} className="mt-5 inline-flex min-h-11 items-center gap-2 font-bold text-primary">View home <ArrowRight size={16} /></Link></div>
          </article>)}</div> : <div className="mt-8 rounded-2xl border border-dashed border-border bg-background px-6 py-16 text-center"><h3 className="text-xl font-bold">No homes match those filters</h3><p className="mt-2 text-muted-foreground">Try a wider area or clear a filter to see more listings.</p><button className="action-secondary mt-5" onClick={() => { setQuery(""); setKind("all"); setMaxPrice(""); setMinBeds("any") }}>Show all homes</button></div>}
        </div>
      </section>
      <section id="how-it-works" className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-2 md:items-center md:px-8 md:py-24"><div><p className="text-sm font-semibold text-primary">A better way to begin</p><h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">Find the home. Meet the person who can help.</h2></div><div className="rounded-2xl bg-accent p-7 sm:p-9"><p className="text-lg leading-8 text-accent-foreground">Keep your favorite places together, ask questions about a listing, and request a viewing through the agent representing it.</p><Link to={user ? "/dashboard" : "/signup"} className="action-primary mt-6">{user ? "Open my space" : "Create your account"}<ArrowRight size={17} /></Link></div></section>
    </main>
    <footer className="border-t border-border bg-secondary/60"><div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-8"><span className="font-bold text-foreground">HomeHubs</span><span>A trusted starting point for finding your next place in Nigeria.</span><Link to="/signup" className="font-semibold text-primary">List a home <ArrowRight className="ml-1 inline" size={15} /></Link></div></footer>
  </div>
}
