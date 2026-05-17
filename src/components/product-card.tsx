import { Link } from "@tanstack/react-router";
import { Smartphone } from "lucide-react";
import { formatCurrency } from "@/lib/format";

export type ProductSummary = {
  id: string;
  name: string;
  slug: string;
  price: number | string;
  image_url: string | null;
  stock: number;
  brand?: string | null;
};

export function ProductCard({ p }: { p: ProductSummary }) {
  return (
    <Link
      to="/products/$slug"
      params={{ slug: p.slug }}
      className="group block overflow-hidden rounded-2xl border border-border/60 gradient-card transition hover:border-primary/40 hover:shadow-elevated"
    >
      <div className="relative aspect-square overflow-hidden bg-secondary/50">
        {p.image_url ? (
          <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center text-muted-foreground/50">
            <Smartphone className="h-14 w-14" />
          </div>
        )}
        {p.stock === 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-destructive px-2 py-1 text-[10px] font-semibold uppercase text-destructive-foreground">
            Sold out
          </span>
        )}
      </div>
      <div className="p-4">
        {p.brand && <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{p.brand}</p>}
        <h3 className="mt-1 line-clamp-1 font-medium">{p.name}</h3>
        <p className="mt-2 font-display text-lg font-semibold text-primary">{formatCurrency(p.price)}</p>
      </div>
    </Link>
  );
}
