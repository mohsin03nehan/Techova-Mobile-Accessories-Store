import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { StorefrontLayout } from "@/components/storefront-layout";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth-context";
import { formatCurrency } from "@/lib/format";
import { Smartphone, ShoppingCart, Check, Zap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/products/$slug")({ component: ProductDetail });

function ProductDetail() {
  const { slug } = Route.useParams();
  const { addItem } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, categories(name,slug), product_compatibility(phone_models(name, phone_brands(name)))")
        .eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

  const buyNow = () => {
    if (!product) return;
    if (!user) {
      toast.error("Please sign in to continue your purchase.");
      navigate({ to: "/login" });
      return;
    }
    navigate({ to: "/checkout", search: { product: product.slug, qty } });
  };

  const handleAddToCart = () => {
    if (!user) {
      toast.error("Please sign in to add items to your cart.");
      navigate({ to: "/login" });
      return;
    }
    if (!product) return;
    addItem(product.id, qty);
  };

  if (isLoading) return <StorefrontLayout><div className="container py-20 text-center text-muted-foreground">Loading...</div></StorefrontLayout>;
  if (!product) return null;

  const compat = (product.product_compatibility ?? []) as any[];

  return (
    <StorefrontLayout>
      <div className="container mx-auto px-4 py-10">
        <nav className="mb-4 text-sm text-muted-foreground">
          <Link to="/products" className="hover:text-foreground">Shop</Link> /{" "}
          {product.categories?.name && <span>{product.categories.name}</span>}
        </nav>

        <div className="grid gap-10 md:grid-cols-2">
          <div className="aspect-square overflow-hidden rounded-2xl border border-border/60 gradient-card">
            {product.image_url ? (
              <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-muted-foreground/50">
                <Smartphone className="h-32 w-32" />
              </div>
            )}
          </div>

          <div>
            {product.brand && <p className="text-xs uppercase tracking-wider text-muted-foreground">{product.brand}</p>}
            <h1 className="mt-2 font-display text-4xl font-bold">{product.name}</h1>
            <p className="mt-4 font-display text-3xl font-semibold text-primary">{formatCurrency(product.price)}</p>

            <p className="mt-6 text-muted-foreground">{product.description}</p>

            <div className="mt-6 flex items-center gap-2 text-sm">
              {product.stock > 0 ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <Check className="h-4 w-4" /> In stock ({product.stock} available)
                </span>
              ) : (
                <span className="text-destructive">Out of stock</span>
              )}
            </div>

            <div className="mt-8 flex items-center gap-3">
              <div className="flex items-center rounded-md border border-border">
                <button className="px-3 py-2" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <span className="w-10 text-center">{qty}</span>
                <button className="px-3 py-2" onClick={() => setQty(qty + 1)}>+</button>
              </div>
              <Button
                size="lg"
                variant="outline"
                disabled={product.stock === 0}
                onClick={() => addItem(product.id, qty)}
              >
                <ShoppingCart className="mr-2 h-4 w-4" /> Add to cart
              </Button>
              <Button
                size="lg"
                disabled={product.stock === 0}
                onClick={buyNow}
                className="gradient-hero text-primary-foreground shadow-glow"
              >
                <Zap className="mr-2 h-4 w-4" /> Buy now
              </Button>
            </div>

            {compat.length > 0 && (
              <div className="mt-10 rounded-xl border border-border/60 bg-card/60 p-5">
                <h3 className="mb-3 font-semibold">Compatible with</h3>
                <div className="flex flex-wrap gap-2">
                  {compat.map((c: any, i: number) => (
                    <span key={i} className="rounded-full bg-secondary px-3 py-1 text-xs">
                      {c.phone_models.phone_brands.name} {c.phone_models.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
