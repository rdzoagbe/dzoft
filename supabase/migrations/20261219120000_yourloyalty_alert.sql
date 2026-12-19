-- yourloyalty alerts on the owner's phone (19 Dec 2026, Roland's choice).
-- yourloyalty is Roland's other product, on its own site and database. When a shop signs up, subscribes, has a failed
-- payment or its subscription ends, yourloyalty's server tells the DZOFT function « yourloyalty-alert » (shared secret),
-- which calls this function with the service role. It queues one notification like every other owner notification
-- (same queue, same retry). The text says what happened and the shop's name: never an amount, never a person.
create or replace function public.yourloyalty_alert(p_kind text, p_shop text)
returns text language plpgsql security definer set search_path to '' as $$
declare
  shop text := nullif(left(btrim(regexp_replace(coalesce(p_shop, ''), '\s+', ' ', 'g')), 60), '');
  who text;
  t text; b text;
begin
  who := coalesce(shop, 'Un commerce');
  case p_kind
    when 'shop_created' then t := 'yourloyalty · nouveau commerce'; b := who || ' vient de s’inscrire.';
    when 'subscription_started' then t := 'yourloyalty · nouvel abonnement'; b := who || ' vient de s’abonner.';
    when 'payment_failed' then t := 'yourloyalty · paiement échoué'; b := 'Le paiement de ' || coalesce(shop, 'un commerce') || ' n’est pas passé.';
    when 'subscription_ended' then t := 'yourloyalty · abonnement terminé'; b := 'L’abonnement de ' || coalesce(shop, 'un commerce') || ' est terminé.';
    else return 'unknown_kind';
  end case;
  perform private.owner_push_enqueue('yl_' || p_kind, t, b, 'index.html#/yourloyalty', 'yl-' || p_kind);
  return 'ok';
end $$;
revoke all on function public.yourloyalty_alert(text, text) from public, anon, authenticated;
grant execute on function public.yourloyalty_alert(text, text) to service_role;
comment on function public.yourloyalty_alert(text, text) is
  'Queues an owner notification for a yourloyalty event (shop name only, never an amount). Service role only: called by the Edge Function yourloyalty-alert after it has checked the shared secret.';
