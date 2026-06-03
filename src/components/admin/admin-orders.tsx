import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const statuses = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;

export function AdminOrders() {
  const qc = useQueryClient();
  const { data: orders } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(product_name, quantity, unit_price)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("orders").update({ status: status as typeof statuses[number] }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Status updated");
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
  };

  return (
    <div>
      <h2 className="mb-4 font-display text-2xl font-semibold">Orders</h2>
      <div className="space-y-3">
        {orders?.map((o: any) => (
          <div key={o.id} className="rounded-xl border border-border/60 bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase text-muted-foreground">#{o.id.slice(0, 8)}</p>
                <p className="text-sm">{new Date(o.created_at).toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">{o.shipping_name} · {o.shipping_phone} · {o.shipping_city}</p>
              </div>
              <p className="font-display text-lg font-semibold">{formatCurrency(o.total_amount)}</p>
              <Select value={o.status} onValueChange={(v) => updateStatus(o.id, v)}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>{statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <ul className="mt-3 divide-y divide-border/60 text-sm">
              {o.order_items.map((it: any, i: number) => (
                <li key={i} className="flex justify-between py-2">
                  <span>{it.product_name} × {it.quantity}</span>
                  <span className="text-muted-foreground">{formatCurrency(Number(it.unit_price) * it.quantity)}</span>
                </li>
              ))}
            </ul>
            {o.notes && <p className="mt-2 text-xs text-muted-foreground">Note: {o.notes}</p>}
            <p className="mt-2 text-xs text-muted-foreground">Address: {o.shipping_address}</p>
          </div>
        ))}
        {orders?.length === 0 && <p className="text-muted-foreground">No orders yet.</p>}
      </div>
    </div>
  );
}
