"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Leaf, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { authApi } from "@/lib/api"
import { toast } from "@/hooks/use-toast"

const schema = z.object({
  username: z.string().min(3, "Min 3 characters"),
  email: z.string().email("Valid email required"),
  first_name: z.string().min(1, "Required"),
  last_name: z.string().min(1, "Required"),
  phone: z.string().min(10, "Valid phone required"),
  password: z.string().min(8, "Min 8 characters"),
  password2: z.string()
}).refine(d => d.password === d.password2, { message: "Passwords must match", path: ["password2"] })
type FormData = z.infer<typeof schema>

export default function RegisterPage() {
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    setLoading(true)
    try {
      await authApi.register(data)
      toast({ title: "Registration submitted!", description: "Awaiting admin approval." } as any)
      router.push("/pending")
    } catch (err: any) {
      const msg = err.response?.data ? JSON.stringify(err.response.data) : "Registration failed"
      toast({ title: "Error", description: msg, variant: "destructive" })
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100 px-4 py-8">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-3">
            <div className="bg-green-700 rounded-2xl p-3"><Leaf className="h-7 w-7 text-white" /></div>
          </div>
          <CardTitle className="text-xl font-bold text-green-800">Create Account</CardTitle>
          <CardDescription>Your account will be reviewed by admin</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="first_name">First Name</Label>
                <Input id="first_name" {...register("first_name")} className="mt-1" />
                {errors.first_name && <p className="text-red-500 text-xs mt-1">{errors.first_name.message}</p>}
              </div>
              <div>
                <Label htmlFor="last_name">Last Name</Label>
                <Input id="last_name" {...register("last_name")} className="mt-1" />
                {errors.last_name && <p className="text-red-500 text-xs mt-1">{errors.last_name.message}</p>}
              </div>
            </div>
            {[
              { id: "username", label: "Username", type: "text" },
              { id: "email", label: "Email", type: "email" },
              { id: "phone", label: "Phone", type: "tel" },
              { id: "password", label: "Password", type: "password" },
              { id: "password2", label: "Confirm Password", type: "password" },
            ].map(f => (
              <div key={f.id}>
                <Label htmlFor={f.id}>{f.label}</Label>
                <Input id={f.id} type={f.type} {...register(f.id as any)} className="mt-1" />
                {errors[f.id as keyof FormData] && <p className="text-red-500 text-xs mt-1">{(errors[f.id as keyof FormData] as any)?.message}</p>}
              </div>
            ))}
            <Button type="submit" className="w-full bg-green-700 hover:bg-green-800 mt-2" disabled={loading}>
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Registering...</> : "Register"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already have an account? <Link href="/login" className="text-green-700 font-medium hover:underline">Sign In</Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
