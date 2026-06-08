"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { authApi, farmsApi } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { CheckCircle, XCircle, TrendingUp, Clock } from "lucide-react"

const roleBadge: any = { ADMIN: "destructive", MANAGER: "default", TEAM_MEMBER: "secondary" }
const statusBadge: any = { APPROVED: "success", PENDING_APPROVAL: "warning", REJECTED: "destructive" }

export default function UsersPage() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState("all") // ← was ""
  const [roleFilter, setRoleFilter] = useState("all")     // ← was ""
  const [promoteDlg, setPromoteDlg] = useState<any>(null)
  const [farmId, setFarmId] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["users", statusFilter, roleFilter],
    queryFn: () => authApi.getUsers({
      status: statusFilter === "all" ? undefined : statusFilter, // ← was statusFilter || undefined
      role: roleFilter === "all" ? undefined : roleFilter,       // ← was roleFilter || undefined
    }).then(r => r.data)
  })
  const { data: farms } = useQuery({ queryKey: ["farms"], queryFn: () => farmsApi.list().then(r => r.data) })

  const approveMut = useMutation({
    mutationFn: (id: string) => authApi.approveUser(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast({ title: "User approved!" } as any) }
  })
  const rejectMut = useMutation({
    mutationFn: (id: string) => authApi.rejectUser(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast({ title: "User rejected" } as any) }
  })
  const promoteMut = useMutation({
    mutationFn: ({ userId, farmId }: any) => authApi.promoteUser(userId, farmId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast({ title: "User promoted to Manager!" } as any); setPromoteDlg(null) },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.error, variant: "destructive" })
  })

  const users = data?.results || data || []
  const pending = users.filter((u: any) => u.status === "PENDING_APPROVAL")
  const farmList = farms?.results || farms || []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-green-800">User Management</h1><p className="text-sm text-muted-foreground">{users.length} users</p></div>
      </div>

      {/* Pending Approvals Banner */}
      {pending.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3"><Clock className="h-4 w-4 text-amber-600" /><p className="font-semibold text-amber-700">{pending.length} users awaiting approval</p></div>
          <div className="space-y-2">
            {pending.map((u: any) => (
              <div key={u.id} className="flex items-center justify-between bg-white rounded-lg px-4 py-2 border border-amber-100">
                <div><p className="font-medium text-sm">{u.full_name}</p><p className="text-xs text-muted-foreground">{u.email} · {u.phone}</p></div>
                <div className="flex gap-2">
                  <Button size="sm" className="h-7 bg-green-600 hover:bg-green-700 text-xs" onClick={() => approveMut.mutate(u.id)} disabled={approveMut.isPending}><CheckCircle className="h-3 w-3 mr-1" />Approve</Button>
                  <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => rejectMut.mutate(u.id)} disabled={rejectMut.isPending}><XCircle className="h-3 w-3 mr-1" />Reject</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>       {/* ← was value="" */}
            <SelectItem value="APPROVED">Approved</SelectItem>
            <SelectItem value="PENDING_APPROVAL">Pending</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
          </SelectContent>
        </Select>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="All roles" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>          {/* ← was value="" */}
            <SelectItem value="ADMIN">Admin</SelectItem>
            <SelectItem value="MANAGER">Manager</SelectItem>
            <SelectItem value="TEAM_MEMBER">Team Member</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Farm</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 animate-pulse">Loading users...</TableCell></TableRow>
              ) : users.map((u: any) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center text-xs font-bold text-green-700">{u.full_name?.charAt(0) || "U"}</div>
                      <div><p className="font-medium text-sm">{u.full_name}</p><p className="text-xs text-muted-foreground">@{u.username}</p></div>
                    </div>
                  </TableCell>
                  <TableCell><div><p className="text-sm">{u.email}</p><p className="text-xs text-muted-foreground">{u.phone}</p></div></TableCell>
                  <TableCell><Badge variant={roleBadge[u.role]} className="text-xs">{u.role.replace("_", " ")}</Badge></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{u.farm_name || "—"}</TableCell>
                  <TableCell><Badge variant={statusBadge[u.status]} className="text-xs">{u.status.replace("_", " ")}</Badge></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(u.date_joined)}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {u.status === "PENDING_APPROVAL" && (
                        <>
                          <Button size="sm" className="h-7 px-2 text-xs bg-green-600 hover:bg-green-700" onClick={() => approveMut.mutate(u.id)}><CheckCircle className="h-3 w-3" /></Button>
                          <Button size="sm" variant="destructive" className="h-7 px-2 text-xs" onClick={() => rejectMut.mutate(u.id)}><XCircle className="h-3 w-3" /></Button>
                        </>
                      )}
                      {u.status === "APPROVED" && u.role === "TEAM_MEMBER" && (
                        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => { setPromoteDlg(u); setFarmId("") }}><TrendingUp className="h-3 w-3 mr-1" />Promote</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && users.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No users found</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!promoteDlg} onOpenChange={() => setPromoteDlg(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Promote to Manager — {promoteDlg?.full_name}</DialogTitle></DialogHeader>
          <div>
            <Label>Assign to Farm</Label>
            <Select value={farmId} onValueChange={setFarmId}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select farm" /></SelectTrigger>
              <SelectContent>
                {farmList.map((f: any) => (
                  f.id != null && (
                    <SelectItem key={f.id} value={String(f.id)}>{f.farm_name}</SelectItem> // ← added null guard + String()
                  )
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPromoteDlg(null)}>Cancel</Button>
            <Button className="bg-green-700 hover:bg-green-800" onClick={() => promoteMut.mutate({ userId: promoteDlg.id, farmId })} disabled={!farmId || promoteMut.isPending}>
              {promoteMut.isPending ? "Promoting..." : "Promote to Manager"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}