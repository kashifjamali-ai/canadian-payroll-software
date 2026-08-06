"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/shell/status-badge";
import { PROVINCES } from "@/lib/provinces";

type Client = {
  id: string;
  legalName: string;
  operatingName: string | null;
  provinceCode: string;
  clientStatus: string;
  status?: string;
  needsSetup?: boolean;
  continueSetup?: boolean;
  tags: string[];
  createdAt?: string;
};

type SortKey = "legalName" | "operatingName" | "provinceCode" | "clientStatus" | "createdAt";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 25;

const emptyForm = {
  legalName: "",
  operatingName: "",
  provinceCode: "SK",
  businessNumber: "",
  craPayrollAccount: "",
  gstHstNumber: "",
  wcbNumber: "",
  addressLine1: "",
  city: "",
  postalCode: "",
  mainPhone: "",
  generalEmail: "",
  primaryContactName: "",
  inviteEmail: "",
};

function sortClients(list: Client[], key: SortKey, dir: SortDir) {
  const factor = dir === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    const av =
      key === "operatingName"
        ? (a.operatingName || "").toLowerCase()
        : key === "createdAt"
          ? a.createdAt || ""
          : String(a[key]).toLowerCase();
    const bv =
      key === "operatingName"
        ? (b.operatingName || "").toLowerCase()
        : key === "createdAt"
          ? b.createdAt || ""
          : String(b[key]).toLowerCase();
    if (av < bv) return -1 * factor;
    if (av > bv) return 1 * factor;
    return 0;
  });
}

