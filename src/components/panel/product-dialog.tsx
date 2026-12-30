"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { saveProduct, uploadImage } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Select, Switch, Textarea } from "@/components/ui/form";
import { ProductThumb } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { COMMON_CURRENCIES, type Category, type Product, type Rates } from "@/lib/domain";
import { computeFinance } from "@/lib/finance";
import { money, percent } from "@/lib/format";
import { productSchema } from "@/lib/schemas";
import { useForm } from "@/lib/use-form";
import { cn } from "@/lib/utils";
import { usePanel } from "./context";

/** Reduce la imagen en el navegador: sube liviana y sin metadatos (ubicación, cámara). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(480, side);
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/webp", 0.85));
}

export function ProductDialog({ product, categories, suppliers, rates, onClose }: { product: Product | null; categories: Category[]; suppliers: { id: string; name: string }[]; rates: Rates; onClose: () => void }) {
  const { business, can } = usePanel();
  const base = business.base_currency;
  const finance = can("finance.view");
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const f = useForm({
    initial: {
      name: product?.name ?? "", description: product?.description ?? "", image_url: product?.image_url ?? null as string | null, category_id: product?.category_id ?? categories[0]?.id ?? "", supplier_id: product?.supplier_id ?? "",
      price_amount: (product?.price_amount ?? null) as number | null, price_currency: product?.price_currency ?? base, cost_amount: (product?.cost_amount ?? null) as number | null, cost_currency: product?.cost_currency ?? base, active: product?.active ?? true,
    },
    schema: productSchema, action: (v) => saveProduct(product?.id ?? null, v),
    onSuccess: () => { toast.success(product ? "Producto guardado" : "Producto creado"); onClose(); },
  });
  const { values: v, set, errors } = f;
  const rate = (c: string) => (c === base ? 1 : rates[c]);
  const known = rate(v.price_currency) && rate(v.cost_currency);
  const calc = computeFinance({ quantity: 1, unitPrice: v.price_amount ?? 0, saleRate: rate(v.price_currency) ?? 0, unitCost: v.cost_amount ?? 0, costRate: rate(v.cost_currency) ?? 0, feePercent: 0, feeFixed: 0 });
  const currencies = [...new Set([base, v.price_currency, v.cost_currency, ...Object.keys(rates), ...COMMON_CURRENCIES])];

  const pickImage = async (picked: File | undefined) => {
    if (!picked) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", new File([await shrink(picked)], "producto.webp", { type: "image/webp" }));
      const r = await uploadImage(body);
      if (r.ok) set({ image_url: r.data.url }); else toast.error(r.error);
    } catch { toast.error("No pudimos leer esa imagen. Probá con un JPG o PNG."); }
    setUploading(false);
    if (file.current) file.current.value = "";
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={product ? "Editar producto" : "Nuevo producto"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} disabled={uploading} onClick={() => f.submit()}>{product ? "Guardar producto" : "Crear producto"}</Button></>}>
      <form onSubmit={f.submit} noValidate className="grid gap-4 sm:grid-cols-6">
        <button type="submit" hidden />
        <div className="flex items-center gap-4 sm:col-span-6">
          <ProductThumb kind={categories.find((c) => c.id === v.category_id)?.kind ?? "other"} image={v.image_url} className="size-16 rounded-xl" />
          <div>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-label="Imagen del producto" onChange={(e) => pickImage(e.target.files?.[0])} />
            <div className="flex gap-2"><Button size="sm" loading={uploading} onClick={() => file.current?.click()}><ImagePlus /> {v.image_url ? "Cambiar imagen" : "Subir imagen"}</Button>{v.image_url && <Button size="sm" variant="ghost" onClick={() => set({ image_url: null })}><Trash2 /> Quitar</Button>}</div>
            <p className="mt-1.5 text-xs text-fg-3">JPG, PNG o WebP. Se recorta en cuadrado.</p>
          </div>
        </div>
        <Field label="Nombre" error={errors.name} className="sm:col-span-4"><Input value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej.: 520 diamantes" autoFocus /></Field>
        <Field label="Categoría" error={errors.category_id} className="sm:col-span-2"><Select value={v.category_id} onChange={(e) => set({ category_id: e.target.value })}>{!v.category_id && <option value="">Elegir</option>}{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Precio de venta" error={errors.price_amount} className="sm:col-span-4"><NumberInput value={v.price_amount} onValue={(price_amount) => set({ price_amount })} /></Field>
        <Field label="Moneda" className="sm:col-span-2"><Select value={v.price_currency} onChange={(e) => set({ price_currency: e.target.value })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        {finance && <>
          <Field label="Costo del proveedor" error={errors.cost_amount} className="sm:col-span-4"><NumberInput value={v.cost_amount} onValue={(cost_amount) => set({ cost_amount })} /></Field>
          <Field label="Moneda" className="sm:col-span-2"><Select value={v.cost_currency} onChange={(e) => set({ cost_currency: e.target.value })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <div className="flex items-baseline justify-between gap-4 rounded-lg bg-raised px-4 py-3 text-sm sm:col-span-6">
            <span className="text-fg-2">Margen antes de comisiones</span>
            {!known ? <span className="text-warn">Falta la cotización de {rate(v.price_currency) ? v.cost_currency : v.price_currency}</span>
              : v.price_amount ? <span className="tnum"><span className={cn("font-semibold", calc.profit < 0 ? "text-bad" : "text-ok")}>{percent(calc.margin)}</span> <span className="text-fg-3">({money(calc.profit, base)})</span></span> : <span className="text-fg-3">Completá el precio</span>}
          </div>
          {suppliers.length > 0 && <Field label="Proveedor principal" optional className="sm:col-span-6"><Select value={v.supplier_id} onChange={(e) => set({ supplier_id: e.target.value })}><option value="">Sin proveedor</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
        </>}
        <Field label="Descripción" optional error={errors.description} className="sm:col-span-6"><Textarea rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <div className="sm:col-span-6"><Switch label="Disponible para vender" hint="Si lo desactivás, deja de aparecer al cargar pedidos." checked={v.active} onChange={(active) => set({ active })} /></div>
        {f.formError && <p role="alert" className="text-sm text-bad sm:col-span-6">{f.formError}</p>}
      </form>
    </Dialog>
  );
}
