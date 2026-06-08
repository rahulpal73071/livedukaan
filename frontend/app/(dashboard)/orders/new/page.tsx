"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { useQuery, useMutation } from "@tanstack/react-query"
import { ordersApi, productsApi, farmsApi, buyersApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/hooks/use-toast"
import { ArrowLeft, Loader2, User, Package } from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import Link from "next/link"

export default function NewOrderPage() {
  const { user } = useAuthStore()
  const router = useRouter()
  const [phone, setPhone] = useState("")
  const [buyerFound, setBuyerFound] = useState<any>(null)
  const [productId, setProductId] = useState("")
  const [farmId, setFarmId] = useState("")
  const [payStatus, setPayStatus] = useState("PENDING")
  const [qty, setQty] = useState(1)

  const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm()
  const amtPaid = watch("amount_paid", 0)

  // Fetch ALL products without any filter — let the frontend filter
  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => productsApi.list({}).then(r => r.data)
  })
  const { data: farms } = useQuery({
    queryKey: ["farms"],
    queryFn: () => farmsApi.list().then(r => r.data)
  })

  const productList: any[] = products?.results || (Array.isArray(products) ? products : [])
  const farmList: any[] = farms?.results || (Array.isArray(farms) ? farms : [])

  // Filter in frontend: only show products with stock > 0
  const availableProducts = productList.filter((p: any) => Number(p.quantity) > 0)

  const selectedProduct = productList.find((p: any) => String(p.id) === productId)
  const total = selectedProduct ? Number(selectedProduct.actual_rate) * qty : 0

  useEffect(() => {
    if (selectedProduct) setFarmId(String(selectedProduct.farm))
  }, [selectedProduct])

  useEffect(() => {
    const pd = Number(amtPaid)
    if (pd >= total && total > 0) setPayStatus("PAID")
    else if (pd > 0) setPayStatus("PARTIAL")
    else setPayStatus("PENDING")
  }, [amtPaid, total])

  const lookupPhone = async () => {
    if (phone.length < 5) return
    try {
      const res = await buyersApi.searchPhone(phone)
      const results = res.data.results
      if (results.length > 0) {
        setBuyerFound(results[0])
        setValue("buyer_name", results[0].name)
        toast({ title: `Buyer found: ${results[0].name}` } as any)
      } else {
        setBuyerFound(null)
        toast({ title: "New buyer", description: "Enter name to create" } as any)
      }
    } catch {}
  }

  const mutation = useMutation({
    mutationFn: (data: any) => ordersApi.create(data),
    onSuccess: () => { toast({ title: "Order created!" } as any); router.push("/orders") },
    onError: (e: any) => toast({ title: "Error", description: e.response?.data?.non_field_errors?.[0] || "Order failed", variant: "destructive" })
  })

  const onSubmit = (data: any) => {
    mutation.mutate({
      ...data,
      buyer_phone: phone,
      product: productId,
      farm: farmId,
      quantity: qty,
      payment_status: payStatus
    })
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/orders"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h1 className="text-xl font-bold text-green-800">New Order</h1>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

            {/* Buyer */}
            <div className="p-4 bg-green-50 rounded-lg">
              <h3 className="font-semibold text-sm text-green-800 mb-3 flex items-center gap-2">
                <User className="h-4 w-4" />Buyer Details
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Label>Phone Number *</Label>
                  <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter phone number" className="mt-1" />
                </div>
                <div className="flex items-end">
                  <Button type="button" variant="outline" className="w-full" onClick={lookupPhone}>Lookup</Button>
                </div>
              </div>
              {buyerFound && <p className="mt-2 text-sm text-green-700 font-medium">✓ Existing buyer: {buyerFound.name}</p>}
              <div className="mt-2">
                <Label>Buyer Name *</Label>
                <Input {...register("buyer_name")} placeholder="Full name" className="mt-1" />
              </div>
            </div>

            {/* Product */}
            <div>
              <Label>Product *</Label>
              {productsLoading ? (
                <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground p-2 border rounded">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading products...
                </div>
              ) : availableProducts.length === 0 ? (
                <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground p-2 border rounded">
                  <Package className="h-4 w-4" /> No products with available stock
                </div>
              ) : (
                <Select value={productId} onValueChange={setProductId}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder={`Select product (${availableProducts.length} available)`} /></SelectTrigger>
                  <SelectContent>
                    {availableProducts.map((p: any) => (
                      <SelectItem key={String(p.id)} value={String(p.id)}>
                        {p.name} — {p.quantity} {p.unit} @ {formatCurrency(p.actual_rate)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {selectedProduct && (
              <div className="p-3 bg-blue-50 rounded text-sm space-y-1">
                <p>Available: <strong>{selectedProduct.quantity} {selectedProduct.unit}</strong></p>
                <p>Rate: <strong>{formatCurrency(selectedProduct.actual_rate)}/{selectedProduct.unit}</strong></p>
                <p>Farm: <strong>{selectedProduct.farm_name}</strong></p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Quantity *</Label>
                <Input
                  type="number" min="0.01" step="0.01"
                  value={qty}
                  onChange={e => setQty(Number(e.target.value))}
                  max={selectedProduct?.quantity}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Total Amount</Label>
                <Input value={formatCurrency(total)} readOnly className="mt-1 bg-gray-50 font-bold text-green-700" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Amount Paid (₹)</Label>
                <Input type="number" min="0" step="0.01" max={total} {...register("amount_paid")} defaultValue="0" className="mt-1" />
              </div>
              <div>
                <Label>Payment Status</Label>
                <Input value={payStatus} readOnly className="mt-1 bg-gray-50 font-semibold" />
              </div>
            </div>

            <div>
              <Label>Delivery Location *</Label>
              <Textarea {...register("location", { required: "Required" })} placeholder="Full delivery address" className="mt-1" rows={2} />
              {errors.location && <p className="text-red-500 text-xs mt-1">{errors.location.message as string}</p>}
            </div>

            <div>
              <Label>Notes</Label>
              <Textarea {...register("notes")} placeholder="Any special instructions..." className="mt-1" rows={2} />
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="submit"
                className="bg-green-700 hover:bg-green-800"
                disabled={mutation.isPending || !productId || !phone}
              >
                {mutation.isPending
                  ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating...</>
                  : "Create Order"}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}