export default function ClientsPage() {
  const t = useTranslations("clients");
  const tWizard = useTranslations("wizard");
  const tCompany = useTranslations("company");
  const tOptions = useTranslations("options");
  const tCommon = useTranslations("common");
  const [clients, setClients] = useState<Client[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState(emptyForm);
  const [inviteCompanyId, setInviteCompanyId] = useState("");
  const [inviteEmailOnly, setInviteEmailOnly] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("legalName");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);

  async function load() {
    const response = await fetch("/api/clients");
    const data = await response.json();
    setClients(data.clients || []);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, sortKey, sortDir]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [menuOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("invite") === "1") {
      setInviteOpen(true);
    }
  }, []);

  async function enterWorkspace(companyId: string) {
    setError(null);
    const response = await apiFetch("/api/companies/switch", {
      method: "POST",
      body: JSON.stringify({ companyId }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || t("updateFailed"));
      return;
    }
    window.location.href = "/dashboard";
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortIndicator(key: SortKey) {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  }

  function openCreate() {
    setError(null);
    setForm(emptyForm);
    setCreateOpen(true);
  }

  function openInvite() {
    setInviteError(null);
    setInviteEmailOnly("");
    setInviteCompanyId(clients[0]?.id || "");
    setMenuOpen(false);
    setInviteOpen(true);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = clients.filter((c) => {
      if (statusFilter === "SETUP" && !(c.needsSetup || c.continueSetup)) return false;
      if (
        statusFilter !== "ALL" &&
        statusFilter !== "SETUP" &&
        c.clientStatus !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.legalName.toLowerCase().includes(q) ||
        (c.operatingName || "").toLowerCase().includes(q) ||
        c.provinceCode.toLowerCase().includes(q) ||
        c.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
    return sortClients(base, sortKey, sortDir);
  }, [clients, search, statusFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageRows = filtered.slice((pageSafe - 1) * PAGE_SIZE, pageSafe * PAGE_SIZE);

  async function onCreateSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const payload = {
      legalName: form.legalName,
      operatingName: form.operatingName || undefined,
      provinceCode: form.provinceCode,
      businessNumber: form.businessNumber || undefined,
      craPayrollAccount: form.craPayrollAccount || undefined,
      gstHstNumber: form.gstHstNumber || undefined,
      wcbNumber: form.wcbNumber || undefined,
      addressLine1: form.addressLine1 || undefined,
      city: form.city || undefined,
      postalCode: form.postalCode || undefined,
      mainPhone: form.mainPhone || undefined,
      generalEmail: form.generalEmail || undefined,
      payrollContactName: form.primaryContactName || undefined,
      inviteEmail: form.inviteEmail || undefined,
    };

    const response = await apiFetch("/api/clients", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("createFailed"));
      return;
    }
    setCreateOpen(false);
    setForm(emptyForm);
    load();
  }

  async function onInviteSubmit(event: FormEvent) {
    event.preventDefault();
    setInviteError(null);
    if (!inviteCompanyId) {
      setInviteError(t("inviteSelectClient"));
      return;
    }

    const response = await apiFetch("/api/invitations", {
      method: "POST",
      body: JSON.stringify({
        email: inviteEmailOnly,
        target: "COMPANY",
        companyId: inviteCompanyId,
        purpose: "EMPLOYER_USER",
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setInviteError(data.error || t("inviteFailed"));
      return;
    }
    setInviteOpen(false);
    setInviteEmailOnly("");
  }

  const headerActions = (
    <>
      <button type="button" className="button-primary" onClick={openCreate}>
        {t("addClient")}
      </button>
      <div className="actions-menu-wrap" ref={menuRef}>
        <button
          type="button"
          className="button-secondary"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {t("moreActions")}
        </button>
        {menuOpen ? (
          <div className="actions-menu card" role="menu">
            <button
              type="button"
              className="actions-menu-item"
              role="menuitem"
              onClick={openInvite}
            >
              {t("inviteExistingClient")}
            </button>
            <button
              type="button"
              className="actions-menu-item"
              role="menuitem"
              disabled
              title={t("importComingSoon")}
            >
              {t("importClient")}
            </button>
          </div>
        ) : null}
      </div>
    </>
  );

  return (
    <div className="stack">
      <PageHeader title={t("title")} subtitle={t("subtitle")} actions={headerActions} />

      {error && !createOpen ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card stack">
        <div className="filter-bar">
          <label className="field">
            {t("searchPlaceholder")}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
            />
          </label>
          <label className="field">
            {t("filterStatus")}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label={t("filterStatus")}
            >
              <option value="ALL">{t("filterAll")}</option>
              <option value="SETUP">{t("needsSetup")}</option>
              {["ACTIVE", "ONBOARDING", "PROSPECT", "INACTIVE", "ARCHIVED"].map((s) => (
                <option key={s} value={s}>
                  {tOptions(`companyStatus.${s}`)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={t("emptyTitle")}
            description={t("emptyBody")}
            action={
              <button type="button" className="button-primary" onClick={openCreate}>
                {t("addClient")}
              </button>
            }
          />
        ) : (
          <>
            <p className="muted">{t("resultCount", { count: filtered.length })}</p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>
                      <button type="button" className="table-sort" onClick={() => toggleSort("legalName")}>
                        {t("name")}
                        {sortIndicator("legalName")}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className="table-sort"
                        onClick={() => toggleSort("operatingName")}
                      >
                        {t("colOperatingName")}
                        {sortIndicator("operatingName")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="table-sort" onClick={() => toggleSort("provinceCode")}>
                        {t("province")}
                        {sortIndicator("provinceCode")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="table-sort" onClick={() => toggleSort("clientStatus")}>
                        {t("status")}
                        {sortIndicator("clientStatus")}
                      </button>
                    </th>
                    <th>{t("tags")}</th>
                    <th>
                      <button type="button" className="table-sort" onClick={() => toggleSort("createdAt")}>
                        {t("colCreated")}
                        {sortIndicator("createdAt")}
                      </button>
                    </th>
                    <th>{t("colActions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.legalName}</strong>
                        {c.needsSetup || c.continueSetup ? (
                          <div>
                            <StatusBadge label={t("needsSetup")} tone="warn" />
                          </div>
                        ) : null}
                      </td>
                      <td>{c.operatingName || "—"}</td>
                      <td>{c.provinceCode}</td>
                      <td>
                        <StatusBadge
                          label={tOptions(`companyStatus.${c.clientStatus}`)}
                          tone={
                            c.clientStatus === "ACTIVE"
                              ? "ok"
                              : c.clientStatus === "ONBOARDING" || c.clientStatus === "PROSPECT"
                                ? "warn"
                                : "neutral"
                          }
                        />
                      </td>
                      <td>{c.tags.join(", ") || "—"}</td>
                      <td>
                        {c.createdAt
                          ? new Date(c.createdAt).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="table-actions">
                        <button
                          type="button"
                          className="button-link"
                          onClick={() => void enterWorkspace(c.id)}
                        >
                          {t("enterWorkspace")}
                        </button>
                        <Link href={`/clients/${c.id}`} className="button-link">
                          {c.continueSetup ? t("needsSetup") : t("openClientProfile")}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 ? (
              <div className="pagination-bar">
                <button
                  type="button"
                  className="button-secondary"
                  disabled={pageSafe <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t("prevPage")}
                </button>
                <span className="muted">
                  {t("pageOf", { page: pageSafe, total: totalPages })}
                </span>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={pageSafe >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  {t("nextPage")}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      <Modal
        open={createOpen}
        title={t("addClient")}
        onClose={() => setCreateOpen(false)}
        closeLabel={tCommon("close")}
        className="modal-panel--md"
      >
        <form className="stack" onSubmit={onCreateSubmit}>
          <fieldset className="form-fieldset stack">
            <legend>{t("sectionCompany")}</legend>
            <div className="form-grid">
              <label>
                {t("legalName")}
                <input
                  value={form.legalName}
                  onChange={(e) => setForm({ ...form, legalName: e.target.value })}
                  required
                />
              </label>
              <label>
                {t("operatingName")}
                <input
                  value={form.operatingName}
                  onChange={(e) => setForm({ ...form, operatingName: e.target.value })}
                />
              </label>
              <label>
                {t("province")}
                <select
                  value={form.provinceCode}
                  onChange={(e) => setForm({ ...form, provinceCode: e.target.value })}
                >
                  {PROVINCES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="form-fieldset stack">
            <legend>{t("sectionPayrollAccounts")}</legend>
            <div className="form-grid">
              <label>
                {tCompany("businessNumber")}
                <input
                  value={form.businessNumber}
                  onChange={(e) => setForm({ ...form, businessNumber: e.target.value })}
                />
              </label>
              <label>
                {tWizard("craPayrollAccount")}
                <input
                  value={form.craPayrollAccount}
                  onChange={(e) => setForm({ ...form, craPayrollAccount: e.target.value })}
                />
              </label>
              <label>
                {tCompany("gstHstNumber")}
                <input
                  value={form.gstHstNumber}
                  onChange={(e) => setForm({ ...form, gstHstNumber: e.target.value })}
                />
              </label>
              <label>
                {tCompany("wcbNumber")}
                <input
                  value={form.wcbNumber}
                  onChange={(e) => setForm({ ...form, wcbNumber: e.target.value })}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="form-fieldset stack">
            <legend>{t("sectionContact")}</legend>
            <div className="form-grid">
              <label>
                {tWizard("addressLine1")}
                <input
                  value={form.addressLine1}
                  onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
                />
              </label>
              <label>
                {tWizard("city")}
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </label>
              <label>
                {tWizard("postalCode")}
                <input
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                />
              </label>
              <label>
                {tWizard("mainPhone")}
                <input
                  value={form.mainPhone}
                  onChange={(e) => setForm({ ...form, mainPhone: e.target.value })}
                />
              </label>
              <label>
                {tWizard("generalEmail")}
                <input
                  type="email"
                  value={form.generalEmail}
                  onChange={(e) => setForm({ ...form, generalEmail: e.target.value })}
                />
              </label>
              <label>
                {t("primaryContactName")}
                <input
                  value={form.primaryContactName}
                  onChange={(e) => setForm({ ...form, primaryContactName: e.target.value })}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="form-fieldset stack">
            <legend>{t("sectionInviteLater")}</legend>
            <label>
              {t("inviteEmail")}
              <input
                type="email"
                value={form.inviteEmail}
                onChange={(e) => setForm({ ...form, inviteEmail: e.target.value })}
              />
              <p className="muted field-hint">{t("inviteLaterHint")}</p>
            </label>
          </fieldset>

          {error ? <p className="field-error">{error}</p> : null}
          <button type="submit" className="button-primary">
            {t("createClient")}
          </button>
        </form>
      </Modal>

      <Modal
        open={inviteOpen}
        title={t("inviteExistingClient")}
        onClose={() => setInviteOpen(false)}
        closeLabel={tCommon("close")}
      >
        <form className="stack" onSubmit={onInviteSubmit}>
          <label>
            {t("inviteSelectClient")}
            <select
              value={inviteCompanyId}
              onChange={(e) => setInviteCompanyId(e.target.value)}
              required
            >
              <option value="">{t("inviteSelectClientPlaceholder")}</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.legalName}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("inviteEmailRequired")}
            <input
              type="email"
              value={inviteEmailOnly}
              onChange={(e) => setInviteEmailOnly(e.target.value)}
              required
            />
          </label>
          {inviteError ? <p className="field-error">{inviteError}</p> : null}
          <button type="submit" className="button-primary" disabled={clients.length === 0}>
            {t("sendInvite")}
          </button>
        </form>
      </Modal>
    </div>
  );
}
