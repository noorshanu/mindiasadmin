import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import PageMeta from "../components/common/PageMeta";
import PageBreadcrumb from "../components/common/PageBreadCrumb";
import Button from "../components/ui/button/Button";
import Input from "../components/form/input/InputField";
import Label from "../components/form/Label";
import { AdminDialog } from "../components/ui/modal/AdminDialog";
import {
  API_BASE,
  addSubscriptionWhitelist,
  fetchAdminEntitlements,
  fetchAdminSubscriptionPayments,
  fetchSubscriptionWhitelist,
  fetchUser,
  grantSubscriptionByEmail,
  refundSubscriptionPayment,
  removeSubscriptionWhitelist,
  revokeSubscription,
  type AdminEntitlementRow,
  type AdminSubscriptionPaymentRow,
  type SubscriptionWhitelistRow,
} from "../lib/api";

const GRANT_SKUS: { value: string; label: string }[] = [
  { value: "therapist_pro_day", label: "Psyche Lens — 24h pass (₹29)" },
  { value: "best_friend_day", label: "Best Friend — 24h pass (₹29)" },
  { value: "calm_monk_day", label: "Calm Monk — 24h pass (₹49)" },
  { value: "tough_coach_day", label: "Tough Coach — 24h pass (₹49)" },
  { value: "journal_month", label: "Journal — 30 days (₹149)" },
  { value: "positive_psych_session", label: "Positive psych — 1 session (₹9)" },
  { value: "vr_session_30min", label: "VR — 1 session (₹199)" },
  { value: "all_features_1m", label: "All Features — 1 month" },
  { value: "all_features_3m", label: "All Features — 3 months" },
  { value: "all_features_6m", label: "All Features — 6 months" },
  { value: "platinum_1m", label: "Platinum — 1 month" },
  { value: "platinum_3m", label: "Platinum — 3 months" },
  { value: "platinum_6m", label: "Platinum — 6 months" },
];

function formatInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function formatDt(v: string | null | undefined) {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  } catch {
    return v;
  }
}

