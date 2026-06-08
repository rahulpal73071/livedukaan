"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { ordersApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCurrency, formatDate } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { Plus, Search, Check, X, CheckCircle } from "lucide-react"

const statusColors: any = {
  NEW: "secondary", CONFIRMED: "default", ASSIGNED: "default",
  PICKED_UP: "secondary", IN_TRANSIT: "warning", DELIVERED: "success",
  COMPLETED: "success", CANCELLED: "destructive"
}
const payColors: any = { PENDING: "destructive", PARTIAL: "warning", PAID: "success" }

export default function OrdersPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all") // ← was ""
  const isAdminOrManager = ["ADMIN", "MANAGER"].includes(user?.role || "")

  const { data, isLoading } = useQuery({
    queryKey: ["orders", search, statusFilter],
    queryFn: () => ordersApi.list({
      search,
      order_status: statusFilter === "all" ? undefined : statusFilter, // ← was statusFilter || undefined
    }).then(r => r.data)
  })

  const confirm = useMutation({ mutationFn: (id: string) => ordersApi.confirm(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); toast({ title: "Order confirmed!" } as any) },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.error, variant: "destructive" }) })

  const cancel = useMutation({ mutationFn: (id: string) => ordersApi.cancel(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); toast({ title: "Order cancelled" } as any) },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.error, variant: "destructive" }) })

  const complete = useMutation({ mutationFn: (id: string) => ordersApi.complete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["orders"] }); toast({ title: "Order completed!" } as any) },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.error || e.response?.data?.warning, variant: "destructive" }) })

  const orders = data?.results || data || []

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div><h1 className="text-2xl font-bold text-green-800">Orders</h1><p className="text-sm text-muted-foreground">{orders.length} orders</p></div>
        <Button asChild className="bg-green-700 hover:bg-green-800">
          <Link href="/orders/new"><Plus className="h-4 w-4 mr-2" />New Order</Link>
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search buyer, product..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem> {/* ← was value="" */}
            {["NEW","CONFIRMED","ASSIGNED","PICKED_UP","IN_TRANSIT","DELIVERED","COMPLETED","CANCELLED"].map(s => (
              <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="p-8 text-center text-muted-foreground animate-pulse">Loading orders...</div> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Buyer</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Date</TableHead>
                  {isAdminOrManager && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o: any) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <div><p className="font-medium text-sm">{o.buyer_detail?.name}</p><p className="text-xs text-muted-foreground">{o.buyer_detail?.phone}</p></div>
                    </TableCell>
                    <TableCell className="text-sm">{o.product_detail?.name}</TableCell>
                    <TableCell className="text-sm">{o.quantity} {o.product_detail?.unit}</TableCell>
                    <TableCell className="font-medium text-sm">{formatCurrency(o.total_amount)}</TableCell>
                    <TableCell><Badge variant={statusColors[o.order_status]}>{o.order_status.replace('_', ' ')}</Badge></TableCell>
                    <TableCell><Badge variant={payColors[o.payment_status]}>{o.payment_status}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(o.created_at)}</TableCell>
                    {isAdminOrManager && (
                      <TableCell>
                        <div className="flex gap-1">
                          {o.order_status === "NEW" && (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-green-700" onClick={() => confirm.mutate(o.id)}><Check className="h-3 w-3" /></Button>
                          )}
                          {o.order_status === "DELIVERED" && o.payment_status === "PAID" && (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-blue-700" onClick={() => complete.mutate(o.id)}><CheckCircle className="h-3 w-3" /></Button>
                          )}
                          {!["COMPLETED","CANCELLED"].includes(o.order_status) && (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-red-700" onClick={() => cancel.mutate(o.id)}><X className="h-3 w-3" /></Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {orders.length === 0 && <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No orders found</TableCell></TableRow>}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}