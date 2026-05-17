ALTER TABLE public.orders ALTER COLUMN user_id DROP NOT NULL;

DROP POLICY IF EXISTS "own orders create" ON public.orders;
CREATE POLICY "guest and customer orders create"
ON public.orders
FOR INSERT
WITH CHECK (user_id IS NULL OR auth.uid() = user_id);

DROP POLICY IF EXISTS "own order items create" ON public.order_items;
CREATE POLICY "guest and customer order items create"
ON public.order_items
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.id = order_items.order_id
      AND (o.user_id IS NULL OR o.user_id = auth.uid())
  )
);