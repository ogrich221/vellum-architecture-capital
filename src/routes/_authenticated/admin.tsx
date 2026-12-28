import { createFileRoute, redirect } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Ban, Check, Clock, Eye, Minus, MoreHorizontal, Pencil, Plus, RotateCcw, Search, ShieldCheck, Trash2, UserCheck, UserPlus, Users, UserX, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CLIENTS_PAGE_SIZE, computeNextBalance, createClientSchema, MIN_PASSWORD_LENGTH, type ClientTransaction, type WalletKey } from "@/lib/account-rules";
import { adjustClientBalance, approveClient, completeTransaction, createClient, listClients, removeClient, setClientStatus, updateTransaction, type ClientProfile } from "@/lib/clients.functions";
import { AppHeader } from "@/components/AppHeader";
import { JourneyEnquiries } from "@/components/JourneyEnquiries";
import { PasswordInput } from "@/components/PasswordInput";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type StatusFilter = "all" | "pending" | "active" | "suspended";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { q?: string; status?: "pending" | "active" | "suspended"; page?: number } => {
    const q = search["q"];
    const status = search["status"];
    const page = Number(search["page"]);
    return {
      ...(typeof q === "string" && q ? { q: q.slice(0, 60) } : typeof q === "number" ? { q: String(q) } : {}),
      ...(status === "pending" || status === "active" || status === "suspended" ? { status } : {}),
      ...(Number.isInteger(page) && page > 1 ? { page } : {}),
    };
  },
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (data !== true) throw redirect({ to: "/account" });
  },
  head: () => ({
    meta: [
      { title: "Client accounts — ZORVENTA CAPITAL" },
      { name: "description", content: "Manage ZORVENTA CAPITAL client accounts." },
      { property: "og:title", content: "Client accounts — ZORVENTA CAPITAL" },
      { property: "og:description", content: "Manage ZORVENTA CAPITAL client accounts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const usdFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

const WALLET_OPTIONS: { key: WalletKey; label: string }[] = [
  { key: "available_balance", label: "Available Funds Balance" },
  { key: "total_deposit_balance", label: "Total Deposit Balance" },
  { key: "total_mining_balance", label: "Total Mining Balance" },
  { key: "total_withdraw_balance", label: "Total Withdraw Balance" },
  { key: "interest_wallet", label: "Interest Wallet" },
];

function toDatetimeLocalValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function walletValueFor(client: ClientProfile | null, key: WalletKey): number {
  if (!client) return 0;
  const b = client.balances;
  if (!b) return key === "available_balance" ? (client.available_balance ?? 0) : 0;
  if (key === "available_balance") return b.availableFunds;
  if (key === "total_deposit_balance") return b.totalDeposit;
  if (key === "total_mining_balance") return b.totalMining;
  if (key === "total_withdraw_balance") return b.totalWithdraw;
  return b.interestWallet;
}

function initialsOf(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}` : (parts[0] ?? email).slice(0, 2);
  return letters.toUpperCase();
}

function StatusBadge({ status, approvalStatus }: { status: string; approvalStatus?: "pending" | "approved" | undefined }) {
  if (status === "suspended") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">
        <span className="size-1.5 rounded-full bg-destructive" />
        Suspended
      </span>
    );
  }
  if (approvalStatus === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
        <span className="size-1.5 rounded-full bg-amber-300" />
        Pending approval
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
      <span className="size-1.5 rounded-full bg-primary" />
      Active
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
  const [adjusting, setAdjusting] = useState<ClientProfile | null>(null);
  const [balanceOp, setBalanceOp] = useState<"increase" | "decrease">("increase");
  const [balanceWallet, setBalanceWallet] = useState<WalletKey>("available_balance");
  const [balanceAmount, setBalanceAmount] = useState("1000");
  const [balanceNarration, setBalanceNarration] = useState("");
  const [balanceDateTime, setBalanceDateTime] = useState("");
  const [editingTx, setEditingTx] = useState<{ client: ClientProfile; tx: ClientTransaction } | null>(null);
  const [editTxDateTime, setEditTxDateTime] = useState("");
  const [editTxNarration, setEditTxNarration] = useState("");
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newBalance, setNewBalance] = useState("0");
  const [createError, setCreateError] = useState("");

  const list = useServerFn(listClients);
  const create = useServerFn(createClient);
  const approve = useServerFn(approveClient);
  const adjustBalance = useServerFn(adjustClientBalance);
  const finishTx = useServerFn(completeTransaction);
  const editTx = useServerFn(updateTransaction);
  const changeStatus = useServerFn(setClientStatus);
  const remove = useServerFn(removeClient);

  const query = useQuery({
    queryKey: ["admin", "clients", q, status, page],
    queryFn: () => list({ data: { q, status, page } }),
    placeholderData: keepPreviousData,
  });

  const action = useMutation({
    mutationFn: async (input: { client: ClientProfile; action: "approve" | "suspend" | "reactivate" | "remove" }) => {
      const result =
        input.action === "remove"
          ? await remove({ data: { userId: input.client.id } })
          : input.action === "approve"
            ? await approve({ data: { userId: input.client.id } })
            : await changeStatus({ data: { userId: input.client.id, status: input.action === "suspend" ? "suspended" : "active" } });
      if (!result.ok) throw new Error(result.error);
      return input;
    },
    onSuccess: async (input) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      const name = input.client.full_name || input.client.email;
      toast.success(
        input.action === "remove"
          ? `${name} was removed`
          : input.action === "approve"
            ? `${name} was approved`
            : input.action === "suspend"
              ? `${name} was suspended`
              : `${name} was reactivated`,
      );
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "That didn't work. Please try again."),
    onSettled: () => setConfirming(null),
  });

  const balanceMutation = useMutation({
    mutationFn: async (input: {
      client: ClientProfile;
      operation: "increase" | "decrease";
      amount: number;
      wallet: WalletKey;
      narration?: string;
      createdAt?: string;
    }) => {
      const result = await adjustBalance({
        data: {
          userId: input.client.id,
          operation: input.operation,
          amount: input.amount,
          wallet: input.wallet,
          ...(input.narration ? { narration: input.narration } : {}),
          ...(input.createdAt ? { createdAt: new Date(input.createdAt).toISOString() } : {}),
        },
      });
      if (!result.ok) throw new Error(result.error);
      return { ...input, balance: result.balance ?? 0 };
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      const name = result.client.full_name || result.client.email;
      const walletLabel = WALLET_OPTIONS.find((w) => w.key === result.wallet)?.label ?? "Balance";
      toast.success(`${name} ${walletLabel} updated to ${usdFormat.format(result.balance)}`);
      setAdjusting(null);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update balance."),
  });

  const editTxMutation = useMutation({
    mutationFn: async (input: { client: ClientProfile; transactionId: string; createdAt: string; narration: string }) => {
      const result = await editTx({
        data: {
          userId: input.client.id,
          transactionId: input.transactionId,
          createdAt: new Date(input.createdAt).toISOString(),
          narration: input.narration,
        },
      });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      setEditingTx(null);
      setViewing(null);
      toast.success("Transaction date, time, and narration updated");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update transaction."),
  });

  const completeTxMutation = useMutation({
    mutationFn: async (input: { client: ClientProfile; transactionId: string }) => {
      const result = await finishTx({ data: { userId: input.client.id, transactionId: input.transactionId } });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      setViewing(null);
      toast.success("Transaction marked as completed");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not complete transaction."),
  });

  const createMutation = useMutation({
    mutationFn: async (input: { full_name: string; email: string; password: string; initial_balance: number }) => {
      const result = await create({ data: input });
      if (!result.ok) throw new Error(result.error);
      return input;
    },
    onSuccess: async (input) => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.success(`Created account for ${input.full_name}`);
      setCreatingOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewBalance("0");
      setCreateError("");
    },
    onError: (error) => setCreateError(error instanceof Error ? error.message : "Could not create user."),
  });

  function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    setCreateError("");
    const parsed = createClientSchema.safeParse({
      full_name: newName,
      email: newEmail,
      password: newPassword,
      initial_balance: Number(newBalance || 0),
    });
    if (!parsed.success) {
      setCreateError(parsed.error.issues[0]?.message ?? "Check the form fields and try again.");
      return;
    }
    createMutation.mutate(parsed.data);
  }

  function openBalanceDialog(client: ClientProfile, operation: "increase" | "decrease" = "increase") {
    setAdjusting(client);
    setBalanceOp(operation);
    setBalanceWallet("available_balance");
    setBalanceAmount("1000");
    setBalanceNarration("");
    setBalanceDateTime(toDatetimeLocalValue());
  }

  function openEditTxDialog(client: ClientProfile, tx: ClientTransaction) {
    setEditingTx({ client, tx });
    setEditTxDateTime(toDatetimeLocalValue(tx.createdAt));
    setEditTxNarration(tx.narration ?? "");
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    void navigate({ to: ".", search: (previous) => ({ ...(previous.status ? { status: previous.status } : {}), ...(term.trim() ? { q: term.trim() } : {}) }) });
  }

  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.matching / CLIENTS_PAGE_SIZE)) : 1;
  const stats = [
    { label: "Total clients", value: data?.stats.total, icon: Users },
    { label: "Pending approval", value: data?.stats.pending, icon: Clock },
    { label: "Active", value: data?.stats.active, icon: UserCheck },
    { label: "Suspended", value: data?.stats.suspended, icon: UserX },
  ];

  return (
    <div className="min-h-screen bg-[radial-gradient(900px_420px_at_85%_-10%,oklch(0.78_0.15_158/0.12),transparent_70%),radial-gradient(700px_380px_at_8%_20%,oklch(0.6_0.118_184.7/0.09),transparent_65%)]">
      <AppHeader isAdmin />
      <main className="mx-auto grid max-w-6xl gap-7 px-5 py-8 sm:px-8 sm:py-10">
        <JourneyEnquiries />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid gap-1.5">
            <div className="eyebrow">
              <span className="status-dot" aria-hidden="true" />
              Administrator console
            </div>
            <h1 className="text-3xl sm:text-4xl">Client directory</h1>
            <p className="text-sm text-muted-foreground">Oversee registered client accounts, access status, and profile records.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-card/55 px-3.5 py-1.5 font-mono text-xs text-muted-foreground backdrop-blur-md">
              <ShieldCheck size={14} className="text-primary" aria-hidden="true" />
              <span>Elevated access</span>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setCreateError("");
                setCreatingOpen(true);
              }}
            >
              <UserPlus size={15} aria-hidden="true" />
              Create user
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((item) => (
            <div
              key={item.label}
              className="grid gap-3 rounded-2xl border border-white/10 bg-card/55 p-5 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.65),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-md transition-colors hover:border-primary/35"
            >
              <dt className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <span>{item.label}</span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                  <item.icon size={15} aria-hidden="true" />
                </span>
              </dt>
              <dd className="font-display text-3xl font-medium tracking-tight tabular-nums">{item.value ?? "–"}</dd>
            </div>
          ))}
        </dl>

        <section className="grid gap-5 rounded-2xl border border-white/10 bg-card/55 p-4 shadow-[0_28px_70px_-30px_rgba(0,0,0,0.75),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl sm:p-6">
          <div className="grid gap-3 rounded-xl border border-white/10 bg-deep/60 p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <form onSubmit={handleSearch} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" role="search">
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input aria-label="Search clients" placeholder="Search by name or email" className="border-white/10 bg-background/60 pl-9 backdrop-blur-sm" value={term} onChange={(event) => setTerm(event.target.value)} />
              </div>
              <Button type="submit" variant="secondary" className="border border-white/10 bg-white/[0.06] hover:bg-white/[0.12]">Search</Button>
            </form>
            <Select value={status} onValueChange={(value) => void navigate({ to: ".", search: (previous) => ({ ...(previous.q ? { q: previous.q } : {}), ...(value === "pending" || value === "active" || value === "suspended" ? { status: value } : {}) }) })}>
              <SelectTrigger aria-label="Filter by status" className="border-white/10 bg-background/60 backdrop-blur-sm sm:w-44"><SelectValue /></SelectTrigger>
              <SelectContent className="border-white/15 bg-card/90 backdrop-blur-xl">
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending approval</SelectItem>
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
                    <TableHead>Available balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.clients.map((client) => {
                    const isSelf = client.id === data.currentUserId;
                    return (
                      <TableRow key={client.id} className="border-white/10 transition-colors hover:bg-white/[0.03]">
                        <TableCell className="max-w-[260px]">
                          <div className="flex items-center gap-3">
                            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] font-mono text-xs font-medium text-foreground">
                              {initialsOf(client.full_name, client.email)}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-medium">{client.full_name || "Name not provided"}{isSelf && <span className="text-muted-foreground"> (you)</span>}</div>
                              <div className="truncate text-xs text-muted-foreground">{client.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground md:table-cell">{[client.city, client.country].filter(Boolean).join(", ") || "—"}</TableCell>
                        <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">{dateFormat.format(new Date(client.created_at))}</TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-sm tabular-nums">
                          <div>{usdFormat.format(client.balances?.totalBalance ?? client.available_balance ?? 0)}</div>
                          {(client.transactions ?? []).some((tx) => tx.status !== "Completed") && (
                            <span className="text-[11px] text-amber-300">Pending request</span>
                          )}
                        </TableCell>
                        <TableCell><StatusBadge status={client.status} approvalStatus={client.approval_status} /></TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1.5">
                            {!isSelf && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 border-white/15 bg-white/[0.04] px-2 text-xs hover:bg-white/[0.1]"
                                onClick={() => openBalanceDialog(client, "increase")}
                                aria-label={`Adjust balance for ${client.full_name || client.email}`}
                              >
                                <Wallet size={12} aria-hidden="true" />
                                <span className="hidden lg:inline">Balance</span>
                              </Button>
                            )}
                            {!isSelf && client.approval_status === "pending" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 border-primary/40 bg-primary/10 px-2.5 text-xs text-primary hover:bg-primary hover:text-primary-foreground"
                                disabled={action.isPending}
                                onClick={() => action.mutate({ client, action: "approve" })}
                              >
                                Approve
                              </Button>
                            )}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" aria-label={`Actions for ${client.full_name || client.email}`}><MoreHorizontal aria-hidden="true" /></Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => setViewing(client)}><Eye aria-hidden="true" /> View details</DropdownMenuItem>
                                {!isSelf && (
                                  <>
                                    <DropdownMenuItem onSelect={() => openBalanceDialog(client, "increase")}><Plus aria-hidden="true" /> Increase balance</DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => openBalanceDialog(client, "decrease")}><Minus aria-hidden="true" /> Decrease balance</DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    {client.approval_status === "pending" && (
                                      <DropdownMenuItem onSelect={() => action.mutate({ client, action: "approve" })}><UserCheck aria-hidden="true" /> Approve account</DropdownMenuItem>
                                    )}
                                    {client.status === "suspended" ? (
                                      <DropdownMenuItem onSelect={() => action.mutate({ client, action: "reactivate" })}><UserCheck aria-hidden="true" /> Reactivate account</DropdownMenuItem>
                                    ) : (
                                      <DropdownMenuItem onSelect={() => setConfirming({ client, action: "suspend" })}><Ban aria-hidden="true" /> Suspend account</DropdownMenuItem>
                                    )}
                                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirming({ client, action: "remove" })}><Trash2 aria-hidden="true" /> Delete user</DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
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

      <Dialog open={creatingOpen} onOpenChange={(open) => { if (!open && !createMutation.isPending) setCreatingOpen(false); }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] border-white/15 bg-card/85 backdrop-blur-xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="!mt-0 !text-xl">Create client user</DialogTitle>
            <DialogDescription>
              Provision a pre-approved ZORVENTA CAPITAL client profile with immediate portal access.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={handleCreateSubmit} noValidate>
            {createError && (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {createError}
              </p>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="create-full-name">Full name</Label>
              <Input
                id="create-full-name"
                placeholder="Henrik Lindqvist"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="create-email">Email address</Label>
              <Input
                id="create-email"
                type="email"
                placeholder="client@institution.com"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="create-password">Temporary password</Label>
              <PasswordInput
                id="create-password"
                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="create-balance">Initial available balance (USD)</Label>
              <Input
                id="create-balance"
                type="number"
                min="0"
                step="0.01"
                value={newBalance}
                onChange={(event) => setNewBalance(event.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" className="bg-transparent" disabled={createMutation.isPending} onClick={() => setCreatingOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating…" : "Create user"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={viewing !== null} onOpenChange={(open) => { if (!open) setViewing(null); }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] border-white/15 bg-card/85 backdrop-blur-xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="!mt-0 !text-xl">{viewing?.full_name || "Name not provided"}</DialogTitle>
            <DialogDescription>{viewing?.email}</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="grid max-h-[70vh] gap-4 overflow-y-auto pr-1">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2.5 text-sm">
                {([
                  ["Status", <StatusBadge key="s" status={viewing.status} approvalStatus={viewing.approval_status} />],
                  ["Total balance", usdFormat.format(viewing.balances?.totalBalance ?? viewing.available_balance ?? 0)],
                  ["Available funds", usdFormat.format(viewing.balances?.availableFunds ?? viewing.available_balance ?? 0)],
                  ["Total deposit", usdFormat.format(viewing.balances?.totalDeposit ?? 0)],
                  ["Total mining", usdFormat.format(viewing.balances?.totalMining ?? 0)],
                  ["Total withdraw", usdFormat.format(viewing.balances?.totalWithdraw ?? 0)],
                  ["Interest wallet", usdFormat.format(viewing.balances?.interestWallet ?? 0)],
                  ["Referred by", viewing.referred_by || "—"],
                  ["Phone", viewing.phone || "—"],
                  ["Country", viewing.country || "—"],
                  ["City", viewing.city || "—"],
                  ["Occupation", viewing.occupation || "—"],
                  ["Area of interest", viewing.investment_focus || "—"],
                  ["Joined", dateFormat.format(new Date(viewing.created_at))],
                ] as const).map(([label, value]) => (
                  <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd className="break-words">{value}</dd></div>
                ))}
              </dl>

              {(viewing.transactions?.length ?? 0) > 0 && (
                <div className="grid gap-2 border-t border-white/10 pt-3">
                  <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Recent transactions</div>
                  <div className="grid gap-2">
                    {viewing.transactions!.slice(0, 6).map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-deep/60 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-medium capitalize text-foreground">{tx.type} · {usdFormat.format(tx.amount)}</div>
                          <div className="truncate text-muted-foreground">
                            {tx.narration ? `${tx.narration} · ` : ""}{tx.channel} · {tx.reference} · {tx.status}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditTxDialog(viewing, tx)}
                            className="h-7 border-white/15 bg-white/[0.04] px-2 text-xs hover:bg-white/[0.1]"
                            aria-label={`Edit transaction ${tx.reference}`}
                          >
                            <Pencil size={11} aria-hidden="true" /> Edit
                          </Button>
                          {tx.status !== "Completed" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={completeTxMutation.isPending}
                              onClick={() => completeTxMutation.mutate({ client: viewing, transactionId: tx.id })}
                              className="h-7 border-primary/40 bg-primary/10 px-2.5 text-xs text-primary hover:bg-primary hover:text-primary-foreground"
                            >
                              <Check size={12} aria-hidden="true" /> Complete
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={adjusting !== null} onOpenChange={(open) => { if (!open && !balanceMutation.isPending) setAdjusting(null); }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] border-white/15 bg-card/85 backdrop-blur-xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="!mt-0 !text-xl">Adjust wallet balance</DialogTitle>
            <DialogDescription>
              {adjusting?.full_name || adjusting?.email} · Current: {usdFormat.format(walletValueFor(adjusting, balanceWallet))}
            </DialogDescription>
          </DialogHeader>
          {adjusting && (() => {
            const parsedAmount = Number(balanceAmount);
            const currentWalletBalance = walletValueFor(adjusting, balanceWallet);
            const preview = computeNextBalance({
              currentBalance: currentWalletBalance,
              operation: balanceOp,
              amount: parsedAmount,
            });
            return (
              <form
                className="grid gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!preview.ok) return;
                  balanceMutation.mutate({
                    client: adjusting,
                    operation: balanceOp,
                    amount: parsedAmount,
                    wallet: balanceWallet,
                    ...(balanceNarration.trim() ? { narration: balanceNarration.trim() } : {}),
                    ...(balanceDateTime ? { createdAt: balanceDateTime } : {}),
                  });
                }}
              >
                <div className="grid gap-1.5">
                  <label htmlFor="balance-wallet" className="text-sm font-medium">Target wallet</label>
                  <Select value={balanceWallet} onValueChange={(value) => setBalanceWallet(value as WalletKey)}>
                    <SelectTrigger id="balance-wallet" className="border-white/10 bg-deep/70"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {WALLET_OPTIONS.map((w) => (
                        <SelectItem key={w.key} value={w.key}>{w.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-deep/70 p-1">
                  <button
                    type="button"
                    onClick={() => setBalanceOp("increase")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${balanceOp === "increase" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <Plus size={15} aria-hidden="true" /> Increase (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBalanceOp("decrease")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${balanceOp === "decrease" ? "bg-destructive text-destructive-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <Minus size={15} aria-hidden="true" /> Decrease (−)
                  </button>
                </div>

                <div className="grid gap-2">
                  <label htmlFor="balance-amount" className="text-sm font-medium">Amount (USD)</label>
                  <Input
                    id="balance-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={balanceAmount}
                    onChange={(event) => setBalanceAmount(event.target.value)}
                    className="tabular-nums"
                    required
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[500, 1000, 5000, 10000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBalanceAmount(String(preset))}
                        className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      >
                        ${preset.toLocaleString("en-US")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="balance-narration" className="text-sm font-medium">Narration (optional)</label>
                  <Input
                    id="balance-narration"
                    placeholder="e.g. Q4 Institutional Allocation"
                    value={balanceNarration}
                    onChange={(event) => setBalanceNarration(event.target.value)}
                    className="border-white/10 bg-deep/70"
                  />
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="balance-datetime" className="text-sm font-medium">Transaction date &amp; time</label>
                  <Input
                    id="balance-datetime"
                    type="datetime-local"
                    value={balanceDateTime}
                    onChange={(event) => setBalanceDateTime(event.target.value)}
                    className="border-white/10 bg-deep/70 tabular-nums"
                  />
                </div>

                <div className="rounded-lg border border-white/10 bg-deep/60 px-3.5 py-2.5 text-sm">
                  {preview.ok ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">New available balance</span>
                      <strong className="font-mono tabular-nums text-foreground">{usdFormat.format(preview.balance)}</strong>
                    </div>
                  ) : (
                    <p role="alert" className="text-destructive">{preview.error}</p>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" className="bg-transparent" disabled={balanceMutation.isPending} onClick={() => setAdjusting(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={!preview.ok || balanceMutation.isPending}>
                    {balanceMutation.isPending ? "Updating…" : balanceOp === "increase" ? "Increase balance" : "Decrease balance"}
                  </Button>
                </div>
              </form>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={editingTx !== null} onOpenChange={(open) => { if (!open && !editTxMutation.isPending) setEditingTx(null); }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] border-white/15 bg-card/85 backdrop-blur-xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="!mt-0 !text-xl">Edit transaction details</DialogTitle>
            <DialogDescription>
              {editingTx ? `${editingTx.tx.reference} · ${usdFormat.format(editingTx.tx.amount)}` : ""}
            </DialogDescription>
          </DialogHeader>
          {editingTx && (
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                editTxMutation.mutate({
                  client: editingTx.client,
                  transactionId: editingTx.tx.id,
                  createdAt: editTxDateTime,
                  narration: editTxNarration,
                });
              }}
            >
              <div className="grid gap-1.5">
                <Label htmlFor="edit-tx-datetime">Date &amp; time</Label>
                <Input
                  id="edit-tx-datetime"
                  type="datetime-local"
                  value={editTxDateTime}
                  onChange={(event) => setEditTxDateTime(event.target.value)}
                  className="border-white/10 bg-deep/70 tabular-nums"
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-tx-narration">Narration</Label>
                <Input
                  id="edit-tx-narration"
                  placeholder="Enter transaction narration"
                  value={editTxNarration}
                  onChange={(event) => setEditTxNarration(event.target.value)}
                  className="border-white/10 bg-deep/70"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" className="bg-transparent" disabled={editTxMutation.isPending} onClick={() => setEditingTx(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={editTxMutation.isPending}>
                  {editTxMutation.isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirming !== null} onOpenChange={(open) => { if (!open && !action.isPending) setConfirming(null); }}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] border-white/15 bg-card/85 backdrop-blur-xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="!mt-0 !text-xl">{confirming?.action === "remove" ? "Delete this user?" : "Suspend this account?"}</AlertDialogTitle>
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
              {action.isPending ? "Working…" : confirming?.action === "remove" ? "Delete user" : "Suspend account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
