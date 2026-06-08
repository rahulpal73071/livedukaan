"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { useQuery, useMutation } from "@tanstack/react-query"
import { productsApi, farmsApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/hooks/use-toast"
import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"

export default function NewProductPage() {
  const { user } = useAuthStore()
  const router = useRouter()
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [farmId, setFarmId] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const { register, handleSubmit, formState: { errors } } = useForm()

  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => productsApi.categories().then(r => r.data) })
  const { data: farms } = useQuery({ queryKey: ["farms"], queryFn: () => farmsApi.list().then(r => r.data), enabled: user?.role === "ADMIN" })

  const mutation = useMutation({
    mutationFn: (data: FormData) => productsApi.create(data),
    onSuccess: () => { toast({ title: "Product created!" } as any); router.push("/products") },
    onError: (err: any) => toast({ title: "Error", description: err.response?.data?.detail || "Failed to create product", variant: "destructive" })
  })

  const onSubmit = (data: any) => {
    const fd = new FormData()
    Object.entries(data).forEach(([k, v]) => fd.append(k, v as string))
    fd.set("category", categoryId)
    if (user?.role === "ADMIN") fd.set("farm", farmId)
    if (imageFile) fd.set("image", imageFile)
    mutation.mutate(fd)
  }

  const categoryList = categories?.results || categories || []
  const farmList = farms?.results || farms || []

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild><Link href="/products"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <h1 className="text-xl font-bold text-green-800">New Product</h1>
      </div>
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label>Product Name *</Label>
                <Input {...register("name", { required: "Required" })} placeholder="e.g. Hybrid Tomato Seed" className="mt-1" />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message as string}</p>}
              </div>

              <div>
                <Label>Category *</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    {categoryList.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {user?.role === "ADMIN" && (
                <div>
                  <Label>Farm *</Label>
                  <Select value={farmId} onValueChange={setFarmId}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Select farm" /></SelectTrigger>
                    <SelectContent>
                      {farmList.map((f: any) => <SelectItem key={f.id} value={f.id}>{f.farm_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label>Quantity *</Label>
                <Input type="number" step="0.01" {...register("quantity", { required: "Required" })} placeholder="0" className="mt-1" />
              </div>

              <div>
                <Label>Unit *</Label>
                <Input {...register("unit", { required: "Required" })} placeholder="kg, bags, pieces..." className="mt-1" />
              </div>

              <div>
                <Label>Market Rate (₹) *</Label>
                <Input type="number" step="0.01" {...register("market_rate", { required: "Required" })} placeholder="0.00" className="mt-1" />
              </div>

              <div>
                <Label>Actual Rate (₹) *</Label>
                <Input type="number" step="0.01" {...register("actual_rate", { required: "Required" })} placeholder="0.00" className="mt-1" />
              </div>

              <div>
                <Label>Low Stock Threshold</Label>
                <Input type="number" step="0.01" {...register("low_stock_threshold")} defaultValue="10" className="mt-1" />
              </div>

              <div>
                <Label>Product Image</Label>
                <Input type="file" accept="image/*" onChange={e => setImageFile(e.target.files?.[0] || null)} className="mt-1" />
              </div>

              <div className="sm:col-span-2">
                <Label>Description</Label>
                <Textarea {...register("description")} placeholder="Optional description..." className="mt-1" rows={3} />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" className="bg-green-700 hover:bg-green-800" disabled={mutation.isPending}>
                {mutation.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating...</> : "Create Product"}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
