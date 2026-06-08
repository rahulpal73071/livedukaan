"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { farmsApi, authApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/hooks/use-toast"
import { Plus, MapPin, Users, ToggleLeft, ToggleRight, Edit2, Trash2, UserCog } from "lucide-react"

export default function FarmsPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const isAdmin = user?.role === "ADMIN"
  const [editFarm, setEditFarm] = useState<any>(null)
  const [newFarmOpen, setNewFarmOpen] = useState(false)
  const [form, setForm] = useState({ farm_name: "", location: "", nearest_city: "", area: "" })
  const [managerDlg, setManagerDlg] = useState<any>(null)
  const [selectedManager, setSelectedManager] = useState("")

  const { data, isLoading } = useQuery({ queryKey: ["farms"], queryFn: () => farmsApi.list().then(r => r.data) })
  const { data: usersData } = useQuery({ queryKey: ["users-approved"], queryFn: () => authApi.getUsers({ status: "APPROVED", role: "TEAM_MEMBER" }).then(r => r.data), enabled: isAdmin })

  const createMut = useMutation({
    mutationFn: (d: any) => farmsApi.create(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["farms"] }); toast({ title: "Farm created!" } as any); setNewFarmOpen(false); setForm({ farm_name: "", location: "", nearest_city: "", area: "" }) },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.detail || "Failed", variant: "destructive" })
  })

  const updateMut = useMutation({
    mutationFn: ({ id, d }: any) => farmsApi.update(id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["farms"] }); toast({ title: "Farm updated!" } as any); setEditFarm(null) },
    onError: () => toast({ title: "Error updating farm", variant: "destructive" })
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => farmsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["farms"] }); toast({ title: "Farm deleted" } as any) }
  })

  const toggleMut = useMutation({
    mutationFn: (id: string) => farmsApi.toggleSales(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["farms"] })
  })

  const promoteMut = useMutation({
    mutationFn: ({ userId, farmId }: any) => authApi.promoteUser(userId, farmId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["farms"] }); toast({ title: "Manager assigned!" } as any); setManagerDlg(null) }
  })

  const farms = data?.results || data || []
  const teamMembers = usersData?.results || usersData || []

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-green-800">Farms</h1><p className="text-sm text-muted-foreground">{farms.length} farms</p></div>
        {isAdmin && <Button className="bg-green-700 hover:bg-green-800" onClick={() => setNewFarmOpen(true)}><Plus className="h-4 w-4 mr-2" />Add Farm</Button>}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{[...Array(3)].map((_, i) => <Card key={i} className="animate-pulse h-48" />)}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {farms.map((f: any) => (
            <Card key={f.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-base">{f.farm_name}</CardTitle>
                  <div className="flex gap-1">
                    <Badge variant={f.active_status ? "success" : "secondary"} className="text-xs">{f.active_status ? "Active" : "Inactive"}</Badge>
                    <Badge variant={f.sales_enabled ? "default" : "destructive"} className="text-xs">{f.sales_enabled ? "Sales ON" : "Sales OFF"}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5" /><span className="truncate">{f.location}</span></div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="h-3.5 w-3.5" /><span>{f.member_count} members · {f.area} acres</span></div>
                <div className="text-sm"><span className="text-muted-foreground">Manager: </span><span className="font-medium">{f.manager_detail?.full_name || "Not assigned"}</span></div>
                {isAdmin && (
                  <div className="flex gap-1 pt-1 flex-wrap">
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => { setEditFarm(f); setForm({ farm_name: f.farm_name, location: f.location, nearest_city: f.nearest_city, area: f.area }) }}><Edit2 className="h-3 w-3 mr-1" />Edit</Button>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setManagerDlg(f)}><UserCog className="h-3 w-3 mr-1" />Manager</Button>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => toggleMut.mutate(f.id)}>
                      {f.sales_enabled ? <ToggleRight className="h-3 w-3 mr-1 text-green-600" /> : <ToggleLeft className="h-3 w-3 mr-1 text-red-500" />}Sales
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-red-600" onClick={() => { if (confirm(`Delete ${f.farm_name}?`)) deleteMut.mutate(f.id) }}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          {farms.length === 0 && <div className="col-span-full text-center py-12 text-muted-foreground">No farms yet</div>}
        </div>
      )}

      {/* Create Farm Dialog */}
      <Dialog open={newFarmOpen} onOpenChange={setNewFarmOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New Farm</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {[{ id: "farm_name", label: "Farm Name" }, { id: "location", label: "Location" }, { id: "nearest_city", label: "Nearest City" }, { id: "area", label: "Area (acres)", type: "number" }].map(f => (
              <div key={f.id}>
                <Label>{f.label}</Label>
                <Input type={f.type || "text"} value={(form as any)[f.id]} onChange={e => setForm(p => ({ ...p, [f.id]: e.target.value }))} className="mt-1" />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewFarmOpen(false)}>Cancel</Button>
            <Button className="bg-green-700 hover:bg-green-800" onClick={() => createMut.mutate(form)} disabled={createMut.isPending}>{createMut.isPending ? "Creating..." : "Create Farm"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Farm Dialog */}
      <Dialog open={!!editFarm} onOpenChange={() => setEditFarm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Farm</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {[{ id: "farm_name", label: "Farm Name" }, { id: "location", label: "Location" }, { id: "nearest_city", label: "Nearest City" }, { id: "area", label: "Area (acres)", type: "number" }].map(f => (
              <div key={f.id}>
                <Label>{f.label}</Label>
                <Input type={f.type || "text"} value={(form as any)[f.id]} onChange={e => setForm(p => ({ ...p, [f.id]: e.target.value }))} className="mt-1" />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditFarm(null)}>Cancel</Button>
            <Button className="bg-green-700 hover:bg-green-800" onClick={() => updateMut.mutate({ id: editFarm.id, d: form })} disabled={updateMut.isPending}>{updateMut.isPending ? "Saving..." : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Manager Dialog */}
      <Dialog open={!!managerDlg} onOpenChange={() => setManagerDlg(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Assign Manager — {managerDlg?.farm_name}</DialogTitle></DialogHeader>
          <div>
            <Label>Select Team Member to Promote as Manager</Label>
            <Select value={selectedManager} onValueChange={setSelectedManager}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select user" /></SelectTrigger>
              <SelectContent>
                {teamMembers.map((u: any) => <SelectItem key={u.id} value={u.id}>{u.full_name} (@{u.username})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManagerDlg(null)}>Cancel</Button>
            <Button className="bg-green-700 hover:bg-green-800" onClick={() => promoteMut.mutate({ userId: selectedManager, farmId: managerDlg.id })} disabled={!selectedManager || promoteMut.isPending}>{promoteMut.isPending ? "Assigning..." : "Assign Manager"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
