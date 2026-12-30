import Link from "next/link";
import { Logo } from "@/components/ui/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-chrome">
      <header className="px-6 py-6"><Link href="/" aria-label="NexoPanel, portada"><Logo /></Link></header>
      <main className="flex flex-1 items-start justify-center px-4 pt-[6vh] pb-16"><div className="w-full max-w-sm">{children}</div></main>
    </div>
  );
}
