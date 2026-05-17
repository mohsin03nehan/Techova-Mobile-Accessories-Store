import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { StorefrontLayout } from "@/components/storefront-layout";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Battery, Headphones, Shield, Zap } from "lucide-react";

export const Route = createFileRoute("/")({ component: Index });

function Index() {
  const { data: products } = useQuery({
    queryKey: ["featured-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products").select("id,name,slug,price,image_url,stock,brand")
        .eq("is_active", true).limit(8).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: categories } = useQuery({
    queryKey: ["categories-home"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  return (
    <StorefrontLayout>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 opacity-30"
             style={{ background: "radial-gradient(60% 60% at 50% 0%, oklch(0.78 0.17 195 / 0.4), transparent), radial-gradient(40% 40% at 80% 30%, oklch(0.65 0.22 295 / 0.3), transparent)" }} />
        <div className="container mx-auto px-4 py-20 md:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Zap className="h-3 w-3" /> Free shipping on orders over $50
            </span>
            <h1 className="mt-6 font-display text-5xl font-bold tracking-tight md:text-7xl">
              Mobile accessories,<br />
              <span className="text-gradient">engineered for you.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
              Find earbuds, chargers, power banks, and cases that fit your phone — checked
              by our compatibility engine before you buy.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="gradient-hero text-primary-foreground shadow-glow">
                <Link to="/products">Shop now <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/compatibility">Check compatibility</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="container mx-auto grid gap-4 px-4 md:grid-cols-3">
        {[
          { icon: Shield, title: "Built to last", text: "Premium materials, rigorous testing." },
          { icon: Battery, title: "Charge faster", text: "GaN tech and PD-ready cables." },
          { icon: Headphones, title: "Pure sound", text: "Tuned drivers, deep noise cancelling." },
        ].map((f) => (
          <div key={f.title} className="rounded-2xl border border-border/60 gradient-card p-6">
            <f.icon className="h-7 w-7 text-primary" />
            <h3 className="mt-3 font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
          </div>
        ))}
      </section>

      {/* Categories */}
      <section className="container mx-auto mt-20 px-4">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="font-display text-3xl font-bold">Shop by category</h2>
          <Link to="/products" className="text-sm text-primary hover:underline">View all →</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {categories?.map((c) => (
            <Link
              key={c.id}
              to="/products"
              search={{ category: c.slug }}
              className="group rounded-xl border border-border/60 bg-card p-4 text-center transition hover:border-primary/40 hover:bg-secondary"
            >
              <p className="text-sm font-medium group-hover:text-primary">{c.name}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="container mx-auto mt-20 px-4">
        <h2 className="mb-6 font-display text-3xl font-bold">Featured products</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products?.map((p) => <ProductCard key={p.id} p={p as any} />)}
        </div>
      </section>
    </StorefrontLayout>
  );
}
