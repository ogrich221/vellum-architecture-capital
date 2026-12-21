import { createFileRoute, redirect } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Ban, Eye, MoreHorizontal, RotateCcw, Search, Trash2, UserCheck, UserPlus, Users, UserX } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CLIENTS_PAGE_SIZE } from "@/lib/account-rules";
import { listClients, removeClient, setClientStatus, type ClientProfile } from "@/lib/clients.functions";
import { AppHeader } from "@/components/AppHeader";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type StatusFilter = "all" | "active" | "suspended";

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (search: Record<string, unknown>): { q?: string; status?: "active" | "suspended"; page?: number } => {
    const q = search["q"];
    const status = search["status"];
    const page = Number(search["page"]);
    return {
      ...(typeof q === "string" && q ? { q: q.slice(0, 60) } : typeof q === "number" ? { q: String(q) } : {}),
      ...(status === "active" || status === "suspended" ? { status } : {}),
      ...(Number.isInteger(page) && page > 1 ? { page } : {}),
    };
  },
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (data !== true) throw redirect({ to: "/account" });
  },
  head: () => ({
    meta: [
      { title: "Client accounts — Vellum Capital" },
      { name: "description", content: "Manage Vellum Capital client accounts." },
      { property: "og:title", content: "Client accounts — Vellum Capital" },
      { property: "og:description", content: "Manage Vellum Capital client accounts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function StatusBadge({ status }: { status: string }) {
  const suspended = status === "suspended";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${suspended ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-primary/40 bg-primary/10 text-primary"}`}>
      <span className={`size-1.5 rounded-full ${suspended ? "bg-destructive" : "bg-primary"}`} />
      {suspended ? "Suspended" : "Active"}
    </span>
  );
}

function AdminPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const q = search.q ?? "";
  const status: StatusFilter = search.status ?? "all";
  const page = search.page ?? 1;
  const [term, setTerm] = useState(q);
  const [viewing, setViewing] = useState<ClientProfile | null>(null);
  const [confirming, setConfirming] = useState<{ client: ClientProfile; action: "suspend" | "remove" } | null>(null);

  const list = useServerFn(listClients);
  const changeStatus = useServerFn(setClientStatus);
  const remove = useServerFn(removeClient);

  const query = useQuery({
    queryKey: ["admin", "clients", q, status, page],
    queryFn: () => list({ data: { q, status, page } }),
    placeholderData: keepPreviousData,
  });

  const action = useMutation({
    mutationFn: async (input: { client: ClientProfile; action: "suspend" | "reactivate" | "remove" }) => {
      const result =
        input.action === "remove"
          ? await remove({ data: { userId: input.client.id } })
          : await changeStatus({ data: { userId: input.client.id, status: input.action === "suspend" ? "suspended" : "active" } });
      if (!result.ok) throw new Error(result.error);
      return input;
    },
    onSuccess: async (input) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      const name = input.client.full_name || input.client.email;
      toast.success(input.action === "remove" ? `${name} was removed` : input.action === "suspend" ? `${name} was suspended` : `${name} was reactivated`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "That didn't work. Please try again."),
    onSettled: () => setConfirming(null),
  });

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    void navigate({ to: ".", search: (previous) => ({ ...(previous.status ? { status: previous.status } : {}), ...(term.trim() ? { q: term.trim() } : {}) }) });
  }

  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.matching / CLIENTS_PAGE_SIZE)) : 1;
  const stats = [
    { label: "Total clients", value: data?.stats.total, icon: Users },
    { label: "Active", value: data?.stats.active, icon: UserCheck },
    { label: "Suspended", value: data?.stats.suspended, icon: UserX },
    { label: "Joined in last 30 days", value: data?.stats.recent, icon: UserPlus },
  ];

  return (
    <div className="min-h-screen">
      <AppHeader isAdmin />
      <main className="mx-auto grid max-w-6xl gap-6 px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid gap-1">
          <div className="eyebrow">Admin dashboard</div>
          <h1 className="text-3xl">Client accounts</h1>
          <p className="text-sm text-muted-foreground">View every registered client, suspend access, or remove an account.</p>
        </div>

        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((item) => (
            <div key={item.label} className="grid gap-3 rounded-xl border border-border bg-card p-5">
              <dt className="flex items-center justify-between gap-2 text-sm text-muted-foreground">{item.label}<item.icon size={16} className="shrink-0 text-primary" aria-hidden="true" /></dt>
              <dd className="font-display text-3xl font-medium tabular-nums">{item.value ?? "–"}</dd>
            </div>
          ))}
        </dl>

        <section className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <form onSubmit={handleSearch} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" role="search">
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input aria-label="Search clients" placeholder="Search by name or email" className="pl-9" value={term} onChange={(event) => setTerm(event.target.value)} />
              </div>
              <Button type="submit" variant="secondary">Search</Button>
            </form>
            <Select value={status} onValueChange={(value) => void navigate({ to: ".", search: (previous) => ({ ...(previous.q ? { q: previous.q } : {}), ...(value === "active" || value === "suspended" ? { status: value } : {}) }) })}>
              <SelectTrigger aria-label="Filter by status" className="sm:w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {query.isError ? (
            <div className="grid justify-items-center gap-3 py-10 text-center">
              <p className="text-sm text-muted-foreground">Client accounts could not be loaded.</p>
              <Button variant="outline" className="bg-transparent" onClick={() => void query.refetch()}><RotateCcw aria-hidden="true" /> Try again</Button>
            </div>
          ) : !data ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading client accounts…</p>
          ) : data.clients.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{q || status !== "all" ? "No clients match this search." : "No clients have registered yet."}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead className="hidden md:table-cell">Location</TableHead>
                    <TableHead className="hidden sm:table-cell">Joined</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.clients.map((client) => {
                    const isSelf = client.id === data.currentUserId;
                    return (
                      <TableRow key={client.id}>
                        <TableCell className="max-w-[220px]">
                          <div className="truncate font-medium">{client.full_name || "Name not provided"}{isSelf && <span className="text-muted-foreground"> (you)</span>}</div>
                          <div className="truncate text-xs text-muted-foreground">{client.email}</div>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground md:table-cell">{[client.city, client.country].filter(Boolean).join(", ") || "—"}</TableCell>
                        <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">{dateFormat.format(new Date(client.created_at))}</TableCell>
                        <TableCell><StatusBadge status={client.status} /></TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label={`Actions for ${client.full_name || client.email}`}><MoreHorizontal aria-hidden="true" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => setViewing(client)}><Eye aria-hidden="true" /> View details</DropdownMenuItem>
                              {!isSelf && (
                                <>
                                  <DropdownMenuSeparator />
                                  {client.status === "suspended" ? (
                                    <DropdownMenuItem onSelect={() => action.mutate({ client, action: "reactivate" })}><UserCheck aria-hidden="true" /> Reactivate account</DropdownMenuItem>
                                  ) : (
                                    <DropdownMenuItem onSelect={() => setConfirming({ client, action: "suspend" })}><Ban aria-hidden="true" /> Suspend account</DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirming({ client, action: "remove" })}><Trash2 aria-hidden="true" /> Remove account</DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {data && data.matching > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>{data.matching} {data.matching === 1 ? "client" : "clients"} · page {Math.min(page, pages)} of {pages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="bg-transparent" disabled={page <= 1} onClick={() => void navigate({ to: ".", search: (previous) => { const { page: _page, ...rest } = previous; return page - 1 > 1 ? { ...rest, page: page - 1 } : rest; } })}>Previous</Button>
                <Button variant="outline" size="sm" className="bg-transparent" disabled={page >= pages} onClick={() => void navigate({ to: ".", search: (previous) => ({ ...previous, page: page + 1 }) })}>Next</Button>
              </div>
            </div>
          )}
        </section>
      </main>

      <Dialog open={viewing !== null} onOpenChange={(open) => { if (!open) setViewing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="!mt-0 !text-xl">{viewing?.full_name || "Name not provided"}</DialogTitle>
            <DialogDescription>{viewing?.email}</DialogDescription>
          </DialogHeader>
          {viewing && (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 text-sm">
              {([
                ["Status", <StatusBadge key="s" status={viewing.status} />],
                ["Phone", viewing.phone || "—"],
                ["Country", viewing.country || "—"],
                ["City", viewing.city || "—"],
                ["Occupation", viewing.occupation || "—"],
                ["Area of interest", viewing.investment_focus || "—"],
                ["Joined", dateFormat.format(new Date(viewing.created_at))],
                ["Last updated", dateFormat.format(new Date(viewing.updated_at))],
              ] as const).map(([label, value]) => (
                <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd className="break-words">{value}</dd></div>
              ))}
            </dl>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirming !== null} onOpenChange={(open) => { if (!open && !action.isPending) setConfirming(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="!mt-0 !text-xl">{confirming?.action === "remove" ? "Remove this account?" : "Suspend this account?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.action === "remove"
                ? `${confirming.client.full_name || confirming.client.email} and their profile will be permanently deleted. This can't be undone.`
                : `${confirming?.client.full_name || confirming?.client.email} won't be able to sign in until you reactivate the account.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={action.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={action.isPending}
              onClick={(event) => { event.preventDefault(); if (confirming) action.mutate(confirming); }}
            >
              {action.isPending ? "Working…" : confirming?.action === "remove" ? "Remove account" : "Suspend account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
