import { Check, Minus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { DemoButton } from "@/components/public/auth-forms";
import { HeroBreakdown } from "@/components/public/hero-breakdown";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import calculadora from "../../public/capturas/calculadora.webp";
import mobilePedido from "../../public/capturas/movil-pedido.webp";
import mobileSeguimiento from "../../public/capturas/movil-seguimiento.webp";
import panel from "../../public/capturas/panel.webp";
import pedido from "../../public/capturas/pedido.webp";

const PAINS = [
  ["Buscar un pedido entre cien chats", "Lo encontrás por número, cliente o ID de jugador"],
  ["Creer que ganaste porque vendiste mucho", "Ves la ganancia después de costo, dólar y comisión"],
  ["Responder «¿ya está mi recarga?» todo el día", "El comprador sigue su pedido desde un enlace"],
  ["Entregar por confiar en una captura de pago", "Nadie entrega hasta que alguien verifica la acreditación"],
  ["Cambiar un precio y arruinar la planilla", "Cada pedido guarda su costo y su cotización para siempre"],
];
const STEPS = [
  { title: "Cargás el pedido", text: "Elegís producto y cliente. Precio, costo, proveedor y comisión se completan desde tu catálogo." },
  { title: "Verificás el pago", text: "Entrás a tu cuenta, comprobás que el dinero está y lo confirmás. Queda registrado quién y cuándo." },
  { title: "Procesás la recarga", text: "Le comprás a tu proveedor como siempre, con el ID de jugador a un toque para copiar." },
  { title: "Entregás y avisás", text: "El mensaje de WhatsApp ya está escrito. El seguimiento del comprador se actualiza solo." },
];
const MORE = [
  ["Equipo con permisos", "Tus empleados atienden pedidos sin ver costos ni ganancias, salvo que vos lo habilites."],
  ["Comparar proveedores", "Un mismo producto con el costo de cada proveedor y el margen que te deja."],
  ["Búsqueda global", "Ctrl K desde cualquier pantalla para saltar a un pedido, un cliente o una acción."],
  ["Avisos internos", "Pedidos que siguen sin pago, pagos sin entregar y cotizaciones que quedaron viejas."],
  ["Registro de actividad", "Quién creó, cambió o entregó cada cosa. No se puede editar."],
  ["Tus datos son tuyos", "Exportás los pedidos a una planilla o descargás una copia completa cuando quieras."],
  ["Otros rubros", "Creás tus categorías y decidís qué dato pedir en cada una. Sirve para cualquier producto digital."],
  ["Varias monedas", "Comprás en dólares, vendés en pesos. Las cotizaciones las cargás vos."],
];
const PLANS = [
  { name: "Inicial", state: "Disponible hoy", price: "Gratis", note: "Durante el lanzamiento, sin tarjeta", items: ["Pedidos, clientes y productos", "Ganancia por operación y panel de ventas", "Seguimiento para compradores", "Mensajes de WhatsApp", "Equipo con permisos"], open: true },
  { name: "Negocio", state: "En preparación", price: "Precio a definir", note: "Para quienes venden todos los días", items: ["Todo lo del plan Inicial", "Informes comparativos", "Marca propia en el seguimiento", "Importación desde planillas"], open: false },
  { name: "Equipo", state: "En preparación", price: "Precio a definir", note: "Para operaciones con varias personas", items: ["Todo lo del plan Negocio", "Conexión con proveedores que ofrezcan API oficial", "Metas por empleado", "Atención prioritaria"], open: false },
];
const FAQ = [
  ["¿NexoPanel hace las recargas por mí?", "No. La recarga la hacés vos con tu proveedor, y registrás el resultado. Si un proveedor ofrece una API oficial, la plataforma está preparada para sumarla, pero hoy no hay ninguna conectada."],
  ["¿Cómo sabe si me pagaron?", "No lo adivina. Una persona con permiso comprueba la acreditación y la confirma. Hasta entonces el pedido no puede pasar a entregado. NexoPanel no se conecta a tu banco ni mueve dinero."],
  ["¿Envía mensajes de WhatsApp solo?", "No. Abre WhatsApp con el mensaje ya escrito mediante los enlaces oficiales, y vos tocás enviar."],
  ["¿Qué ve el comprador en el seguimiento?", "El producto, el estado, las fechas y los últimos dígitos de su ID. Nunca costos, proveedores, notas ni datos de otras personas."],
  ["¿Guarda contraseñas de cuentas de juego?", "No, y tampoco las pide. Para entregar alcanza con el ID de jugador o el usuario."],
  ["¿Puedo usarlo desde el celular?", "Sí. Todas las pantallas están adaptadas, con los accesos principales al alcance del pulgar."],
  ["¿La demo tiene datos reales?", "No. Es un negocio inventado, privado para cada visita. Podés crear, editar y borrar sin miedo."],
];

const Shot = ({ src, alt, priority, sizes, className }: { src: StaticImageData; alt: string; priority?: boolean; sizes: string; className?: string }) => (
  <div className={`overflow-hidden rounded-xl border border-line-2 bg-chrome ${className ?? ""}`}><Image src={src} alt={alt} priority={priority} sizes={sizes} placeholder="blur" className="h-auto w-full" /></div>
);
const H2 = ({ children, className }: { children: React.ReactNode; className?: string }) => <h2 className={`font-display text-3xl leading-[1.12] font-semibold tracking-[-0.025em] sm:text-[2.6rem] ${className ?? ""}`}>{children}</h2>;
const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";

export default function Home() {
  return (
    <div className="overflow-x-clip bg-chrome">
      <header className="sticky top-0 z-40 border-b border-line bg-chrome/85 backdrop-blur-md">
        <div className={`${wrap} flex h-16 items-center gap-8`}>
          <Link href="/" aria-label="NexoPanel, inicio"><Logo /></Link>
          <nav aria-label="Secciones" className="hidden gap-6 text-sm text-fg-2 md:flex"><a href="#funciones" className="hover:text-fg">Funciones</a><a href="#como-funciona" className="hover:text-fg">Cómo funciona</a><a href="#planes" className="hover:text-fg">Planes</a><a href="#preguntas" className="hover:text-fg">Preguntas</a></nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2"><ButtonLink href="/ingresar" variant="ghost">Ingresar</ButtonLink><ButtonLink href="/registro">Crear cuenta</ButtonLink></div>
        </div>
      </header>

      <main>
        <section className={`${wrap} grid items-center gap-12 pt-14 pb-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16 lg:pt-24 lg:pb-28`}>
          <div className="min-w-0">
            <h1 className="font-display text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.035em] sm:text-6xl lg:text-[4.1rem]">Vendiste 520 diamantes. ¿Cuánto ganaste?</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-fg-2">NexoPanel es el centro de control para quienes venden recargas, Robux y gift cards. Junta pedidos, clientes, proveedores y cotizaciones, y te dice qué te quedó de cada venta.</p>
            <div className="mt-9 flex flex-wrap items-start gap-3"><DemoButton variant="primary" size="lg">Probar la demo</DemoButton><ButtonLink href="/registro" size="lg">Crear cuenta gratis</ButtonLink></div>
            <p className="mt-4 text-sm text-fg-3">La demo abre al instante, sin registro.</p>
          </div>
          <div className="min-w-0"><HeroBreakdown /></div>
        </section>

        <section aria-label="Vista del panel" className={wrap}>
          <Shot src={panel} priority sizes="(min-width: 1152px) 1088px, 100vw" alt="Panel de inicio con ventas, ganancia neta estimada, pedidos por atender y productos más vendidos" />
          <p className="mt-3 text-center text-xs text-fg-3">Captura de la aplicación con los datos ficticios de la demo.</p>
        </section>

        <section className={`${wrap} py-24 sm:py-32`}>
          <H2 className="max-w-2xl">Lo que hoy resolvés con memoria, chats y una planilla</H2>
          <div className="mt-12 grid text-[0.9375rem] sm:grid-cols-2">
            {PAINS.map(([before, after]) => (
              <div key={before} className="grid border-t border-line py-4 sm:col-span-2 sm:grid-cols-subgrid sm:py-5">
                <p className="flex gap-3 pr-6 text-fg-3"><Minus className="mt-1 size-4 shrink-0" aria-hidden />{before}</p>
                <p className="mt-2 flex gap-3 text-fg sm:mt-0"><Check className="mt-1 size-4 shrink-0 text-violet-fg" aria-hidden />{after}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-16 border-y border-line bg-ink py-24 sm:py-28">
          <div className={wrap}>
            <H2>Cada pedido sigue el mismo recorrido</H2>
            <p className="mt-4 max-w-xl text-fg-2">Vos lo ves en el panel y tu cliente en su enlace. Si algo no cierra, se frena en revisión hasta que lo resuelvas.</p>
            <ol className="mt-12 grid md:mt-14 md:grid-cols-4">{STEPS.map((s, i) => <li key={s.title} className="relative pb-9 pl-10 last:pb-0 md:pt-11 md:pr-8 md:pb-0 md:pl-0">{i < STEPS.length - 1 && <span aria-hidden className="absolute top-7 bottom-0 left-[0.8125rem] w-0.5 bg-violet/50 md:top-[0.8125rem] md:right-0 md:bottom-auto md:left-7 md:h-0.5 md:w-auto" />}<span aria-hidden className="tnum absolute top-0 left-0 grid size-7 place-items-center rounded-full border-2 border-violet bg-ink text-xs font-semibold text-violet-fg">{i + 1}</span><h3 className="font-display leading-7 font-semibold md:leading-normal">{s.title}</h3><p className="mt-1.5 text-sm leading-relaxed text-fg-2">{s.text}</p></li>)}</ol>
          </div>
        </section>

        <section id="funciones" className="scroll-mt-16 py-24 sm:py-32">
          <div className={`${wrap} space-y-24 sm:space-y-32`}>
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] lg:gap-14">
              <div><H2 className="sm:text-4xl">Todo lo que importa de una operación, en una pantalla</H2><p className="mt-5 leading-relaxed text-fg-2">Cliente, ID, pago, proveedor y ganancia. El historial muestra cada cambio con nombre y hora, y las observaciones quedan sólo para tu equipo.</p></div>
              <Shot src={pedido} sizes="(min-width: 1024px) 680px, 100vw" alt="Detalle de un pedido con su recorrido, los datos del cliente y el desglose de la ganancia" />
            </div>
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-14">
              <Shot src={calculadora} sizes="(min-width: 1024px) 680px, 100vw" alt="Calculadora con costo en dólares, precio en pesos, comisión y precio sugerido" className="order-2 lg:order-1" />
              <div className="order-1 lg:order-2"><H2 className="sm:text-4xl">Poné precio sabiendo cuánto deja</H2><p className="mt-5 leading-relaxed text-fg-2">Ingresás el costo y la cotización, elegís el margen que buscás y te sugiere el precio. Lo que uses en un pedido queda guardado en ese pedido: si mañana cambia el dólar, el mes pasado no se mueve.</p></div>
            </div>
            <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
              <div className="flex items-start justify-center gap-4 sm:gap-6">
                <Shot src={mobilePedido} sizes="260px" alt="Pedido visto desde el celular del vendedor" className="w-1/2 max-w-65 rounded-[1.6rem]" />
                <Shot src={mobileSeguimiento} sizes="260px" alt="Página de seguimiento que ve el comprador" className="mt-10 w-1/2 max-w-65 rounded-[1.6rem]" />
              </div>
              <div><H2 className="sm:text-4xl">Vos desde el celular, tu cliente desde su enlace</H2><p className="mt-5 leading-relaxed text-fg-2">Generás el mensaje de confirmación, de estado o de entrega con un toque. El comprador abre su seguimiento sin instalar nada ni crear una cuenta, y ve únicamente su pedido.</p></div>
            </div>
          </div>
        </section>

        <section className={`${wrap} pb-24 sm:pb-32`} aria-labelledby="mas"><h2 id="mas" className="font-display text-2xl font-semibold tracking-[-0.02em]">Y también</h2>
          <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{MORE.map(([t, d]) => <div key={t}><dt className="font-medium">{t}</dt><dd className="mt-1.5 text-sm leading-relaxed text-fg-2">{d}</dd></div>)}</dl>
        </section>

        <section className="border-y border-line bg-ink py-24 sm:py-28">
          <div className={`${wrap} grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]`}>
            <div><H2 className="sm:text-4xl">Lo que NexoPanel no hace, a propósito</H2><p className="mt-5 max-w-md leading-relaxed text-fg-2">En este rubro la confianza se pierde rápido. Preferimos límites claros antes que promesas.</p></div>
            <ul className="space-y-6">{[
              ["No da por bueno un pago", "Siempre hay una persona que comprueba la acreditación, y queda su nombre."],
              ["No guarda contraseñas ajenas", "Ni de cuentas de juego ni de tus proveedores."],
              ["No mueve dinero ni simula recargas", "Registra lo que vos hiciste. Si no pasó, no aparece."],
              ["No mezcla negocios", "Los datos de cada uno están separados en la propia base de datos, con reglas que se aplican en cada consulta."],
            ].map(([t, d]) => <li key={t} className="border-t border-line pt-5"><h3 className="font-display font-semibold">{t}</h3><p className="mt-1 text-sm text-fg-2">{d}</p></li>)}</ul>
          </div>
        </section>

        <section id="planes" className={`${wrap} scroll-mt-16 py-24 sm:py-32`}>
          <H2>Empezá gratis</H2><p className="mt-4 max-w-xl text-fg-2">Los planes pagos están en preparación. Cuando salgan, vas a decidir si te sirven: nada se cobra sin que lo elijas.</p>
          <div className="mt-12 grid overflow-hidden rounded-2xl border border-line lg:grid-cols-[1.25fr_1fr_1fr]">
            {PLANS.map((p) => (
              <div key={p.name} className={`flex flex-col border-line p-7 not-first:border-t lg:not-first:border-t-0 lg:not-first:border-l ${p.open ? "bg-panel" : ""}`}>
                <div className="flex items-baseline justify-between gap-3"><h3 className="font-display text-lg font-semibold">{p.name}</h3><span className={`text-xs ${p.open ? "text-ok" : "text-fg-3"}`}>{p.state}</span></div>
                <p className={`mt-6 font-display font-semibold tracking-[-0.02em] ${p.open ? "text-4xl" : "text-xl leading-10 text-fg-2"}`}>{p.price}</p><p className="mt-1 text-sm text-fg-3">{p.note}</p>
                <ul className="mt-7 flex-1 space-y-2.5 text-sm">{p.items.map((i) => <li key={i} className={`flex gap-2.5 ${p.open ? "" : "text-fg-2"}`}><Check className={`mt-0.5 size-4 shrink-0 ${p.open ? "text-violet-fg" : "text-fg-3"}`} aria-hidden />{i}</li>)}</ul>
                {p.open && <ButtonLink href="/registro" variant="primary" size="lg" className="mt-8">Crear cuenta gratis</ButtonLink>}
              </div>
            ))}
          </div>
        </section>

        <section id="preguntas" className={`${wrap} scroll-mt-16 pb-24 sm:pb-32`}>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]"><H2 className="sm:text-4xl">Preguntas frecuentes</H2>
            <div className="border-b border-line">{FAQ.map(([q, a]) => <details key={q} className="group border-t border-line"><summary className="flex list-none items-center justify-between gap-6 py-5 font-medium [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="relative size-3 shrink-0 before:absolute before:top-1/2 before:h-px before:w-full before:bg-fg-2 after:absolute after:left-1/2 after:h-full after:w-px after:bg-fg-2 after:transition-transform group-open:after:scale-y-0" /></summary><p className="max-w-2xl pb-6 text-[0.9375rem] leading-relaxed text-fg-2">{a}</p></details>)}</div>
          </div>
        </section>

        <section className="border-t border-line bg-ink"><div className={`${wrap} flex flex-col items-start gap-8 py-20 sm:py-24 md:flex-row md:items-end md:justify-between`}><H2 className="max-w-xl">Cargá un pedido de prueba y mirá qué te queda</H2><div className="flex flex-wrap items-start gap-3"><DemoButton variant="primary" size="lg">Probar la demo</DemoButton><ButtonLink href="/registro" size="lg">Crear cuenta</ButtonLink></div></div></section>
      </main>

      <footer className="border-t border-line"><div className={`${wrap} flex flex-col gap-6 py-10 text-sm text-fg-3 md:flex-row md:items-center md:justify-between`}><Logo className="text-fg" /><p className="max-w-lg text-xs leading-relaxed">NexoPanel es una herramienta de gestión independiente. No está afiliada a Garena, Roblox, WhatsApp ni a los emisores de gift cards; sus nombres se usan sólo para describir qué se vende.</p><nav className="flex gap-5"><Link href="/ingresar" className="hover:text-fg">Ingresar</Link><Link href="/registro" className="hover:text-fg">Crear cuenta</Link></nav></div></footer>
    </div>
  );
}
