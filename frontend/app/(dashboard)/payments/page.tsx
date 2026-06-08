"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { paymentsApi, ordersApi } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCurrency, formatDate } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { Plus, CreditCard } from "lucide-react"

export default function PaymentsPage() {
  const qc = useQueryClient()
  const [dlgOpen, setDlgOpen] = useState(false)
  const [form, setForm] = useState({ order: "", amount: "", method: "CASH", collection_date: new Date().toISOString().split("T")[0], notes: "" })

  const { data, isLoading } = useQuery({ queryKey: ["payments"], queryFn: () => paymentsApi.list().then(r => r.data) })
  const { data: ordersData } = useQuery({
    queryKey: ["orders-pending-payment"],
    queryFn: () => ordersApi.list({ payment_status: "PENDING" }).then(r => r.data),
    enabled: dlgOpen
  })
  const { data: partialOrders } = useQuery({
    queryKey: ["orders-partial"],
    queryFn: () => ordersApi.list({ payment_status: "PARTIAL" }).then(r => r.data),
    enabled: dlgOpen
  })

  const createMut = useMutation({
    mutationFn: (d: any) => paymentsApi.create(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payments"] }); qc.invalidateQueries({ queryKey: ["orders"] }); toast({ title: "Payment recorded!" } as any); setDlgOpen(false); setForm({ order: "", amount: "", method: "CASH", collection_date: new Date().toISOString().split("T")[0], notes: "" }) },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.detail || "Failed", variant: "destructive" })
  })

  const payments = data?.results || data || []
  const pendingOrders = [...(ordersData?.results || ordersData || []), ...(partialOrders?.results || partialOrders || [])]

  const methodBadge: any = { CASH: "default", UPI: "secondary", BANK_TRANSFER: "outline" }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-green-800">Payments</h1><p className="text-sm text-muted-foreground">{payments.length} records</p></div>
        <Button className="bg-green-700 hover:bg-green-800" onClick={() => setDlgOpen(true)}><Plus className="h-4 w-4 mr-2" />Record Payment</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Buyer</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Collected By</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 animate-pulse">Loading...</TableCell></TableRow>
              ) : payments.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground"><CreditCard className="h-8 w-8 mx-auto mb-2 text-gray-300" />No payments recorded</TableCell></TableRow>
              ) : payments.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.order_buyer}</TableCell>
                  <TableCell className="font-bold text-green-700">{formatCurrency(p.amount)}</TableCell>
                  <TableCell><Badge variant={methodBadge[p.method]}>{p.method.replace("_", " ")}</Badge></TableCell>
                  <TableCell className="text-sm">{p.collected_by_name || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.collection_date}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.notes || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record Payment</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Order (Pending / Partial Payment)</Label>
              <Select value={form.order} onValueChange={v => setForm(p => ({ ...p, order: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select order" /></SelectTrigger>
                <SelectContent>
                  {pendingOrders.map((o: any) => (
                    <SelectItem key={o.id} value={o.id}>{o.buyer_detail?.name} — {formatCurrency(o.total_amount)} [{o.payment_status}]</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Amount (₹)</Label><Input type="number" step="0.01" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} className="mt-1" placeholder="Enter amount" /></div>
            <div>
              <Label>Payment Method</Label>
              <Select value={form.method} onValueChange={v => setForm(p => ({ ...p, method: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="UPI">UPI</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Collection Date</Label><Input type="date" value={form.collection_date} onChange={e => setForm(p => ({ ...p, collection_date: e.target.value }))} className="mt-1" /></div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="mt-1" rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlgOpen(false)}>Cancel</Button>
            <Button className="bg-green-700 hover:bg-green-800" onClick={() => createMut.mutate(form)} disabled={!form.order || !form.amount || createMut.isPending}>{createMut.isPending ? "Saving..." : "Record Payment"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
