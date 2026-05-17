import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/format";
import { Package, ShoppingBag, DollarSign, AlertTriangle } from "lucide-react";

export function AdminDashboard() {
  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [{ count: productCount }, { count: orderCount }, { data: orders }, { data: lowStock }] = await Promise.all([
        supabase.from("products").select("*", { count: "exact", head: true }),
        supabase.from("orders").select("*", { count: "exact", head: true }),
        supabase.from("orders").select("total_amount, status, created_at"),
        supabase.from("products").select("id,name,stock").lt("stock", 10).order("stock").limit(5),
      ]);
      const totalSales = (orders ?? [])
        .filter((o) => o.status !== "cancelled")
        .reduce((s, o) => s + Number(o.total_amount), 0);
      const pending = (orders ?? []).filter((o) => o.status === "pending").length;
      return { productCount, orderCount, totalSales, pending, lowStock: lowStock ?? [] };
    },
  });

  const cards = [
    { label: "Products", value: stats?.productCount ?? 0, icon: Package },
    { label: "Total orders", value: stats?.orderCount ?? 0, icon: ShoppingBag },
    { label: "Revenue", value: formatCurrency(stats?.totalSales ?? 0), icon: DollarSign },
    { label: "Pending", value: stats?.pending ?? 0, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-border/60 gradient-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{c.label}</p>
              <c.icon className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border/60 bg-card p-6">
        <h2 className="font-display text-xl font-semibold">Low stock alerts</h2>
        {stats?.lowStock.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">All products are well-stocked.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border/60">
            {stats?.lowStock.map((p) => (
              <li key={p.id} className="flex justify-between py-2 text-sm">
                <span>{p.name}</span>
                <span className="font-semibold text-destructive">{p.stock} left</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