export default function SubscriptionsManagement() {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<"entitlements" | "payments" | "whitelist">("whitelist");
  const [emailFilter, setEmailFilter] = useState(searchParams.get("email") || "");
  const [skuFilter, setSkuFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [entRows, setEntRows] = useState<AdminEntitlementRow[]>([]);
  const [payRows, setPayRows] = useState<AdminSubscriptionPaymentRow[]>([]);
  const [entPage, setEntPage] = useState(1);
  const [payPage, setPayPage] = useState(1);
  const [entTotalPages, setEntTotalPages] = useState(1);
  const [payTotalPages, setPayTotalPages] = useState(1);

  const [loading, setLoading] = useState(false);
  const [wlLoading, setWlLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wlError, setWlError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [grantEmail, setGrantEmail] = useState(searchParams.get("email") || "");
  const [grantSku, setGrantSku] = useState("all_features_1m");
  const [grantNote, setGrantNote] = useState("Complimentary SKU (expires per package)");
  const [grantExpires, setGrantExpires] = useState("");
  const [grantSubmitting, setGrantSubmitting] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<AdminEntitlementRow | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminSubscriptionPaymentRow | null>(null);
  const [refundNote, setRefundNote] = useState("");
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const [wlRows, setWlRows] = useState<SubscriptionWhitelistRow[]>([]);
  const [wlPage, setWlPage] = useState(1);
  const [wlTotalPages, setWlTotalPages] = useState(1);
  const [wlSearch, setWlSearch] = useState("");
  const [wlEmail, setWlEmail] = useState(searchParams.get("email") || "");
  const [wlNote, setWlNote] = useState("Testing user — full free access");
  const [wlSubmitting, setWlSubmitting] = useState(false);

  const loadEntitlements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminEntitlements({
        page: entPage,
        limit: 20,
        email: emailFilter.trim() || undefined,
        sku: skuFilter.trim() || undefined,
        status: statusFilter.trim() || undefined,
      });
      setEntRows(res.data);
      setEntTotalPages(res.pagination.totalPages || 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load entitlements");
    } finally {
      setLoading(false);
    }
  }, [entPage, emailFilter, skuFilter, statusFilter]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminSubscriptionPayments({
        page: payPage,
        limit: 20,
        email: emailFilter.trim() || undefined,
      });
      setPayRows(res.data);
      setPayTotalPages(res.pagination.totalPages || 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load payments");
    } finally {
      setLoading(false);
    }
  }, [payPage, emailFilter]);

  const loadWhitelist = useCallback(async () => {
    setWlLoading(true);
    setWlError(null);
    try {
      const res = await fetchSubscriptionWhitelist({
        page: wlPage,
        limit: 30,
        search: wlSearch.trim() || undefined,
      });
      setWlRows(res.data);
      setWlTotalPages(res.pagination.totalPages || 1);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load whitelist";
      setWlError(
        `${msg} — Confirm backend is deployed and admin API is ${API_BASE} (sidebar → Subscriptions).`,
      );
      setWlRows([]);
    } finally {
      setWlLoading(false);
    }
  }, [wlPage, wlSearch]);

  useEffect(() => {
    const pre = searchParams.get("email");
    const preUserId = searchParams.get("userId");
    if (pre) {
      setEmailFilter(pre);
      setGrantEmail(pre);
      setWlEmail(pre);
    }
    if (preUserId) {
      void fetchUser(preUserId)
        .then((u) => {
          if (u.data.email) {
            setWlEmail(u.data.email);
            setGrantEmail(u.data.email);
            setEmailFilter(u.data.email);
          }
        })
        .catch(() => {
          /* user may only have userId in URL */
        });
    }
  }, [searchParams]);

  useEffect(() => {
    void loadWhitelist();
  }, [loadWhitelist]);

  useEffect(() => {
    if (tab === "entitlements") void loadEntitlements();
    else if (tab === "payments") void loadPayments();
    else void loadWhitelist();
  }, [tab, loadEntitlements, loadPayments, loadWhitelist]);

  const handleWhitelistAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = wlEmail.trim().toLowerCase();
    if (!email) return;
    setWlSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const linkedUserId = searchParams.get("userId")?.trim() || undefined;
      const res = await addSubscriptionWhitelist({
        email,
        ...(linkedUserId ? { userId: linkedUserId } : {}),
        note: wlNote.trim() || undefined,
      });
      setSuccess(typeof res.message === "string" ? res.message : "Email whitelisted");
      setTab("whitelist");
      setWlPage(1);
      await loadWhitelist();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Whitelist add failed");
    } finally {
      setWlSubmitting(false);
    }
  };

  const handleWhitelistRemove = async (row: SubscriptionWhitelistRow) => {
    if (!window.confirm(`Remove ${row.email} from free-access whitelist?`)) return;
    setError(null);
    setSuccess(null);
    try {
      await removeSubscriptionWhitelist(row.id);
      setSuccess("Removed from whitelist");
      await loadWhitelist();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remove failed");
    }
  };

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = grantEmail.trim().toLowerCase();
    if (!email || !grantSku) return;
    setGrantSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await grantSubscriptionByEmail({
        email,
        sku: grantSku,
        note: grantNote.trim() || undefined,
        expiresAt: grantExpires.trim() ? new Date(grantExpires).toISOString() : undefined,
      });
      setSuccess(
        (typeof res.message === "string" ? res.message : "SKU granted") +
          " — See Entitlements tab (not the free whitelist list above).",
      );
      setTab("entitlements");
      setEntPage(1);
      await loadEntitlements();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Grant failed");
    } finally {
      setGrantSubmitting(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setActionSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await revokeSubscription(revokeTarget.id);
      setSuccess("Entitlement revoked");
      setRevokeTarget(null);
      await loadEntitlements();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed");
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleRefund = async () => {
    if (!refundTarget) return;
    setActionSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await refundSubscriptionPayment({
        paymentId: refundTarget.id,
        note: refundNote.trim() || undefined,
      });
      setSuccess("Refund processed via Razorpay");
      setRefundTarget(null);
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refund failed");
    } finally {
      setActionSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Subscriptions | Admin"
        description="Grant, revoke, and refund user subscriptions"
      />
      <PageBreadcrumb pageTitle="Subscriptions & billing" />

      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">
            {success}
          </div>
        )}

        <p className="text-xs text-gray-500 dark:text-gray-400">
          API: <span className="font-mono">{API_BASE}</span> — list &amp; free access live here, not under Entitlements.
        </p>

        <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/40 p-6 shadow-sm dark:border-emerald-800 dark:bg-emerald-950/30">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            1. Free forever — tester whitelist
          </h2>
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
            Use this for existing test users. <strong>Same email as app login.</strong> Platinum-level access
            (all chat, journal, psych, VR). No payment. Remove = user pays like everyone else.
          </p>
          <p className="mt-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
            Not the same as &quot;Grant access&quot; below — that grants a time-limited package and shows under Entitlements.
          </p>
          {wlError && (
            <div className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-900/30 dark:text-red-200">
              {wlError}
            </div>
          )}
          <form onSubmit={handleWhitelistAdd} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label>Login email (existing user)</Label>
              <Input
                type="email"
                value={wlEmail}
                onChange={(e) => setWlEmail(e.target.value)}
                placeholder="tester@example.com"
              />
            </div>
            <div className="flex-1">
              <Label>Note</Label>
              <Input value={wlNote} onChange={(e) => setWlNote(e.target.value)} />
            </div>
            <Button type="submit" disabled={wlSubmitting} className="bg-emerald-600 text-white shrink-0">
              {wlSubmitting ? "Saving…" : "Give free access"}
            </Button>
          </form>

          <div className="mt-6 border-t border-emerald-200 pt-4 dark:border-emerald-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Whitelisted users ({wlRows.length})
              </h3>
              <div className="flex gap-2">
                <Input
                  value={wlSearch}
                  onChange={(e) => setWlSearch(e.target.value)}
                  placeholder="Search email…"
                  className="max-w-xs"
                />
                <Button type="button" variant="outline" onClick={() => void loadWhitelist()}>
                  Refresh list
                </Button>
              </div>
            </div>
            <WhitelistTable
              loading={wlLoading}
              rows={wlRows}
              page={wlPage}
              totalPages={wlTotalPages}
              onPageChange={setWlPage}
              onRemove={(row) => void handleWhitelistRemove(row)}
              formatDt={formatDt}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">2. Grant paid package (SKU, may expire)</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Razorpay-style entitlement with expiry/credits. Listed under <strong>Entitlements</strong> tab — not the free whitelist.
          </p>
          <form onSubmit={handleGrant} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label>User email</Label>
              <Input
                type="email"
                value={grantEmail}
                onChange={(e) => setGrantEmail(e.target.value)}
                placeholder="user@example.com"
              />
            </div>
            <div>
              <Label>Package (SKU)</Label>
              <select
                value={grantSku}
                onChange={(e) => setGrantSku(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                {GRANT_SKUS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Note (optional)</Label>
              <Input value={grantNote} onChange={(e) => setGrantNote(e.target.value)} />
            </div>
            <div>
              <Label>Custom expiry (optional)</Label>
              <Input
                type="datetime-local"
                value={grantExpires}
                onChange={(e) => setGrantExpires(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="submit" disabled={grantSubmitting} className="bg-brand-500 text-white">
                {grantSubmitting ? "Granting…" : "Grant access"}
              </Button>
            </div>
          </form>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {tab !== "whitelist" && (
          <div className="min-w-[200px] flex-1">
            <Label>Filter by email</Label>
            <Input
              value={emailFilter}
              onChange={(e) => setEmailFilter(e.target.value)}
              placeholder="email@example.com"
            />
          </div>
          )}
          {tab === "whitelist" && (
            <div className="min-w-[200px] flex-1">
              <Label>Search email</Label>
              <Input
                value={wlSearch}
                onChange={(e) => setWlSearch(e.target.value)}
                placeholder="filter…"
              />
            </div>
          )}
          {tab === "entitlements" && (
            <>
              <div className="w-40">
                <Label>SKU</Label>
                <Input value={skuFilter} onChange={(e) => setSkuFilter(e.target.value)} placeholder="journal_month" />
              </div>
              <div className="w-32">
                <Label>Status</Label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
                >
                  <option value="">All</option>
                  <option value="active">active</option>
                  <option value="revoked">revoked</option>
                  <option value="expired">expired</option>
                  <option value="refunded">refunded</option>
                </select>
              </div>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (tab === "entitlements") void loadEntitlements();
              else if (tab === "payments") void loadPayments();
              else void loadWhitelist();
            }}
          >
            Search / refresh
          </Button>
        </div>

        <div className="flex gap-2 border-b border-gray-200 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setTab("whitelist")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px ${
              tab === "whitelist"
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-gray-500"
            }`}
          >
            Whitelist (free)
          </button>
          <button
            type="button"
            onClick={() => setTab("entitlements")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px ${
              tab === "entitlements"
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-gray-500"
            }`}
          >
            Entitlements
          </button>
          <button
            type="button"
            onClick={() => setTab("payments")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px ${
              tab === "payments"
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-gray-500"
            }`}
          >
            Payments & refunds
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          {tab === "whitelist" && wlLoading ? (
            <LoadingState />
          ) : tab !== "whitelist" && loading ? (
            <LoadingState />
          ) : tab === "whitelist" ? (
            wlRows.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No whitelisted emails yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 font-semibold text-gray-500 dark:border-gray-800 dark:bg-gray-800/50">
                    <tr>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Account</th>
                      <th className="px-4 py-3">Note</th>
                      <th className="px-4 py-3">Added</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                    {wlRows.map((row) => (
                      <tr key={row.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                        <td className="px-4 py-3 font-medium">{row.email}</td>
                        <td className="px-4 py-3 text-xs">
                          {row.userLinked ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              Linked — access active
                            </span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400">
                              Email only — user must sign up with this email
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{row.note || "—"}</td>
                        <td className="px-4 py-3 text-xs">{formatDt(row.createdAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleWhitelistRemove(row)}
                            className="text-xs font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pager page={wlPage} totalPages={wlTotalPages} onChange={setWlPage} />
              </div>
            )
          ) : tab === "entitlements" ? (
            entRows.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No entitlements found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 font-semibold text-gray-500 dark:border-gray-800 dark:bg-gray-800/50">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Expires (IST)</th>
                      <th className="px-4 py-3">Credits</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                    {entRows.map((row) => (
                      <tr key={row.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900 dark:text-white">{row.email}</div>
                          <div className="text-xs text-gray-500">{row.fullName || row.username}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{row.sku}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-4 py-3 text-xs">{row.source}</td>
                        <td className="px-4 py-3 text-xs">{formatDt(row.expiresAt)}</td>
                        <td className="px-4 py-3 text-xs">
                          {row.creditsTotal != null
                            ? `${Math.max(0, (row.creditsTotal || 0) - (row.creditsUsed || 0))} left`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.status === "active" ? (
                            <button
                              type="button"
                              onClick={() => setRevokeTarget(row)}
                              className="text-xs font-semibold text-red-600 hover:underline"
                            >
                              Revoke
                            </button>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pager page={entPage} totalPages={entTotalPages} onChange={setEntPage} />
              </div>
            )
          ) : payRows.length === 0 ? (
            <div className="p-8 text-center text-gray-500">No subscription payments found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 font-semibold text-gray-500 dark:border-gray-800 dark:bg-gray-800/50">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Razorpay</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                  {payRows.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.email}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{row.sku}</td>
                      <td className="px-4 py-3">{formatInr(row.amountPaise)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-3 text-xs font-mono">
                        {row.razorpayPaymentId ? row.razorpayPaymentId.slice(0, 16) + "…" : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs">{formatDt(row.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {row.status === "paid" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundNote("");
                              setRefundTarget(row);
                            }}
                            className="text-xs font-semibold text-amber-700 hover:underline"
                          >
                            Refund
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager page={payPage} totalPages={payTotalPages} onChange={setPayPage} />
            </div>
          )}
        </div>
      </div>

      <AdminDialog
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        title="Revoke entitlement?"
        description={
          revokeTarget
            ? `${revokeTarget.email} — ${revokeTarget.sku}. User loses access immediately.`
            : undefined
        }
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setRevokeTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={actionSubmitting}
              onClick={() => void handleRevoke()}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {actionSubmitting ? "Revoking…" : "Revoke"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-500">This cannot be undone from the UI without granting again.</p>
      </AdminDialog>

      <AdminDialog
        open={!!refundTarget}
        onClose={() => setRefundTarget(null)}
        title="Refund payment?"
        description={
          refundTarget
            ? `${refundTarget.email} — ${formatInr(refundTarget.amountPaise)} (${refundTarget.sku})`
            : undefined
        }
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={actionSubmitting}
              onClick={() => void handleRefund()}
              className="bg-amber-600 text-white hover:bg-amber-700"
            >
              {actionSubmitting ? "Refunding…" : "Confirm refund"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Label>Internal note</Label>
          <Input value={refundNote} onChange={(e) => setRefundNote(e.target.value)} placeholder="Reason for refund" />
        </div>
      </AdminDialog>
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "active" || status === "paid"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
      : status === "pending"
        ? "bg-gray-100 text-gray-700"
        : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{status}</span>
  );
}

function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 dark:border-gray-800">
      <Button type="button" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-sm text-gray-500">
        Page {page} of {totalPages}
      </span>
      <Button type="button" variant="outline" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}

function LoadingState() {
  return <div className="p-8 text-center text-gray-500">Loading…</div>;
}

function WhitelistTable({
  loading,
  rows,
  page,
  totalPages,
  onPageChange,
  onRemove,
  formatDt,
}: {
  loading: boolean;
  rows: SubscriptionWhitelistRow[];
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  onRemove: (row: SubscriptionWhitelistRow) => void;
  formatDt: (v: string | null | undefined) => string;
}) {
  if (loading) return <LoadingState />;
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-900">
        No one on the free list yet. Add a login email above — they should appear here immediately.
      </p>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 font-semibold text-gray-500 dark:border-gray-800 dark:bg-gray-800/50">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Account</th>
              <th className="px-4 py-3">Note</th>
              <th className="px-4 py-3">Added</th>
              <th className="px-4 py-3 text-right">Revoke free access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                <td className="px-4 py-3 font-medium">{row.email}</td>
                <td className="px-4 py-3 text-xs">
                  {row.userLinked ? (
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">Active now</span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400">No matching user — fix email</span>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-600">{row.note || "—"}</td>
                <td className="px-4 py-3 text-xs">{formatDt(row.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onRemove(row)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Remove (back to paid)
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} totalPages={totalPages} onChange={onPageChange} />
    </div>
  );
}