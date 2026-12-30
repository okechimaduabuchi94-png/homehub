import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { Toaster as Sonner } from "@/components/ui/sonner"
import { Toaster } from "@/components/ui/toaster"
import { TooltipProvider } from "@/components/ui/tooltip"
import ScrollToTop from "./components/ScrollToTop"
import ProtectedRoute from "./components/ProtectedRoute"
import AdminRoute from "./components/AdminRoute"
import Index from "./pages/Index"
import AuthPage from "./pages/AuthPage"
import PropertyPage from "./pages/PropertyPage"
import Workspace from "./pages/Workspace"
import ChatPage from "./pages/ChatPage"
import AdminDashboard from "./pages/AdminDashboard"
import { useAuth } from "./contexts/AuthContext"
import NotFound from "./pages/NotFound"

const queryClient = new QueryClient()
function DashboardHome() {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen bg-background" />
  if (["admin", "owner", "super"].includes(String(user?.app_metadata?.role || ""))) return <Navigate to="/admin" replace />
  return <Navigate to={user?.user_metadata?.account_type === "agent" ? "/dashboard/agent" : "/dashboard/client"} replace />
}

const App = () => (
  <QueryClientProvider client={queryClient}><TooltipProvider><Toaster /><Sonner /><BrowserRouter><ScrollToTop /><Routes>
    <Route path="/" element={<Index />} />
    <Route path="/login" element={<AuthPage />} />
    <Route path="/signup" element={<AuthPage />} />
    <Route path="/property/:slug" element={<PropertyPage />} />
    <Route path="/dashboard" element={<ProtectedRoute><DashboardHome /></ProtectedRoute>} />
    <Route path="/dashboard/client" element={<ProtectedRoute accountType="client"><Workspace /></ProtectedRoute>} />
    <Route path="/dashboard/agent" element={<ProtectedRoute accountType="agent"><Workspace /></ProtectedRoute>} />
    <Route path="/chat/:id" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
    <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
    <Route path="*" element={<NotFound />} />
  </Routes></BrowserRouter></TooltipProvider></QueryClientProvider>
)
export default App
