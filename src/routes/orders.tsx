import { createFileRoute, Link } from "@tanstack/react-router";
import { StorefrontLayout } from "@/components/storefront-layout";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/orders")({ component: OrdersPage });

const statusColor: Record<string, string> = {
  pending: "bg-muted text-foreground",
  processing: "bg-accent/20 text-accent",
  shipped: "bg-primary/20 text-primary",
  delivered: "bg-success/20 text-success",
  cancelled: "bg-destructive/20 text-destructive",
};

function OrdersPage() {
  const { user } = useAuth();
  const { data: orders } = useQuery({
    enabled: !!user,
    queryKey: ["my-orders", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(product_name, quantity, unit_price)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  if (!user) {
    return (
      <StorefrontLayout>
        <div className="container mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="font-display text-3xl font-bold">Your orders</h1>
          <p className="mt-3 text-muted-foreground">Please sign in to view your orders.</p>
          <Button asChild className="mt-6"><Link to="/login">Sign in</Link></Button>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="container mx-auto px-4 py-10">
        <h1 className="font-display text-4xl font-bold">Your orders</h1>
        {orders && orders.length > 0 ? (
          <div className="mt-8 space-y-4">
            {orders.map((o: any) => (
              <div key={o.id} className="rounded-xl border border-border/60 bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase text-muted-foreground">Order #{o.id.slice(0, 8)}</p>
                    <p className="text-sm">{new Date(o.created_at).toLocaleString()}</p>
                  </div>
                  <Badge className={statusColor[o.status]}>{o.status}</Badge>
                  <p className="font-display text-lg font-semibold">{formatCurrency(o.total_amount)}</p>
                </div>
                <ul className="mt-3 divide-y divide-border/60 text-sm">
                  {o.order_items.map((it: any, i: number) => (
                    <li key={i} className="flex justify-between py-2">
                      <span>{it.product_name} × {it.quantity}</span>
                      <span className="text-muted-foreground">{formatCurrency(Number(it.unit_price) * it.quantity)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-10 rounded-xl border border-border/60 p-10 text-center text-muted-foreground">
            No orders yet.
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
