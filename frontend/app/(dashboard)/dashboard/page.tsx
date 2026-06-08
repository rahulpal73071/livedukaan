"use client"
import { useQuery } from "@tanstack/react-query"
import { useAuthStore } from "@/store/auth"
import { coreApi } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatCurrency, formatDate } from "@/lib/utils"
import { Building2, Package, Users, ShoppingCart, Truck, CreditCard, TrendingUp, AlertCircle, UserCheck, Store } from "lucide-react"

function StatCard({ title, value, icon: Icon, color = "green", sub }: any) {
  const colors: any = {
    green: "bg-green-50 text-green-700", blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700", red: "bg-red-50 text-red-700",
    purple: "bg-purple-50 text-purple-700", teal: "bg-teal-50 text-teal-700"
  }
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="pt-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className={`p-3 rounded-lg ${colors[color]}`}><Icon className="h-5 w-5" /></div>
        </div>
      </CardContent>
    </Card>
  )
}

function statusBadge(status: string) {
  const map: any = {
    NEW: "secondary", CONFIRMED: "default", ASSIGNED: "default",
    IN_TRANSIT: "warning", DELIVERED: "success", COMPLETED: "success", CANCELLED: "destructive",
    PENDING: "warning", PARTIAL: "secondary", PAID: "success"
  }
  return <Badge variant={map[status] || "secondary"} className="text-xs">{status.replace('_', ' ')}</Badge>
}

export default function DashboardPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === "ADMIN"
  const isManager = user?.role === "MANAGER"

  const { data: adminData } = useQuery({ queryKey: ["admin-dashboard"], queryFn: () => coreApi.adminDashboard().then(r => r.data), enabled: isAdmin })
  const { data: managerData } = useQuery({ queryKey: ["manager-dashboard"], queryFn: () => coreApi.managerDashboard().then(r => r.data), enabled: isManager })

  const d = isAdmin ? adminData : managerData

  if (!d) return <div className="flex items-center justify-center h-64"><div className="animate-pulse text-muted-foreground">Loading dashboard...</div></div>

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-green-800">{isAdmin ? "Admin Dashboard" : `${d.farm_name} Dashboard`}</h1>
        <p className="text-muted-foreground text-sm">Live Dukaan — Tiera & Cielo Agro Private Limited</p>
      </div>

      {isAdmin && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            <StatCard title="Total Farms" value={d.total_farms} icon={Building2} color="green" />
            <StatCard title="Products" value={d.total_products} icon={Package} color="blue" />
            <StatCard title="Team Members" value={d.total_members} icon={Users} color="purple" />
            <StatCard title="Managers" value={d.total_managers} icon={UserCheck} color="teal" />
            <StatCard title="Pending Approvals" value={d.pending_users} icon={AlertCircle} color="red" />
            <StatCard title="Total Orders" value={d.total_orders} icon={ShoppingCart} color="blue" />
            <StatCard title="Total Buyers" value={d.total_buyers} icon={Store} color="amber" />
            <StatCard title="Total Sales" value={formatCurrency(d.total_sales)} icon={TrendingUp} color="green" />
            <StatCard title="Pending Deliveries" value={d.pending_deliveries} icon={Truck} color="amber" />
            <StatCard title="Pending Payments" value={d.pending_payments} icon={CreditCard} color="red" />
          </div>

          {d.recent_orders?.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Recent Orders</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b text-muted-foreground">
                      <th className="text-left pb-2 font-medium">Buyer</th>
                      <th className="text-left pb-2 font-medium">Product</th>
                      <th className="text-left pb-2 font-medium">Amount</th>
                      <th className="text-left pb-2 font-medium">Status</th>
                      <th className="text-left pb-2 font-medium">Payment</th>
                      <th className="text-left pb-2 font-medium">Date</th>
                    </tr></thead>
                    <tbody>
                      {d.recent_orders.map((o: any) => (
                        <tr key={o.id} className="border-b last:border-0 hover:bg-gray-50">
                          <td className="py-2">{o.buyer__name}</td>
                          <td className="py-2">{o.product__name}</td>
                          <td className="py-2 font-medium">{formatCurrency(o.total_amount)}</td>
                          <td className="py-2">{statusBadge(o.order_status)}</td>
                          <td className="py-2">{statusBadge(o.payment_status)}</td>
                          <td className="py-2 text-muted-foreground">{formatDate(o.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {isManager && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <StatCard title="Total Products" value={d.total_products} icon={Package} color="blue" />
          <StatCard title="Low Stock Products" value={d.low_stock_products} icon={AlertCircle} color="red" />
          <StatCard title="Farm Orders" value={d.farm_orders} icon={ShoppingCart} color="blue" />
          <StatCard title="Farm Sales" value={formatCurrency(d.farm_sales)} icon={TrendingUp} color="green" />
          <StatCard title="Pending Deliveries" value={d.pending_deliveries} icon={Truck} color="amber" />
          <StatCard title="Sales Status" value={d.sales_enabled ? "Active" : "Disabled"} icon={Store} color={d.sales_enabled ? "green" : "red"} />
        </div>
      )}

      {user?.role === "TEAM_MEMBER" && (
        <Card><CardContent className="pt-6 text-center py-12">
          <Package className="h-12 w-12 text-green-300 mx-auto mb-4" />
          <h3 className="font-semibold text-lg">Welcome, {user.full_name}!</h3>
          <p className="text-muted-foreground">Use the sidebar to browse products, create orders, and view your deliveries.</p>
        </CardContent></Card>
      )}
    </div>
  )
}
