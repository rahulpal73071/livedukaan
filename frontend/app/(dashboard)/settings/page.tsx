"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { coreApi } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { toast } from "@/hooks/use-toast"
import { Settings, ToggleLeft, ToggleRight, ShieldAlert } from "lucide-react"

export default function SettingsPage() {
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({ queryKey: ["settings"], queryFn: () => coreApi.settings().then(r => r.data) })

  const updateMut = useMutation({
    mutationFn: ({ key, value }: any) => coreApi.updateSetting(key, value),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settings"] }); toast({ title: "Setting updated!" } as any) },
    onError: () => toast({ title: "Failed to update setting", variant: "destructive" })
  })

  const settings = Array.isArray(data) ? data : []
  const globalSales = settings.find((s: any) => s.key === "GLOBAL_SALES_ENABLED")
  const salesEnabled = globalSales?.value === "true"

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div><h1 className="text-2xl font-bold text-green-800">Global Settings</h1><p className="text-sm text-muted-foreground">Manage system-wide configuration</p></div>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-red-500" />Sales Control</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? <div className="animate-pulse h-16 bg-gray-100 rounded" /> : (
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <p className="font-semibold">Global Sales</p>
                <p className="text-sm text-muted-foreground">Disabling this stops ALL new orders across all farms</p>
                {!salesEnabled && (
                  <p className="text-sm text-red-600 font-medium mt-1">⚠ Sales are temporarily disabled by administration.</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={salesEnabled ? "success" : "destructive"}>{salesEnabled ? "Enabled" : "Disabled"}</Badge>
                <Button variant="outline" onClick={() => updateMut.mutate({ key: "GLOBAL_SALES_ENABLED", value: salesEnabled ? "false" : "true" })} disabled={updateMut.isPending}>
                  {salesEnabled ? <ToggleRight className="h-5 w-5 text-green-600" /> : <ToggleLeft className="h-5 w-5 text-red-500" />}
                  <span className="ml-2">{salesEnabled ? "Disable" : "Enable"} Sales</span>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Settings className="h-4 w-4" />All Settings</CardTitle></CardHeader>
        <CardContent>
          {settings.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">No settings configured</p>
          ) : (
            <div className="space-y-2">
              {settings.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div><p className="text-sm font-medium font-mono">{s.key}</p><p className="text-xs text-muted-foreground">Updated: {s.updated_at ? new Date(s.updated_at).toLocaleString("en-IN") : "—"}</p></div>
                  <Badge variant="outline" className="font-mono">{s.value}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
