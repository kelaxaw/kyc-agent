import { Card, CardContent, CardHeader } from "@/components/ui/card"

export default function App() {
  return (
    <main className="min-h-svh bg-background px-6 py-12 text-foreground">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight">KYC Investigation</h1>
        <Card className="mt-8">
          <CardHeader>
            <h2 className="text-lg font-semibold">Case queue</h2>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Case intake is pending.</p>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
