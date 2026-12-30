import { Navigate } from "react-router-dom"
import type { ReactNode } from "react"
import { useAuth } from "@/contexts/AuthContext"

type Props = { children: ReactNode; accountType?: "client" | "agent" }
export default function ProtectedRoute({ children, accountType }: Props) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen bg-background" aria-label="Loading account" />
  if (!user) return <Navigate to="/login" replace />
  const ownType = user.user_metadata?.account_type === "agent" ? "agent" : "client"
  if (accountType && accountType !== ownType) return <Navigate to={`/dashboard/${ownType}`} replace />
  return <>{children}</>
}
