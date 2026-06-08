"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { productsApi, farmsApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { formatCurrency } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"
import { Plus, Search, Package, AlertTriangle, RefreshCw } from "lucide-react"

export default function ProductsPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const isAdminOrManager = ["ADMIN", "MANAGER"].includes(user?.role || "")
  const [search, setSearch] = useState("")
  const [farmFilter, setFarmFilter] = useState("all")
  const [catFilter, setCatFilter] = useState("all")
  const [restockProduct, setRestockProduct] = useState<any>(null)
  const [restockQty, setRestockQty] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["products", search, farmFilter, catFilter],
    queryFn: () =>
      productsApi.list({
        search,
        farm: farmFilter === "all" ? undefined : farmFilter.replace("farm-", ""),
        category: catFilter === "all" ? undefined : catFilter.replace("cat-", ""),
      }).then(r => r.data)
  })
  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => productsApi.categories().then(r => r.data)
  })
  const { data: farms } = useQuery({
    queryKey: ["farms"],
    queryFn: () => farmsApi.list().then(r => r.data),
    enabled: user?.role === "ADMIN"
  })

  const restockMutation = useMutation({
    mutationFn: ({ id, qty }: { id: string; qty: number }) => productsApi.restock(id, { quantity: qty }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products"] })
      toast({ title: "Stock updated!", description: `Added ${restockQty} units.` } as any)
      setRestockProduct(null)
      setRestockQty("")
    },
    onError: () => toast({ title: "Error", description: "Restock failed.", variant: "destructive" })
  })

  const products = data?.results || data || []
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? ""

  const getImageSrc = (image: string) =>
    image.startsWith("http") ? image : `${apiBase}${image}`

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-green-800">Products</h1>
          <p className="text-sm text-muted-foreground">{products.length} products</p>
        </div>
        {isAdminOrManager && (
          <Button asChild className="bg-green-700 hover:bg-green-800">
            <Link href="/products/new"><Plus className="h-4 w-4 mr-2" />Add Product</Link>
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-full sm:w-[180px]"><SelectValue placeholder="All categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories?.results?.map((c: any) =>
              c.id != null && (
                <SelectItem key={c.id} value={`cat-${c.id}`}>{c.name}</SelectItem>
              )
            )}
          </SelectContent>
        </Select>
        {user?.role === "ADMIN" && (
          <Select value={farmFilter} onValueChange={setFarmFilter}>
            <SelectTrigger className="w-full sm:w-[180px]"><SelectValue placeholder="All farms" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Farms</SelectItem>
              {farms?.results?.map((f: any) =>
                f.id != null && (
                  <SelectItem key={f.id} value={`farm-${f.id}`}>{f.farm_name}</SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="pt-6 h-40 bg-gray-100 rounded" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((p: any) => (
            <Card key={p.id} className="hover:shadow-md transition-shadow overflow-hidden">
              {p.image ? (
                <img
                  src={getImageSrc(p.image)}
                  alt={p.name}
                  className="w-full h-40 object-cover"
                  onError={e => {
                    (e.target as HTMLImageElement).style.display = "none"
                  }}
                />
              ) : (
                <div className="w-full h-40 bg-green-50 flex items-center justify-center">
                  <Package className="h-12 w-12 text-green-200" />
                </div>
              )}
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between mb-1">
                  <h3 className="font-semibold text-sm leading-tight">{p.name}</h3>
                  {p.is_low_stock && (
                    <span title="Low stock" className="flex-shrink-0 ml-1">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-2">{p.category_name} · {p.farm_name}</p>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="text-lg font-bold text-green-700">
                      {formatCurrency(p.actual_rate)}
                      <span className="text-xs text-muted-foreground">/{p.unit}</span>
                    </p>
                    <p className="text-xs text-muted-foreground line-through">{formatCurrency(p.market_rate)}</p>
                  </div>
                  <Badge variant={p.quantity > 0 ? "success" : "destructive"} className="text-xs">
                    {p.quantity} {p.unit}
                  </Badge>
                </div>
                {isAdminOrManager && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full text-xs"
                    onClick={() => { setRestockProduct(p); setRestockQty("") }}
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />Restock
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
          {products.length === 0 && (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-3 text-gray-200" />
              <p>No products found</p>
            </div>
          )}
        </div>
      )}

      <Dialog open={!!restockProduct} onOpenChange={() => setRestockProduct(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Restock: {restockProduct?.name}</DialogTitle></DialogHeader>
          <div>
            <Label>Current Stock: <strong>{restockProduct?.quantity} {restockProduct?.unit}</strong></Label>
            <Label className="mt-4 block">Add Quantity ({restockProduct?.unit})</Label>
            <Input
              type="number"
              min="0.01"
              step="0.01"
              value={restockQty}
              onChange={e => setRestockQty(e.target.value)}
              placeholder="Enter quantity to add"
              className="mt-1"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRestockProduct(null)}>Cancel</Button>
            <Button
              className="bg-green-700 hover:bg-green-800"
              onClick={() => {
                if (!restockQty || Number(restockQty) <= 0) {
                  toast({ title: "Enter valid quantity", variant: "destructive" })
                  return
                }
                restockMutation.mutate({ id: restockProduct.id, qty: Number(restockQty) })
              }}
              disabled={restockMutation.isPending}
            >
              {restockMutation.isPending ? "Saving..." : "Confirm Restock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}