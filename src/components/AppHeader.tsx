import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { HistoryNav } from "@/components/HistoryNav";

export function BrandLink() {
  return (
    <Link to="/" className="brand" aria-label="Vellum Capital home">
      <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="var(--primary)" />
        <path d="M8 9.5l8 13 8-13" fill="none" stroke="var(--primary-foreground)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="brand-name">VELLUM<span className="brand-caption">CAPITAL</span></span>
    </Link>
  );
}

const tabClass =
  "border-b-2 border-transparent px-1 py-3 text-sm font-medium text-muted-foreground hover:text-foreground data-[status=active]:border-primary data-[status=active]:text-foreground";

export function AppHeader({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-deep/75 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex h-[72px] items-center justify-between gap-4">
          <BrandLink />
          <div className="flex items-center gap-2">
            <HistoryNav fallbackTo="/" />
            <Button variant="outline" size="sm" className="border-white/15 bg-white/[0.03] backdrop-blur-sm hover:bg-white/[0.08]" onClick={handleSignOut}>
              <LogOut aria-hidden="true" /> Sign out
            </Button>
          </div>
        </div>
        <nav aria-label="Account navigation" className="flex gap-6">
          {isAdmin ? (
            <Link to="/admin" className={tabClass}>Admin dashboard</Link>
          ) : (
            <Link to="/account" className={tabClass}>My profile</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
