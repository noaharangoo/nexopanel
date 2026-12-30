-- Imágenes de productos en Supabase Storage. El motor local no tiene el esquema
-- "storage" y guarda los archivos en disco, por eso el bloque es condicional.
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('product-images', 'product-images', true, 1048576, array['image/webp','image/png','image/jpeg'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  -- Cada negocio escribe sólo dentro de su propia carpeta: <business_id>/<archivo>
  execute $p$create policy "nexopanel: subir imagen propia" on storage.objects for insert to authenticated
    with check (bucket_id = 'product-images' and (storage.foldername(name))[1] in (select b::text from app.my_businesses('products.manage') b))$p$;
  execute $p$create policy "nexopanel: ver imagen propia" on storage.objects for select to authenticated
    using (bucket_id = 'product-images' and (storage.foldername(name))[1] in (select b::text from app.my_businesses() b))$p$;
  execute $p$create policy "nexopanel: borrar imagen propia" on storage.objects for delete to authenticated
    using (bucket_id = 'product-images' and (storage.foldername(name))[1] in (select b::text from app.my_businesses('products.manage') b))$p$;
end $$;
