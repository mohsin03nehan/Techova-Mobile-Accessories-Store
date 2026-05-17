import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { StorefrontLayout } from "@/components/storefront-layout";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/format";
import { toast } from "sonner";
import { z } from "zod";

type CheckoutSearch = { product?: string; qty?: number };

export const Route = createFileRoute("/checkout")({
  validateSearch: (s: Record<string, unknown>): CheckoutSearch => ({
    product: typeof s.product === "string" ? s.product : undefined,
    qty: typeof s.qty === "number" && s.qty > 0
      ? Math.floor(s.qty)
      : typeof s.qty === "string" && Number(s.qty) > 0
        ? Math.floor(Number(s.qty))
        : 1,
  }),
  component: Checkout,
});

const schema = z.object({
  shipping_name: z.string().trim().min(2).max(100),
  shipping_phone: z.string().trim().min(6).max(20),
  shipping_address: z.string().trim().min(5).max(300),
  shipping_city: z.string().trim().min(2).max(80),
  notes: z.string().trim().max(500).optional(),
});

function Checkout() {
  const { items, total, clear } = useCart();
  const { user } = useAuth();
  const { product: productSlug, qty = 1 } = Route.useSearch();
  const navigate = useNavigate();
  const [form, setForm] = useState({ shipping_name: "", shipping_phone: "", shipping_address: "", shipping_city: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(false);

  const { data: directProduct, isLoading: productLoading } = useQuery({
    enabled: !!productSlug,
    queryKey: ["checkout-product", productSlug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id,name,slug,price,image_url,stock")
        .eq("slug", productSlug)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data ? { ...data, price: Number(data.price) } : null;
    },
  });

  const checkoutItems = directProduct
    ? [{ id: directProduct.id, product_id: directProduct.id, quantity: qty, product: directProduct }]
    : items;
  const checkoutTotal = directProduct ? directProduct.price * qty : total;
  const isDirectCheckout = !!productSlug;

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("full_name, phone, address, city").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        if (data) setForm((f) => ({
          ...f,
          shipping_name: data.full_name ?? "",
          shipping_phone: data.phone ?? "",
          shipping_address: data.address ?? "",
          shipping_city: data.city ?? "",
        }));
      });
  }, [user]);

  if (!user && !isDirectCheckout) {
    return (
      <StorefrontLayout>
        <div className="container mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="font-display text-3xl font-bold">Checkout</h1>
          <p className="mt-3 text-muted-foreground">Please sign in to continue.</p>
          <Button asChild className="mt-6"><Link to="/login">Sign in</Link></Button>
        </div>
      </StorefrontLayout>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (productSlug && productLoading) { toast.error("Product is still loading"); return; }
    if (productSlug && !directProduct) { toast.error("Selected product was not found"); return; }
    if (checkoutItems.length === 0) { toast.error("Please choose a product first"); return; }
    const parsed = schema.safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }

    setSubmitting(true);
    const { data: order, error } = await supabase.from("orders").insert({
      user_id: user?.id ?? null,
      total_amount: checkoutTotal,
      shipping_name: parsed.data.shipping_name,
      shipping_phone: parsed.data.shipping_phone,
      shipping_address: parsed.data.shipping_address,
      shipping_city: parsed.data.shipping_city,
      notes: parsed.data.notes || null,
      payment_method: "cod",
    }).select().single();

    if (error || !order) { setSubmitting(false); toast.error(error?.message ?? "Failed to place order"); return; }

    const orderItems = checkoutItems.map((i) => ({
      order_id: order.id,
      product_id: i.product_id,
      product_name: i.product.name,
      unit_price: i.product.price,
      quantity: i.quantity,
    }));
    const { error: oiErr } = await supabase.from("order_items").insert(orderItems);
    if (oiErr) { setSubmitting(false); toast.error(oiErr.message); return; }

    // Decrement stock (best-effort, RLS would prevent it for customers; we skip — admin updates inventory)
    if (!directProduct && user) await clear();
    setSubmitting(false);
    toast.success("Order placed! We'll deliver and collect cash.");
    if (user) navigate({ to: "/orders" });
    else setPlaced(true);
  };

  if (placed) {
    return (
      <StorefrontLayout>
        <div className="container mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="font-display text-3xl font-bold">Order placed</h1>
          <p className="mt-3 text-muted-foreground">Thank you. We'll contact you for cash on delivery.</p>
          <Button asChild className="mt-6"><Link to="/products">Continue shopping</Link></Button>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="container mx-auto px-4 py-10">
        <h1 className="font-display text-4xl font-bold">Checkout</h1>
        <p className="mt-2 text-muted-foreground">Cash on delivery — no card needed.</p>

        <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-6">
            <h2 className="font-display text-xl font-semibold">Shipping details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Full name</Label>
                <Input required value={form.shipping_name} onChange={(e) => setForm({ ...form, shipping_name: e.target.value })} maxLength={100} />
              </div>
              <div>
                <Label>Phone</Label>
                <Input required value={form.shipping_phone} onChange={(e) => setForm({ ...form, shipping_phone: e.target.value })} maxLength={20} />
              </div>
              <div>
                <Label>City</Label>
                <Input required value={form.shipping_city} onChange={(e) => setForm({ ...form, shipping_city: e.target.value })} maxLength={80} />
              </div>
              <div className="sm:col-span-2">
                <Label>Address</Label>
                <Textarea required value={form.shipping_address} onChange={(e) => setForm({ ...form, shipping_address: e.target.value })} maxLength={300} />
              </div>
              <div className="sm:col-span-2">
                <Label>Order notes (optional)</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} />
              </div>
            </div>
          </div>

          <aside className="h-fit rounded-2xl border border-border/60 gradient-card p-6">
            <h2 className="font-display text-xl font-semibold">Order summary</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {productLoading && <li className="text-muted-foreground">Loading selected product...</li>}
              {checkoutItems.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span className="text-muted-foreground">{i.product.name} × {i.quantity}</span>
                  <span>{formatCurrency(i.product.price * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t border-border/60 pt-4 text-lg font-semibold">
              <span>Total</span><span>{formatCurrency(checkoutTotal)}</span>
            </div>
            <Button type="submit" disabled={submitting || productLoading || checkoutItems.length === 0} className="mt-6 w-full gradient-hero text-primary-foreground shadow-glow">
              {submitting ? "Placing order..." : "Place order (COD)"}
            </Button>
          </aside>
        </form>
      </div>
    </StorefrontLayout>
  );
}
