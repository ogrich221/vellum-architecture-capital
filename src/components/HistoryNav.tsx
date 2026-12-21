import { useRouter } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HistoryNav({ fallbackTo = "/" }: { fallbackTo?: "/" | "/auth" }) {
  const router = useRouter();

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.history.back();
      return;
    }
    void router.navigate({ to: fallbackTo });
  }

  function handleForward() {
    if (typeof window !== "undefined") {
      router.history.forward();
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5" aria-label="History navigation">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="bg-transparent"
        onClick={handleBack}
        aria-label="Go back"
        title="Back"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        <span className="hidden sm:inline">Back</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="bg-transparent"
        onClick={handleForward}
        aria-label="Go forward"
        title="Forward"
      >
        <span className="hidden sm:inline">Forward</span>
        <ArrowRight size={15} aria-hidden="true" />
      </Button>
    </div>
  );
}
