import { TopHeader } from "@/components/TopHeader";
import { Sidebar } from "@/components/Sidebar";
import { ModalHost } from "@/components/ModalHost";
import { CommentSystem } from "@/components/comments/CommentSystem";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopHeader />
      <div className="flex flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
      <ModalHost />
      <CommentSystem />
    </div>
  );
}
