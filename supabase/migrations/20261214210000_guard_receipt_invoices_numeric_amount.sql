-- 14 Dec 2026: the guard on invoices that have recorded payments compared the amount as text.
-- The server writes amounts as « 350.00 »; a browser sends the same invoice back as « 350 ».
-- The guard then refused the whole save (« An invoice with recorded receipts cannot be removed or changed »),
-- which blocked the payment reminder and ordinary saves on a project that already had payments.
-- The amount is now compared as a number when both sides are plain numbers. Everything else is unchanged:
-- the invoice cannot be removed, its number cannot change, its amount cannot change, and the paid flag
-- still follows the recorded payments only.
create or replace function private.guard_receipt_invoices() returns trigger
language plpgsql security definer set search_path to '' as $$
declare r record; i jsonb; prev jsonb; amount_changed boolean;
begin
 for r in
  select distinct invoice_id
  from public.project_receipts
  where quote_id=new.id and invoice_id is not null
 loop
  select value into i from jsonb_array_elements(coalesce(new.invoices,'[]'::jsonb))
   where value->>'id'=r.invoice_id;
  select value into prev from jsonb_array_elements(coalesce(old.invoices,'[]'::jsonb))
   where value->>'id'=r.invoice_id;
  if i is null then raise exception 'An invoice with recorded receipts cannot be removed or changed'; end if;
  if coalesce(i->>'amt','') ~ '^[0-9]+([.][0-9]+)?$' and coalesce(prev->>'amt','') ~ '^[0-9]+([.][0-9]+)?$'
  then amount_changed := (i->>'amt')::numeric is distinct from (prev->>'amt')::numeric;
  else amount_changed := i->>'amt' is distinct from prev->>'amt';
  end if;
  if amount_changed or i->>'num' is distinct from prev->>'num'
  then raise exception 'An invoice with recorded receipts cannot be removed or changed'; end if;
  if coalesce(current_setting('dzoft.receipt_write',true),'')<>'yes'
   and i->>'paid' is distinct from prev->>'paid'
  then raise exception 'Payment status is calculated from recorded receipts'; end if;
 end loop;
 return new;
end $$;
revoke all on function private.guard_receipt_invoices() from public,anon,authenticated;
