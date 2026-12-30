import { Navigate } from "react-router-dom"
import type { ReactNode } from "react"
import { useAuth } from "@/contexts/AuthContext"

export default function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen bg-background" aria-label="Loading account" />
  if (!user) return <Navigate to="/login" replace />
  const role = String(user.app_metadata?.role || "")
  if (!["admin", "owner", "super"].includes(role)) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}
