"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { buyersApi } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCurrency, formatDate } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { Plus, Search, Phone, MapPin, Edit2 } from "lucide-react"

export default function BuyersPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState("")
  const [dlgOpen, setDlgOpen] = useState(false)
  const [editBuyer, setEditBuyer] = useState<any>(null)
  const [form, setForm] = useState({ name: "", phone: "", location: "", notes: "" })

  const { data, isLoading } = useQuery({
    queryKey: ["buyers", search],
    queryFn: () => buyersApi.list({ search }).then(r => r.data)
  })

  const createMut = useMutation({
    mutationFn: (d: any) => buyersApi.create(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["buyers"] }); toast({ title: "Buyer added!" } as any); setDlgOpen(false); setForm({ name: "", phone: "", location: "", notes: "" }) },
    onError: (e: any) => toast({ title: "Error", description: JSON.stringify(e.response?.data), variant: "destructive" })
  })

  const updateMut = useMutation({
    mutationFn: ({ id, d }: any) => buyersApi.update(id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["buyers"] }); toast({ title: "Buyer updated!" } as any); setEditBuyer(null) }
  })

  const buyers = data?.results || data || []

  const openEdit = (b: any) => { setEditBuyer(b); setForm({ name: b.name, phone: b.phone, location: b.location, notes: b.notes }) }

  const BuyerForm = ({ onSave, loading }: any) => (
    <div className="space-y-3">
      {[{ id: "name", label: "Full Name", type: "text" }, { id: "phone", label: "Phone Number", type: "tel" }, { id: "location", label: "Location / Address", type: "text" }].map(f => (
        <div key={f.id}>
          <Label>{f.label}</Label>
          <Input type={f.type} value={(form as any)[f.id]} onChange={e => setForm(p => ({ ...p, [f.id]: e.target.value }))} className="mt-1" />
        </div>
      ))}
      <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="mt-1" rows={2} /></div>
      <DialogFooter>
        <Button variant="outline" onClick={() => { setDlgOpen(false); setEditBuyer(null) }}>Cancel</Button>
        <Button className="bg-green-700 hover:bg-green-800" onClick={onSave} disabled={loading}>{loading ? "Saving..." : "Save"}</Button>
      </DialogFooter>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-green-800">Buyers</h1><p className="text-sm text-muted-foreground">{buyers.length} buyers</p></div>
        <Button className="bg-green-700 hover:bg-green-800" onClick={() => { setForm({ name: "", phone: "", location: "", notes: "" }); setDlgOpen(true) }}><Plus className="h-4 w-4 mr-2" />Add Buyer</Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search buyers by name or phone..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Total Orders</TableHead>
                <TableHead>Total Purchase</TableHead>
                <TableHead>Since</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 animate-pulse text-muted-foreground">Loading buyers...</TableCell></TableRow>
              ) : buyers.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No buyers found</TableCell></TableRow>
              ) : buyers.map((b: any) => (
                <TableRow key={b.id}>
                  <TableCell className="font-medium">{b.name}</TableCell>
                  <TableCell><div className="flex items-center gap-1 text-sm"><Phone className="h-3 w-3 text-muted-foreground" />{b.phone}</div></TableCell>
                  <TableCell><div className="flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3 w-3" /><span className="max-w-[140px] truncate">{b.location || "—"}</span></div></TableCell>
                  <TableCell className="text-center font-medium">{b.total_orders || 0}</TableCell>
                  <TableCell className="font-medium text-green-700">{formatCurrency(b.total_purchase_amount || 0)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDate(b.created_at)}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => openEdit(b)}><Edit2 className="h-3 w-3" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New Buyer</DialogTitle></DialogHeader>
          <BuyerForm onSave={() => createMut.mutate(form)} loading={createMut.isPending} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editBuyer} onOpenChange={() => setEditBuyer(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Buyer</DialogTitle></DialogHeader>
          <BuyerForm onSave={() => updateMut.mutate({ id: editBuyer.id, d: form })} loading={updateMut.isPending} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
