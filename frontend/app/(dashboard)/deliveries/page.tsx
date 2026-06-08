"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { deliveriesApi, ordersApi, authApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { Plus, Truck, ChevronRight } from "lucide-react"

const statusColors: any = { ASSIGNED: "secondary", PICKED_UP: "default", IN_TRANSIT: "warning", DELIVERED: "success" }
const nextStatus: any = { ASSIGNED: "PICKED_UP", PICKED_UP: "IN_TRANSIT", IN_TRANSIT: "DELIVERED" }

export default function DeliveriesPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const isAdminOrManager = ["ADMIN", "MANAGER"].includes(user?.role || "")
  const [assignDlg, setAssignDlg] = useState(false)
  const [statusDlg, setStatusDlg] = useState<any>(null)
  const [statusFilter, setStatusFilter] = useState("all")
  const [assignForm, setAssignForm] = useState({ order: "", assigned_to: "", vehicle_details: "", notes: "" })
  const [newStatus, setNewStatus] = useState("")
  const [statusNote, setStatusNote] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["deliveries", statusFilter],
    queryFn: () => deliveriesApi.list({ status: statusFilter === "all" ? undefined : statusFilter }).then(r => r.data)
  })

  const { data: confirmedOrders, isLoading: ordersLoading } = useQuery({
    queryKey: ["orders-confirmed"],
    queryFn: () => ordersApi.list({ order_status: "CONFIRMED" }).then(r => r.data),
    enabled: isAdminOrManager && assignDlg
  })

  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ["users-team"],
    queryFn: () => authApi.getUsers({ status: "APPROVED" }).then(r => r.data),
    enabled: isAdminOrManager && assignDlg
  })

  const assignMut = useMutation({
    mutationFn: (d: any) => deliveriesApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["deliveries"] })
      qc.invalidateQueries({ queryKey: ["orders"] })
      toast({ title: "Delivery assigned!" } as any)
      setAssignDlg(false)
      setAssignForm({ order: "", assigned_to: "", vehicle_details: "", notes: "" })
    },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.detail || "Failed", variant: "destructive" })
  })

  const updateStatusMut = useMutation({
    mutationFn: ({ id, status, notes }: any) => deliveriesApi.updateStatus(id, { status, notes }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["deliveries"] })
      toast({ title: "Status updated!" } as any)
      setStatusDlg(null)
    },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.error, variant: "destructive" })
  })

  const deliveries = data?.results || (Array.isArray(data) ? data : [])
  const orders = confirmedOrders?.results || (Array.isArray(confirmedOrders) ? confirmedOrders : [])
  const allMembers = members?.results || (Array.isArray(members) ? members : [])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-green-800">Deliveries</h1>
          <p className="text-sm text-muted-foreground">{deliveries.length} deliveries</p>
        </div>
        {isAdminOrManager && (
          <Button className="bg-green-700 hover:bg-green-800" onClick={() => setAssignDlg(true)}>
            <Plus className="h-4 w-4 mr-2" />Assign Delivery
          </Button>
        )}
      </div>

      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="w-[200px]"><SelectValue placeholder="All statuses" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Statuses</SelectItem>
          {["ASSIGNED", "PICKED_UP", "IN_TRANSIT", "DELIVERED"].map(s => (
            <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order / Buyer</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Delivery Person</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 animate-pulse">Loading...</TableCell></TableRow>
              ) : deliveries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    <Truck className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                    No deliveries found
                  </TableCell>
                </TableRow>
              ) : deliveries.map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm">{d.order_detail?.buyer_name}</p>
                      <p className="text-xs text-muted-foreground">{d.order_detail?.buyer_phone}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{d.order_detail?.product_name} × {d.order_detail?.quantity}</TableCell>
                  <TableCell className="text-sm font-medium">{d.assigned_to_detail?.full_name || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{d.vehicle_details || "—"}</TableCell>
                  <TableCell><Badge variant={statusColors[d.status]}>{d.status.replace("_", " ")}</Badge></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(d.created_at)}</TableCell>
                  <TableCell>
                    {d.status !== "DELIVERED" && (
                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => {
                        setStatusDlg(d)
                        setNewStatus(nextStatus[d.status] || "")
                        setStatusNote("")
                      }}>
                        <ChevronRight className="h-3 w-3 mr-1" />
                        {nextStatus[d.status]?.replace("_", " ") || "Update"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Assign Delivery Dialog */}
      <Dialog open={assignDlg} onOpenChange={setAssignDlg}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Assign Delivery</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Confirmed Order</Label>
              <Select value={assignForm.order} onValueChange={v => setAssignForm(p => ({ ...p, order: v }))}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={ordersLoading ? "Loading orders..." : "Select order"} />
                </SelectTrigger>
                <SelectContent>
                  {orders.filter((o: any) => o.id != null).map((o: any) => (
                    <SelectItem key={String(o.id)} value={String(o.id)}>
                      {o.buyer_detail?.name || o.buyer_name || "Unknown"} — {o.product_detail?.name || "Product"} × {o.quantity}
                    </SelectItem>
                  ))}
                  {!ordersLoading && orders.length === 0 && (
                    <div className="px-2 py-4 text-sm text-center text-muted-foreground">No confirmed orders available</div>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Delivery Person</Label>
              <Select value={assignForm.assigned_to} onValueChange={v => setAssignForm(p => ({ ...p, assigned_to: v }))}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={membersLoading ? "Loading members..." : "Select member"} />
                </SelectTrigger>
                <SelectContent>
                  {allMembers.filter((m: any) => m.id != null).map((m: any) => (
                    <SelectItem key={String(m.id)} value={String(m.id)}>
                      {m.full_name} ({m.role})
                    </SelectItem>
                  ))}
                  {!membersLoading && allMembers.length === 0 && (
                    <div className="px-2 py-4 text-sm text-center text-muted-foreground">No approved members found</div>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Vehicle Details (optional)</Label>
              <Input
                value={assignForm.vehicle_details}
                onChange={e => setAssignForm(p => ({ ...p, vehicle_details: e.target.value }))}
                placeholder="e.g. MH-12 AB 1234"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={assignForm.notes}
                onChange={e => setAssignForm(p => ({ ...p, notes: e.target.value }))}
                className="mt-1"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDlg(false)}>Cancel</Button>
            <Button
              className="bg-green-700 hover:bg-green-800"
              onClick={() => assignMut.mutate(assignForm)}
              disabled={!assignForm.order || !assignForm.assigned_to || assignMut.isPending}
            >
              {assignMut.isPending ? "Assigning..." : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog open={!!statusDlg} onOpenChange={() => setStatusDlg(null)}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Update Delivery Status</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>New Status</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["PICKED_UP", "IN_TRANSIT", "DELIVERED"].map(s => (
                    <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes (optional)</Label>
              <Textarea value={statusNote} onChange={e => setStatusNote(e.target.value)} className="mt-1" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDlg(null)}>Cancel</Button>
            <Button
              className="bg-green-700 hover:bg-green-800"
              onClick={() => updateStatusMut.mutate({ id: statusDlg.id, status: newStatus, notes: statusNote })}
              disabled={updateStatusMut.isPending}
            >
              {updateStatusMut.isPending ? "Updating..." : "Update Status"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}