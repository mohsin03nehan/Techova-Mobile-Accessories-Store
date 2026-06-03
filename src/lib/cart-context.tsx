import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth-context";
import { toast } from "sonner";

export type CartItem = {
  id: string;
  product_id: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    image_url: string | null;
    stock: number;
  };
};

type Ctx = {
  items: CartItem[];
  count: number;
  total: number;
  loading: boolean;
  addItem: (productId: string, qty?: number) => Promise<void>;
  updateQty: (itemId: string, qty: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
  reload: () => Promise<void>;
};

const CartContext = createContext<Ctx>({} as Ctx);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!user) { setItems([]); return; }
    setLoading(true);
    const { data, error } = await supabase
      .from("cart_items")
      .select("id, product_id, quantity, product:products(id, name, slug, price, image_url, stock)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setLoading(false);
    if (error) { toast.error("Failed to load cart"); return; }
    setItems((data ?? []).map((r: any) => ({ ...r, product: { ...r.product, price: Number(r.product.price) } })));
  }, [user]);

  useEffect(() => { reload(); }, [reload]);

  const addItem = async (productId: string, qty = 1) => {
    if (!user) { toast.error("Please sign in to add items"); return; }
    const existing = items.find((i) => i.product_id === productId);
    if (existing) {
      await updateQty(existing.id, existing.quantity + qty);
      return;
    }
    const { error } = await supabase
      .from("cart_items")
      .insert({ user_id: user.id, product_id: productId, quantity: qty });
    if (error) { toast.error(error.message); return; }
    toast.success("Added to cart");
    await reload();
  };

  const updateQty = async (itemId: string, qty: number) => {
    if (qty < 1) return removeItem(itemId);
    const { error } = await supabase.from("cart_items").update({ quantity: qty }).eq("id", itemId);
    if (error) { toast.error(error.message); return; }
    await reload();
  };

  const removeItem = async (itemId: string) => {
    const { error } = await supabase.from("cart_items").delete().eq("id", itemId);
    if (error) { toast.error(error.message); return; }
    await reload();
  };

  const clear = async () => {
    if (!user) return;
    await supabase.from("cart_items").delete().eq("user_id", user.id);
    setItems([]);
  };

  const count = items.reduce((s, i) => s + i.quantity, 0);
  const total = items.reduce((s, i) => s + i.quantity * i.product.price, 0);

  return (
    <CartContext.Provider value={{ items, count, total, loading, addItem, updateQty, removeItem, clear, reload }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
