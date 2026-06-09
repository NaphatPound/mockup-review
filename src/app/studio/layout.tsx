import Link from "next/link";
import { ArrowLeft, Wand2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Toasts } from "@/components/Toasts";

export const metadata = {
  title: "Mockup Studio — PLOY",
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen flex-col bg-gray-100">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3 sm:px-4">
        <Logo />
        <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-600">
          <Wand2 size={15} className="text-ploy" /> Mockup Studio
        </span>
        <Link
          href="/pos/dashboard"
          className="ml-auto flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft size={15} /> กลับ PLOY
        </Link>
      </header>
      <main className="min-h-0 flex-1 overflow-auto">{children}</main>
      <Toasts />
    </div>
  );
}
