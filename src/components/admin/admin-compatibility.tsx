import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { X, Plus } from "lucide-react";

export function AdminCompatibility() {
  const qc = useQueryClient();
  const [productId, setProductId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newModel, setNewModel] = useState("");

  const { data: products } = useQuery({
    queryKey: ["compat-products"],
    queryFn: async () => (await supabase.from("products").select("id,name").order("name")).data,
  });
  const { data: brands } = useQuery({
    queryKey: ["compat-brands"],
    queryFn: async () => (await supabase.from("phone_brands").select("*").order("name")).data,
  });
  const { data: models } = useQuery({
    enabled: !!brandId,
    queryKey: ["compat-models", brandId],
    queryFn: async () => (await supabase.from("phone_models").select("*").eq("brand_id", brandId).order("name")).data,
  });
  const { data: links } = useQuery({
    enabled: !!productId,
    queryKey: ["compat-links", productId],
    queryFn: async () => (await supabase.from("product_compatibility")
      .select("id, phone_models(id, name, phone_brands(name))").eq("product_id", productId)).data,
  });

  const addBrand = async () => {
    if (!newBrand) return;
    const { error } = await supabase.from("phone_brands").insert({ name: newBrand });
    if (error) return toast.error(error.message);
    setNewBrand(""); qc.invalidateQueries({ queryKey: ["compat-brands"] }); qc.invalidateQueries({ queryKey: ["brands"] });
  };
  const addModel = async () => {
    if (!newModel || !brandId) return;
    const { error } = await supabase.from("phone_models").insert({ name: newModel, brand_id: brandId });
    if (error) return toast.error(error.message);
    setNewModel(""); qc.invalidateQueries({ queryKey: ["compat-models", brandId] });
  };
  const link = async () => {
    if (!productId || !modelId) { toast.error("Pick product and model"); return; }
    const { error } = await supabase.from("product_compatibility").insert({ product_id: productId, model_id: modelId });
    if (error) return toast.error(error.message);
    toast.success("Linked");
    qc.invalidateQueries({ queryKey: ["compat-links", productId] });
  };
  const unlink = async (id: string) => {
    await supabase.from("product_compatibility").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["compat-links", productId] });
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-semibold">Compatibility</h2>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border/60 bg-card p-5">
          <h3 className="font-semibold">Add brand</h3>
          <div className="mt-3 flex gap-2">
            <Input placeholder="e.g. Vivo" value={newBrand} onChange={(e) => setNewBrand(e.target.value)} />
            <Button onClick={addBrand}><Plus className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-5">
          <h3 className="font-semibold">Add model</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Select value={brandId} onValueChange={(v) => { setBrandId(v); setModelId(""); }}>
              <SelectTrigger><SelectValue placeholder="Brand" /></SelectTrigger>
              <SelectContent>{brands?.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
            </Select>
            <div className="flex gap-2">
              <Input placeholder="e.g. V40" value={newModel} onChange={(e) => setNewModel(e.target.value)} />
              <Button onClick={addModel}><Plus className="h-4 w-4" /></Button>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 bg-card p-5">
        <h3 className="font-semibold">Link products to models</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <Label>Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger><SelectValue placeholder="Pick a product" /></SelectTrigger>
              <SelectContent>{products?.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Brand</Label>
            <Select value={brandId} onValueChange={(v) => { setBrandId(v); setModelId(""); }}>
              <SelectTrigger><SelectValue placeholder="Brand" /></SelectTrigger>
              <SelectContent>{brands?.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Model</Label>
            <Select value={modelId} onValueChange={setModelId} disabled={!brandId}>
              <SelectTrigger><SelectValue placeholder="Model" /></SelectTrigger>
              <SelectContent>{models?.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <Button className="mt-4" onClick={link} disabled={!productId || !modelId}>Link</Button>

        {productId && (
          <div className="mt-6">
            <h4 className="text-sm font-semibold">Current compatible models</h4>
            <div className="mt-2 flex flex-wrap gap-2">
              {(links ?? []).length === 0 && <p className="text-sm text-muted-foreground">No models linked yet.</p>}
              {links?.map((l: any) => (
                <span key={l.id} className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs">
                  {l.phone_models.phone_brands.name} {l.phone_models.name}
                  <button onClick={() => unlink(l.id)}><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
