import { createFileRoute, Link } from "@tanstack/react-router";
import { StorefrontLayout } from "@/components/storefront-layout";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { Trash2, Smartphone } from "lucide-react";

export const Route = createFileRoute("/cart")({ component: CartPage });

function CartPage() {
  const { items, total, updateQty, removeItem } = useCart();
  const { user } = useAuth();

  if (!user) {
    return (
      <StorefrontLayout>
        <div className="container mx-auto max-w-md px-4 py-20 text-center">
          <h1 className="font-display text-3xl font-bold">Your cart</h1>
          <p className="mt-3 text-muted-foreground">Please sign in to view your cart.</p>
          <Button asChild className="mt-6"><Link to="/login">Sign in</Link></Button>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="container mx-auto px-4 py-10">
        <h1 className="font-display text-4xl font-bold">Your cart</h1>

        {items.length === 0 ? (
          <div className="mt-10 rounded-xl border border-border/60 p-10 text-center">
            <p className="text-muted-foreground">Your cart is empty.</p>
            <Button asChild className="mt-4"><Link to="/products">Browse products</Link></Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
            <div className="space-y-3">
              {items.map((i) => (
                <div key={i.id} className="flex items-center gap-4 rounded-xl border border-border/60 bg-card p-4">
                  <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary">
                    {i.product.image_url ? (
                      <img src={i.product.image_url} alt={i.product.name} className="h-full w-full object-cover" />
                    ) : <Smartphone className="h-8 w-8 text-muted-foreground/50" />}
                  </div>
                  <div className="flex-1">
                    <Link to="/products/$slug" params={{ slug: i.product.slug }} className="font-medium hover:text-primary">
                      {i.product.name}
                    </Link>
                    <p className="text-sm text-muted-foreground">{formatCurrency(i.product.price)}</p>
                  </div>
                  <div className="flex items-center rounded-md border border-border">
                    <button className="px-3 py-2" onClick={() => updateQty(i.id, i.quantity - 1)}>−</button>
                    <span className="w-8 text-center text-sm">{i.quantity}</span>
                    <button className="px-3 py-2" onClick={() => updateQty(i.id, i.quantity + 1)}>+</button>
                  </div>
                  <p className="w-20 text-right font-semibold">{formatCurrency(i.product.price * i.quantity)}</p>
                  <button onClick={() => removeItem(i.id)} aria-label="Remove" className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <aside className="h-fit rounded-2xl border border-border/60 gradient-card p-6">
              <h2 className="font-display text-xl font-semibold">Order summary</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(total)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Shipping</span><span>Calculated at checkout</span></div>
              </div>
              <div className="mt-4 flex justify-between border-t border-border/60 pt-4 text-lg font-semibold">
                <span>Total</span><span>{formatCurrency(total)}</span>
              </div>
              <Button asChild size="lg" className="mt-6 w-full gradient-hero text-primary-foreground shadow-glow">
                <Link to="/checkout">Proceed to checkout</Link>
              </Button>
            </aside>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
