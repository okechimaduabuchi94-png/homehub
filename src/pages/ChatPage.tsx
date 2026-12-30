import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Send } from "lucide-react"
import { supabase } from "@/lib/chantan-db"
import { useAuth } from "@/contexts/AuthContext"
import MarketplaceHeader from "@/components/MarketplaceHeader"

type Conversation = { id: string; listing_id: string | null; user_one: string; user_two: string }
type Message = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string }

export default function ChatPage() {
  const { id = "" } = useParams()
  const { user } = useAuth()
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!user || !id) return
    let active = true
    const load = async () => {
      const { data, error: loadError } = await supabase.from("conversations").select("id, listing_id, user_one, user_two").eq("id", id).maybeSingle()
      if (!active) return
      if (loadError || !data || (data.user_one !== user.id && data.user_two !== user.id)) { setError("This conversation is not available to your account."); return }
      setConversation(data as Conversation)
      const { data: rows, error: messageError } = await supabase.from("chat_messages").select("*").eq("conversation_id", id).order("created_at", { ascending: true })
      if (messageError) setError(messageError.message)
      if (active) setMessages((rows || []) as Message[])
    }
    void load()
    const channel = supabase.channel(`homehubs-chat-${id}-${crypto.randomUUID()}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${id}` }, payload => {
      const next = payload.new as Message
      setMessages(current => current.some(item => item.id === next.id) ? current : [...current, next])
    }).subscribe()
    return () => { active = false; void supabase.removeChannel(channel) }
  }, [id, user])

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }) }, [messages])

  async function send(event: FormEvent) {
    event.preventDefault()
    const body = draft.trim()
    if (!user || !conversation || !body) return
    setBusy(true); setError("")
    const row = { id: crypto.randomUUID(), conversation_id: conversation.id, sender_id: user.id, body }
    const { error: sendError } = await supabase.from("chat_messages").insert(row)
    if (sendError) setError(sendError.message)
    else { setMessages(current => current.some(item => item.id === row.id) ? current : [...current, { ...row, created_at: new Date().toISOString() }]); setDraft("") }
    setBusy(false)
  }

  return <div className="min-h-screen bg-background"><MarketplaceHeader /><main className="mx-auto max-w-4xl px-5 py-8 md:px-8"><Link to="/dashboard" className="inline-flex min-h-10 items-center gap-2 font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={16} /> Back to dashboard</Link><section className="mt-5 flex min-h-[70vh] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm"><header className="border-b border-border px-5 py-4"><p className="text-xs font-bold uppercase tracking-widest text-primary">HomeHubs direct chat</p><h1 className="mt-1 text-xl font-extrabold">Private conversation</h1></header><div className="flex-1 space-y-3 overflow-y-auto bg-background/60 p-4 sm:p-6">{error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{!messages.length && !error && <p className="py-12 text-center text-muted-foreground">Say hello to start the conversation.</p>}{messages.map(message => <div key={message.id} className={`flex ${message.sender_id === user?.id ? "justify-end" : "justify-start"}`}><article className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.sender_id === user?.id ? "bg-primary text-primary-foreground" : "border border-border bg-card"}`}><p className="whitespace-pre-wrap leading-6">{message.body}</p><time className={`mt-2 block text-right text-xs ${message.sender_id === user?.id ? "text-primary-foreground/75" : "text-muted-foreground"}`}>{new Date(message.created_at).toLocaleString()}</time></article></div>)}<div ref={bottom} /></div><form onSubmit={send} className="flex gap-3 border-t border-border p-4"><input className="field" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message…" aria-label="Message" maxLength={2000} /><button disabled={busy || !draft.trim() || !conversation} className="action-primary shrink-0 px-4" aria-label="Send message"><Send size={17} /><span className="hidden sm:inline">Send</span></button></form></section></main></div>
}
