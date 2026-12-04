import { redirect } from "next/navigation";
import { EndpointForm } from "@/components/endpoints/endpoint-form";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/current-user";

export default async function NewEndpointPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <h1 className="font-display text-3xl text-teal-900">Add endpoint</h1>
        <p className="mt-1 text-teal-700">Header values are encrypted before they are stored.</p>
      </header>
      <Card>
        <EndpointForm mode="create" />
      </Card>
    </div>
  );
}
