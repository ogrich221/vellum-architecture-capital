import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Home, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { HistoryNav } from "@/components/HistoryNav";

export function BrandLink() {
  return (
    <Link to="/" className="brand" aria-label="ZORVENTA CAPITAL home">
      <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="var(--primary)" />
        <path d="M9 10h14L9 22h14" fill="none" stroke="var(--primary-foreground)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="brand-name">ZORVENTA<span className="brand-caption">CAPITAL</span></span>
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
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex min-h-[68px] items-center justify-between gap-3 py-2">
          <BrandLink />
          <div className="flex items-center gap-1.5 sm:gap-2">
            <HistoryNav fallbackTo="/" />
            <Button
              variant="outline"
              size="sm"
              className="min-h-9 border-white/15 bg-white/[0.03] px-2.5 backdrop-blur-sm hover:bg-white/[0.08] sm:px-3"
              onClick={handleSignOut}
              aria-label="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
        <nav aria-label="Account navigation" className="flex items-center gap-5 overflow-x-auto">
          <Link to="/" className={`${tabClass} inline-flex shrink-0 items-center gap-1.5`}>
            <Home size={14} aria-hidden="true" />
            <span>Home</span>
          </Link>
          {isAdmin ? (
            <Link to="/admin" className={`${tabClass} shrink-0`}>Admin dashboard</Link>
          ) : (
            <Link to="/account" className={`${tabClass} shrink-0`}>My profile</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
