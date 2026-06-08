import { Leaf, Clock } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function PendingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100">
      <div className="text-center max-w-md px-6">
        <div className="flex justify-center mb-6">
          <div className="bg-green-700 rounded-3xl p-5"><Leaf className="h-10 w-10 text-white" /></div>
        </div>
        <div className="flex justify-center mb-4">
          <div className="bg-yellow-100 rounded-full p-3"><Clock className="h-8 w-8 text-yellow-600" /></div>
        </div>
        <h1 className="text-2xl font-bold text-green-800 mb-2">Awaiting Approval</h1>
        <p className="text-muted-foreground mb-6">Your account is pending review by the admin. You will be notified once approved.</p>
        <Button asChild variant="outline"><Link href="/login">Back to Login</Link></Button>
      </div>
    </div>
  )
}
