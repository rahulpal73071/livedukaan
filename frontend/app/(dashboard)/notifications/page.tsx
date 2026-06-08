"use client"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { coreApi } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatDate } from "@/lib/utils"
import { Bell, CheckCheck, Package, Truck, CreditCard, AlertTriangle, UserCheck } from "lucide-react"

const typeIcon: any = {
  NEW_ORDER: Package, DELIVERY_ASSIGNED: Truck, PAYMENT_PENDING: CreditCard,
  LOW_STOCK: AlertTriangle, USER_APPROVAL: UserCheck
}
const typeColor: any = {
  NEW_ORDER: "text-blue-600 bg-blue-50", DELIVERY_ASSIGNED: "text-green-600 bg-green-50",
  PAYMENT_PENDING: "text-amber-600 bg-amber-50", LOW_STOCK: "text-red-600 bg-red-50",
  USER_APPROVAL: "text-purple-600 bg-purple-50"
}

export default function NotificationsPage() {
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({ queryKey: ["notifications"], queryFn: () => coreApi.notifications().then(r => r.data) })

  const markReadMut = useMutation({
    mutationFn: (id: string) => coreApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] })
  })

  const markAllMut = useMutation({
    mutationFn: () => coreApi.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] })
  })

  const notifications = data?.results || data || []
  const unread = notifications.filter((n: any) => !n.is_read).length

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-green-800">Notifications</h1>
          {unread > 0 && <p className="text-sm text-muted-foreground">{unread} unread</p>}
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={() => markAllMut.mutate()} disabled={markAllMut.isPending}>
            <CheckCheck className="h-4 w-4 mr-2" />Mark all read
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <Card key={i} className="animate-pulse h-20" />)}</div>
      ) : notifications.length === 0 ? (
        <Card><CardContent className="py-12 text-center">
          <Bell className="h-12 w-12 text-gray-200 mx-auto mb-3" />
          <p className="text-muted-foreground">No notifications yet</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((n: any) => {
            const Icon = typeIcon[n.type] || Bell
            const colors = typeColor[n.type] || "text-gray-600 bg-gray-50"
            return (
              <Card key={n.id} className={`transition-all ${!n.is_read ? "border-green-200 bg-green-50/30" : ""}`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg flex-shrink-0 ${colors}`}><Icon className="h-4 w-4" /></div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm">{n.title}</p>
                          <p className="text-sm text-muted-foreground mt-0.5">{n.body}</p>
                          <p className="text-xs text-muted-foreground mt-1">{formatDate(n.created_at)}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {!n.is_read && <Badge className="bg-green-600 text-xs h-5">New</Badge>}
                          {!n.is_read && (
                            <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => markReadMut.mutate(n.id)}>✓</Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
