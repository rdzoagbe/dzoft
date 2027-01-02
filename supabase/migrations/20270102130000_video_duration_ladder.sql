-- Video duration ladder (2 Jan 2027, Roland): total price per animated video, one format included:
-- 15 s 250 € · 30 s 350 € · 45 s 450 € · 60 s 500 € · 1 min 15 550 € · 1 min 30 600 €.
-- Extras unchanged: voice-over +150 €, subtitles +50 €, each extra format +100 €.
-- settings.price_blocks held legacy rows (base 450 €, +300 € for 60 s, +550 € for 90 s) that override
-- assets/pricing-catalogue.js everywhere (Catalogue, calculator, assistant): rewrite them in place
-- and add the missing tiers, so no surface keeps quoting the old add-on prices.
update public.settings s
set price_blocks = (
  select coalesce(jsonb_agg(
    case
      when e->>'id' = 'video.anim' or lower(coalesce(e->>'label','')) = 'vidéo de présentation'
        then e || jsonb_build_object('id','video.anim','label','Vidéo de présentation','price',250)
      when e->>'id' = 'video.len60' or e->>'label' like 'Durée jusqu’à 60 secondes%'
        then e || jsonb_build_object('id','video.len60','label','Vidéo animée jusqu’à 60 secondes','price',500)
      when e->>'id' = 'video.len90' or e->>'label' like 'Durée jusqu’à 90 secondes%'
        then e || jsonb_build_object('id','video.len90','label','Vidéo animée jusqu’à 1 minute 30','price',600)
      else e
    end
  ), '[]'::jsonb)
  from jsonb_array_elements(coalesce(s.price_blocks, '[]'::jsonb)) e
)
where s.id = 1;

-- Missing tiers (only when absent: an owner price already set for a tier is never overwritten).
update public.settings s
set price_blocks = coalesce(s.price_blocks, '[]'::jsonb) || (
  select coalesce(jsonb_agg(t.row), '[]'::jsonb)
  from (values
    ('video.len30', jsonb_build_object('id','video.len30','label','Vidéo animée jusqu’à 30 secondes','price',350,'unit','forfait','seeded',true)),
    ('video.len45', jsonb_build_object('id','video.len45','label','Vidéo animée jusqu’à 45 secondes','price',450,'unit','forfait','seeded',true)),
    ('video.len75', jsonb_build_object('id','video.len75','label','Vidéo animée jusqu’à 1 minute 15','price',550,'unit','forfait','seeded',true))
  ) as t(id, row)
  where not exists (
    select 1 from jsonb_array_elements(coalesce(s.price_blocks, '[]'::jsonb)) e where e->>'id' = t.id
  )
)
where s.id = 1;
