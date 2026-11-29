import { TopBar } from "@/ui/top-bar";
import { workspaceContext } from "@/workspace/context";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const context = await workspaceContext();
  return (
    <div className="min-h-screen">
      <TopBar associationName={context.associationName} />
      {children}
    </div>
  );
}
