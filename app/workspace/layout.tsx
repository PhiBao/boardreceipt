import { TopBar } from "@/ui/top-bar";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <TopBar associationName="Cedar Trace HOA" />
      {children}
    </div>
  );
}
