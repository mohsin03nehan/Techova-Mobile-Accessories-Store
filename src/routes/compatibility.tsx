import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { StorefrontLayout } from "@/components/storefront-layout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/product-card";
import { Smartphone } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";

export const Route = createFileRoute("/compatibility")({ component: CompatibilityPage });

function CompatibilityPage() {
  const [brandId, setBrandId] = useState<string>("");
  const [modelId, setModelId] = useState<string>("");
  const [searchModelId, setSearchModelId] = useState<string>("");
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleSearch = () => {
    if (!user) {
      toast.error("Please sign in to check compatibility.");
      navigate({ to: "/login" });
      return;
    }
    setSearchModelId(modelId);
  };

  const { data: brands } = useQuery({
    queryKey: ["brands"],
    queryFn: async () => (await supabase.from("phone_brands").select("*").order("name")).data,
  });
  const { data: models } = useQuery({
    enabled: !!brandId,
    queryKey: ["models", brandId],
    queryFn: async () => (await supabase.from("phone_models").select("*").eq("brand_id", brandId).order("name")).data,
  });
  const { data: results, isFetching } = useQuery({
    enabled: !!searchModelId,
    queryKey: ["compat", searchModelId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_compatibility")
        .select("products(id,name,slug,price,image_url,stock,brand)")
        .eq("model_id", searchModelId);
      if (error) throw error;
      return (data ?? []).map((r: any) => r.products).filter(Boolean);
    },
  });

  return (
    <StorefrontLayout>
      <div className="container mx-auto px-4 py-10">
        <div className="mx-auto max-w-3xl text-center">
          <Smartphone className="mx-auto h-10 w-10 text-primary" />
          <h1 className="mt-4 font-display text-4xl font-bold">Compatibility checker</h1>
          <p className="mt-3 text-muted-foreground">
            Pick your phone brand and model — we'll show only accessories that fit.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-2xl rounded-2xl border border-border/60 gradient-card p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Brand</Label>
              <Select value={brandId} onValueChange={(v) => { setBrandId(v); setModelId(""); }}>
                <SelectTrigger><SelectValue placeholder="Select brand" /></SelectTrigger>
                <SelectContent>
                  {brands?.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Model</Label>
              <Select value={modelId} onValueChange={setModelId} disabled={!brandId}>
                <SelectTrigger><SelectValue placeholder={brandId ? "Select model" : "Pick brand first"} /></SelectTrigger>
                <SelectContent>
                  {models?.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            className="mt-5 w-full gradient-hero text-primary-foreground shadow-glow"
            disabled={!modelId}
            onClick={() => setSearchModelId(modelId)}
          >Find compatible products</Button>
        </div>

        {searchModelId && (
          <div className="mt-12">
            <h2 className="mb-4 font-display text-2xl font-semibold">Compatible products</h2>
            {isFetching ? (
              <p className="text-muted-foreground">Searching...</p>
            ) : results && results.length > 0 ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                {results.map((p: any) => <ProductCard key={p.id} p={p} />)}
              </div>
            ) : (
              <div className="rounded-xl border border-border/60 p-8 text-center text-muted-foreground">
                No compatible products listed yet for this model.
              </div>
            )}
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
