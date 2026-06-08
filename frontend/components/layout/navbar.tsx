"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Bell, LogOut, Menu, X } from "lucide-react"
import { useAuthStore } from "@/store/auth"
import { Button } from "@/components/ui/button"
import { authApi, coreApi } from "@/lib/api"
import { toast } from "@/hooks/use-toast"

interface NavbarProps { onMenuToggle?: () => void }

export function Navbar({ onMenuToggle }: NavbarProps) {
  const { user, clearAuth, refreshToken } = useAuthStore() as any
  const router = useRouter()
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    coreApi.unreadCount().then(r => setUnreadCount(r.data.count)).catch(() => {})
    const interval = setInterval(() => {
      coreApi.unreadCount().then(r => setUnreadCount(r.data.count)).catch(() => {})
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const handleLogout = async () => {
    try {
      const rt = localStorage.getItem('refresh_token')
      if (rt) await authApi.logout(rt)
    } catch {}
    clearAuth()
    toast({ title: "Logged out", description: "See you next time!" })
    router.push("/login")
  }

  return (
    <header className="h-16 border-b bg-white flex items-center justify-between px-6 sticky top-0 z-40">
      <button onClick={onMenuToggle} className="md:hidden p-2 rounded-md hover:bg-gray-100">
        <Menu className="h-5 w-5" />
      </button>
      <div className="hidden md:block">
        <p className="text-sm text-muted-foreground">Welcome back, <span className="font-medium text-foreground">{user?.full_name || user?.username}</span></p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="relative" onClick={() => router.push('/notifications')}>
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
        <Button variant="ghost" size="icon" onClick={handleLogout} title="Logout">
          <LogOut className="h-5 w-5" />
        </Button>
      </div>
    </header>
  )
}
