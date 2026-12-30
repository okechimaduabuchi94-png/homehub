import { useState, type FormEvent } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft, Home, KeyRound } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"

type AccountType = "client" | "agent"
export default function AuthPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, loading, signIn, signUp } = useAuth()
  const isSignup = location.pathname === "/signup"
  const [accountType, setAccountType] = useState<AccountType>("client")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  if (!loading && user) return <Navigate to={["admin", "owner", "super"].includes(String(user.app_metadata?.role || "")) ? "/admin" : user.user_metadata?.account_type === "agent" ? "/dashboard/agent" : "/dashboard/client"} replace />
  async function submit(event: FormEvent) {
    event.preventDefault()
    setError("")
    setPending(false)
    setBusy(true)
    try {
      const result = isSignup
        ? await signUp(name, email, password, accountType)
        : await signIn(email, password)
      if (!result.ok) setError(result.error || "Please try again.")
      else if (result.pending) setPending(true)
      else navigate(["admin", "owner", "super"].includes(String(user?.app_metadata?.role || "")) ? "/admin" : accountType === "agent" ? "/dashboard/agent" : "/dashboard/client", { replace: true })
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-background px-5 py-8">
      <div className="mx-auto max-w-6xl">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 font-bold text-foreground"><Home size={20} /> HomeHubs</Link>
        <div className="mt-8 grid overflow-hidden rounded-3xl border border-border bg-card shadow-lg md:grid-cols-[1fr_0.9fr]">
          <div className="relative hidden min-h-[650px] md:block">
            <img src="/assets/cedar-house-hero.webp" alt="Limestone home with a shaded porch" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(28,23,20,.75),transparent_70%)]" />
            <div className="absolute bottom-10 left-10 right-10 text-white"><p className="text-lg">A good home starts with a good connection.</p><h1 className="mt-2 text-4xl font-bold">Find your next front door.</h1></div>
          </div>
          <div className="flex items-center justify-center p-6 py-12 sm:p-10">
            <div className="w-full max-w-md">
              <Link to="/" className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground"><ArrowLeft size={17} /> Back to homes</Link>
              <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground"><KeyRound size={22} /></div>
              <h2 className="text-3xl font-extrabold">{isSignup ? "Join the neighborhood" : "Welcome back"}</h2>
              <p className="mt-2 text-muted-foreground">{isSignup ? "Create an account to save homes or share your listings." : "Sign in to pick up where you left off."}</p>
              {pending ? <div className="mt-6 rounded-xl border border-border bg-muted p-4 text-sm leading-6">Your account was created. If email confirmation is enabled, check your inbox. The site owner needs to connect a mail service for confirmation messages to arrive.</div> : (
                <form onSubmit={submit} className="mt-7 space-y-5">
                  {isSignup && <>
                    <div><label className="field-label" htmlFor="full-name">Full name</label><input id="full-name" className="field" autoComplete="name" value={name} onChange={e => setName(e.target.value)} required /></div>
                    <fieldset><legend className="field-label">I’m joining as</legend><div className="grid grid-cols-2 gap-3">{(["client", "agent"] as const).map(type => <button type="button" key={type} onClick={() => setAccountType(type)} className={`min-h-12 rounded-lg border px-4 font-semibold capitalize ${accountType === type ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}>{type}</button>)}</div></fieldset>
                  </>}
                  <div><label className="field-label" htmlFor="email">Email address</label><input id="email" className="field" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
                  <div><label className="field-label" htmlFor="password">Password</label><input id="password" className="field" type="password" autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} minLength={6} required /></div>
                  {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
                  <button className="action-primary w-full" disabled={busy}>{busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}</button>
                </form>
              )}
              <p className="mt-6 text-sm text-muted-foreground">{isSignup ? "Already have an account?" : "New to Key & Corner?"} <Link className="font-semibold text-primary underline-offset-4 hover:underline" to={isSignup ? "/login" : "/signup"}>{isSignup ? "Sign in" : "Create an account"}</Link></p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
