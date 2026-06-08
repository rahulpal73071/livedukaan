"use client"
import { useQuery } from "@tanstack/react-query"
import { coreApi } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCurrency } from "@/lib/utils"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from "recharts"
import { TrendingUp, Package, AlertTriangle, Users } from "lucide-react"

const COLORS = ["#16a34a", "#2563eb", "#d97706", "#dc2626", "#7c3aed", "#0891b2"]

export default function AnalyticsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["analytics"], queryFn: () => coreApi.analytics().then(r => r.data) })

  if (isLoading) return <div className="flex items-center justify-center h-64 animate-pulse text-muted-foreground">Loading analytics...</div>
  if (!data) return null

  const daily = [...(data.daily_sales || [])].reverse()
  const monthly = [...(data.monthly_sales || [])].reverse()

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-green-800">Analytics</h1><p className="text-sm text-muted-foreground">Sales performance and insights</p></div>

      {/* Daily Sales */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-4 w-4 text-green-600" />Daily Sales (Last 7 Days)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={daily}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={d => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${v}`} />
              <Tooltip formatter={(v: any) => [formatCurrency(v), "Sales"]} labelFormatter={l => new Date(l).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })} />
              <Bar dataKey="amount" fill="#16a34a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Monthly Sales */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue-600" />Monthly Sales (Last 6 Months)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${v}`} />
              <Tooltip formatter={(v: any) => [formatCurrency(v), "Sales"]} />
              <Line type="monotone" dataKey="amount" stroke="#2563eb" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Products */}
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Package className="h-4 w-4 text-green-600" />Top Products</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(data.top_products || []).map((p: any, i: number) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ backgroundColor: COLORS[i % COLORS.length] }}>{i + 1}</div>
                    <span className="text-sm font-medium">{p.product__name}</span>
                  </div>
                  <div className="text-right"><p className="text-sm font-bold text-green-700">{formatCurrency(p.total)}</p><p className="text-xs text-muted-foreground">{p.orders} orders</p></div>
                </div>
              ))}
              {(!data.top_products || data.top_products.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No data yet</p>}
            </div>
          </CardContent>
        </Card>

        {/* Top Buyers */}
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4 text-blue-600" />Top Buyers</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(data.top_buyers || []).map((b: any, i: number) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-7 w-7 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">{i + 1}</div>
                    <div><p className="text-sm font-medium">{b.buyer__name}</p><p className="text-xs text-muted-foreground">{b.buyer__phone}</p></div>
                  </div>
                  <div className="text-right"><p className="text-sm font-bold text-blue-700">{formatCurrency(b.total)}</p><p className="text-xs text-muted-foreground">{b.orders} orders</p></div>
                </div>
              ))}
              {(!data.top_buyers || data.top_buyers.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No data yet</p>}
            </div>
          </CardContent>
        </Card>

        {/* Sales by Farm */}
        {data.sales_by_farm && data.sales_by_farm.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Sales by Farm</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={data.sales_by_farm} dataKey="total" nameKey="farm__farm_name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {data.sales_by_farm.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => formatCurrency(v)} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Low Stock Products */}
        {data.low_stock_products && data.low_stock_products.length > 0 && (
          <Card className="border-amber-200 bg-amber-50">
            <CardHeader><CardTitle className="text-base flex items-center gap-2 text-amber-700"><AlertTriangle className="h-4 w-4" />Low Stock Alert ({data.low_stock_products.length})</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {data.low_stock_products.map((p: any, i: number) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <div><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.farm__farm_name}</p></div>
                    <div className="text-right"><p className="font-bold text-red-600">{p.quantity} {p.unit}</p><p className="text-xs text-muted-foreground">Min: {p.low_stock_threshold}</p></div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
