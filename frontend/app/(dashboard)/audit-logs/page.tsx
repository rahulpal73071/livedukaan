"use client"
import { useQuery } from "@tanstack/react-query"
import { coreApi } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { FileText } from "lucide-react"

export default function AuditLogsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["audit-logs"], queryFn: () => coreApi.auditLogs().then(r => r.data) })
  const logs = data?.results || data || []

  const actionColor: any = {
    APPROVE: "success", REJECT: "destructive", PROMOTE: "default",
    CONFIRM: "default", CANCEL: "destructive", COMPLETE: "success",
    ASSIGN: "secondary", RECORD: "default", RESTOCK: "secondary"
  }

  const getColor = (action: string) => {
    const key = Object.keys(actionColor).find(k => action.includes(k))
    return key ? actionColor[key] : "secondary"
  }

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold text-green-800">Audit Logs</h1><p className="text-sm text-muted-foreground">Complete activity trail</p></div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8 animate-pulse">Loading logs...</TableCell></TableRow>
              ) : logs.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground"><FileText className="h-8 w-8 mx-auto mb-2 text-gray-300" />No audit logs yet</TableCell></TableRow>
              ) : logs.map((l: any) => (
                <TableRow key={l.id}>
                  <TableCell className="text-sm font-medium">{l.user_name}</TableCell>
                  <TableCell><Badge variant={getColor(l.action)} className="text-xs">{l.action.replace(/_/g, " ")}</Badge></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{l.entity_type} {l.entity_id ? `#${l.entity_id.substring(0, 8)}` : ""}</TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">{l.notes || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(l.created_at).toLocaleString("en-IN")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
