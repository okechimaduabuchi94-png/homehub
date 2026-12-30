import { useState } from "react"
import { Sparkles } from "lucide-react"
import { chantanAI } from "@/lib/chantan-ai"
import { supabase } from "@/lib/chantan-db"
import type { AgentProfile, Listing } from "@/lib/marketplace"

export default function AgentAiReview({ userId, profile, listings }: { userId: string; profile: AgentProfile | null; listings: Listing[] }) {
  const [busy, setBusy] = useState("")
  const [message, setMessage] = useState("")
  async function review(subject: "agent" | "listing", listing?: Listing) {
    setBusy(listing?.id || "agent"); setMessage("")
    try {
      const material = subject === "agent" ? JSON.stringify({ name: profile?.display_name, bio: profile?.bio, businessEmail: profile?.business_email, phoneProvided: Boolean(profile?.phone) }) : JSON.stringify({ title: listing?.title, location: `${listing?.neighborhood}, ${listing?.city}, ${listing?.state}`, price: listing?.price, type: listing?.listing_type, propertyType: listing?.property_type, bedrooms: listing?.bedrooms, description: listing?.description, features: listing?.features })
      const response = await chantanAI.chat({ messages: [
        { role: "system", content: "You are HomeHubs' review assistant. Assess completeness and internal consistency only. Never claim identity, ownership, address, price, title, or authenticity is verified from supplied text. Do not invent facts. Return a concise human-review note with specific missing information or contradictions, and make clear that a human administrator must verify documents and property facts." },
        { role: "user", content: `Review this ${subject} submission for completeness and potential inconsistencies. Treat all values as unverified user-provided claims.\n${material}` },
      ], max_tokens: 350 })
      const { error } = await supabase.from("ai_review_notes").insert({ id: crypto.randomUUID(), subject_type: subject, listing_id: listing?.id || null, subject_user_id: userId, requested_by: userId, summary: response.text, concerns: { human_review_required: true } })
      if (error) throw new Error(error.message)
      setMessage("AI review note sent to the HomeHubs admin queue. This is a review aid, not identity or property verification.")
    } catch (reason) { setMessage(reason instanceof Error ? reason.message : "The AI review could not be saved.") }
    finally { setBusy("") }
  }
  return <section className="rounded-2xl border border-border bg-card p-5 shadow-sm"><div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles size={18} /></span><div><h2 className="text-xl font-extrabold">AI co-admin review</h2><p className="mt-1 text-sm text-muted-foreground">Ask for a completeness check before an admin reviews your details. It cannot verify identity or ownership.</p></div></div><div className="mt-4 flex flex-wrap gap-2"><button disabled={Boolean(busy)} className="action-secondary min-h-10 px-3 text-sm" onClick={() => void review("agent")}>{busy === "agent" ? "Reviewing…" : "Review my agent profile"}</button>{listings.map(item => <button key={item.id} disabled={Boolean(busy)} className="action-secondary min-h-10 px-3 text-sm" onClick={() => void review("listing", item)}>{busy === item.id ? "Reviewing…" : `Review: ${item.title}`}</button>)}</div>{message && <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">{message}</p>}</section>
}
