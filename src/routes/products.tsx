import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { StorefrontLayout } from "@/components/storefront-layout";
import { ProductCard } from "@/components/product-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

type ProductSearch = { category?: string; q?: string };

export const Route = createFileRoute("/products")({
  validateSearch: (s: Record<string, unknown>): ProductSearch => ({
    category: typeof s.category === "string" ? s.category : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  component: ProductsPage,
});

function ProductsPage() {
  const location = useLocation();
  const { category, q } = Route.useSearch();
  const navigate = useNavigate();
  const [search, setSearch] = useState(q ?? "");

  if (location.pathname !== "/products") return <Outlet />;

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await supabase.from("categories").select("*").order("name")).data,
  });

  const { data: products, isLoading } = useQuery({
    queryKey: ["products", category, q],
    queryFn: async () => {
      let query = supabase.from("products")
        .select("id,name,slug,price,image_url,stock,brand,category_id,categories!inner(slug)")
        .eq("is_active", true);
      if (category) query = query.eq("categories.slug", category);
      if (q) query = query.ilike("name", `%${q}%`);
      const { data, error } = await query.order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({ to: "/products", search: { category, q: search || undefined } });
  };

  return (
    <StorefrontLayout>
      <div className="container mx-auto px-4 py-10">
        <header className="mb-8">
          <h1 className="font-display text-4xl font-bold">All products</h1>
          <p className="mt-2 text-muted-foreground">Browse the full Techova collection.</p>
        </header>

        <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
          <aside className="space-y-6">
            <form onSubmit={submitSearch} className="flex gap-2">
              <Input
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                maxLength={80}
              />
              <Button type="submit" size="icon" aria-label="Search"><Search className="h-4 w-4" /></Button>
            </form>

            <div>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Categories</h3>
              <div className="space-y-1">
                <button
                  onClick={() => navigate({ to: "/products", search: { q } })}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm transition ${!category ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60"}`}
                >All</button>
                {categories?.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => navigate({ to: "/products", search: { category: c.slug, q } })}
                    className={`w-full rounded-md px-3 py-2 text-left text-sm transition ${category === c.slug ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60"}`}
                  >{c.name}</button>
                ))}
              </div>
            </div>
          </aside>

          <div>
            {isLoading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : products && products.length > 0 ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                {products.map((p: any) => <ProductCard key={p.id} p={p} />)}
              </div>
            ) : (
              <div className="rounded-xl border border-border/60 p-10 text-center text-muted-foreground">
                No products found.
              </div>
            )}
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
