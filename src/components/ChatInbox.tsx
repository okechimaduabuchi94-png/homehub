import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { MessageCircle } from "lucide-react"
import { supabase } from "@/lib/chantan-db"

type Row = { id: string; listing_id: string | null; created_at: string }
type ListingLabel = { id: string; title: string; neighborhood: string }

export default function ChatInbox({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[]>([])
  const [labels, setLabels] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    async function load() {
      const { data, error: loadError } = await supabase.from("conversations").select("id, listing_id, created_at").or(`user_one.eq.${userId},user_two.eq.${userId}`).order("created_at", { ascending: false })
      if (!active) return
      if (loadError) { setError(loadError.message); return }
      const conversations = (data || []) as Row[]; setRows(conversations)
      const ids = [...new Set(conversations.map(row => row.listing_id).filter((id): id is string => Boolean(id)))]
      if (ids.length) {
        const { data: homes } = await supabase.from("listings").select("id, title, neighborhood").in("id", ids)
        if (active) setLabels(Object.fromEntries(((homes || []) as ListingLabel[]).map(home => [home.id, `${home.title} · ${home.neighborhood}`])))
      }
    }
    void load(); return () => { active = false }
  }, [userId])
  return <section className="mt-7 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><MessageCircle size={18} /></span><div><h2 className="text-xl font-extrabold">Direct messages</h2><p className="text-sm text-muted-foreground">Private conversations with other HomeHubs members.</p></div></div>{error && <p className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}<div className="mt-4 grid gap-3 sm:grid-cols-2">{rows.map(row => <Link key={row.id} to={`/chat/${row.id}`} className="rounded-xl border border-border p-4 transition hover:-translate-y-0.5 hover:bg-muted"><p className="font-bold">{row.listing_id ? labels[row.listing_id] || "Property conversation" : "HomeHubs conversation"}</p><p className="mt-1 text-xs text-muted-foreground">Opened {new Date(row.created_at).toLocaleDateString()}</p><span className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-primary">Open chat <MessageCircle size={15} /></span></Link>)}{!rows.length && !error && <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">Your conversations will appear here. Open a property and choose “Chat with agent” to start one.</p>}</div></section>
}
