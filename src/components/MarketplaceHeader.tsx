import { Link } from "react-router-dom"
import { ArrowRight, LogOut, MessageCircle, UserRound } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"

export default function MarketplaceHeader() {
  const { user, signOut } = useAuth()
  const role = String(user?.app_metadata?.role || "")
  const dashboard = ["admin", "owner", "super"].includes(role) ? "/admin" : user?.user_metadata?.account_type === "agent" ? "/dashboard/agent" : "/dashboard/client"
  return <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
    <div className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
      <Link to="/" className="flex items-center gap-2" aria-label="HomeHubs home"><img src="/assets/homehubs-logo.webp" alt="" className="h-11 w-11 object-contain" /><span><span className="block text-xl font-extrabold leading-tight tracking-tight">HomeHubs</span><span className="hidden text-xs text-muted-foreground sm:block">Find your place in Nigeria</span></span></Link>
      <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation"><a className="text-sm font-semibold text-foreground transition hover:text-primary" href="/#homes">Find a home</a><a className="text-sm font-semibold text-foreground transition hover:text-primary" href="/#how-it-works">How it works</a></nav>
      <div className="flex items-center gap-2">{user ? <><Link to="/dashboard" className="action-secondary min-h-11 px-3 sm:px-4"><MessageCircle size={17} /><span className="hidden sm:inline">My space</span></Link><Link to={dashboard} className="action-secondary min-h-11 px-3" aria-label="Open dashboard"><UserRound size={17} /></Link><button onClick={() => void signOut()} className="action-secondary min-h-11 px-3" aria-label="Sign out"><LogOut size={17} /></button></> : <><Link to="/login" className="hidden min-h-11 items-center px-3 text-sm font-semibold text-foreground sm:flex">Sign in</Link><Link to="/signup" className="action-primary min-h-11 px-4">Join <ArrowRight size={16} /></Link></>}</div>
    </div>
  </header>
}
