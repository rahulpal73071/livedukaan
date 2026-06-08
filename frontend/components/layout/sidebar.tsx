"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useAuthStore } from "@/store/auth"
import { cn } from "@/lib/utils"
import { LayoutDashboard, Package, ShoppingCart, Truck, CreditCard, BarChart2, Users, Settings, Building2, ShoppingBag, BookUser, FileText, Bell, Leaf } from "lucide-react"

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "MANAGER", "TEAM_MEMBER"] },
  { href: "/farms", label: "Farms", icon: Building2, roles: ["ADMIN", "MANAGER"] },
  { href: "/products", label: "Products", icon: Package, roles: ["ADMIN", "MANAGER", "TEAM_MEMBER"] },
  { href: "/orders", label: "Orders", icon: ShoppingCart, roles: ["ADMIN", "MANAGER", "TEAM_MEMBER"] },
  { href: "/buyers", label: "Buyers", icon: BookUser, roles: ["ADMIN", "MANAGER"] },
  { href: "/deliveries", label: "Deliveries", icon: Truck, roles: ["ADMIN", "MANAGER", "TEAM_MEMBER"] },
  { href: "/payments", label: "Payments", icon: CreditCard, roles: ["ADMIN", "MANAGER"] },
  { href: "/analytics", label: "Analytics", icon: BarChart2, roles: ["ADMIN", "MANAGER"] },
  { href: "/users", label: "Users", icon: Users, roles: ["ADMIN"] },
  { href: "/audit-logs", label: "Audit Logs", icon: FileText, roles: ["ADMIN"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"] },
]

export function Sidebar() {
  const pathname = usePathname()
  const { user } = useAuthStore()
  const role = user?.role || "TEAM_MEMBER"
  const filtered = navItems.filter(item => item.roles.includes(role))

  return (
    <div className="flex h-full flex-col bg-green-800 text-white w-64">
      <div className="flex items-center gap-2 px-6 py-5 border-b border-green-700">
        <div className="bg-green-400 rounded-lg p-1.5"><Leaf className="h-5 w-5 text-green-900" /></div>
        <div>
          <p className="font-bold text-sm">Live Dukaan</p>
          <p className="text-green-300 text-xs">Tiera & Cielo Agro</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {filtered.map(item => {
          const Icon = item.icon
          const active = pathname.startsWith(item.href)
          return (
            <Link key={item.href} href={item.href}
              className={cn("flex items-center gap-3 px-3 py-2 rounded-lg mb-0.5 text-sm transition-colors",
                active ? "bg-green-700 text-white" : "text-green-200 hover:bg-green-700/60 hover:text-white")}>
              <Icon className="h-4 w-4 flex-shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="px-3 py-4 border-t border-green-700">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-green-700/40">
          <div className="h-8 w-8 rounded-full bg-green-400 flex items-center justify-center text-green-900 font-bold text-xs">
            {user?.full_name?.charAt(0) || "U"}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{user?.full_name || user?.username}</p>
            <p className="text-xs text-green-300 capitalize">{role.toLowerCase().replace('_', ' ')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
