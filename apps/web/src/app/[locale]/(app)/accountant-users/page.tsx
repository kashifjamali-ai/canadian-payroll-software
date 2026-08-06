"use client";

import { OrgRole } from "@prisma/client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/shell/status-badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch } from "@/lib/auth/fetch";
import { FIRM_INVITE_ROLE_OPTIONS } from "@/lib/rbac/friendly-roles";

type Member = {
  membershipId: string;
  userId: string;
  email: string;
  name: string;
  role: string;
  roleLabel: string;
  clients: Array<{ id: string; legalName: string }>;
};

type Invitation = {
  id: string;
  email: string;
  status: string;
  orgRole: string | null;
  expiresAt: string;
};

type ClientOption = { id: string; legalName: string };

export default function AccountantUsersPage() {
  const t = useTranslations("accountantUsers");
  const tRoles = useTranslations("roles");
  const tInv = useTranslations("invitations");
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [assignMember, setAssignMember] = useState<Member | null>(null);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OrgRole>(OrgRole.ORG_STAFF);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/organization/members").then((r) => r.json()),
      fetch("/api/invitations").then((r) => r.json()),
      fetch("/api/clients").then((r) => r.json()),
    ])
      .then(([mem, inv, cli]) => {
        setMembers(mem.members || []);
        setInvitations(
          (inv.invitations || []).filter(
            (i: Invitation & { target?: string }) =>
              i.status === "PENDING" && i.target === "ORGANIZATION",
          ),
        );
        setClients(
          (cli.clients || []).map((c: ClientOption) => ({
            id: c.id,
            legalName: c.legalName,
          })),
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function invite(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const response = await apiFetch("/api/invitations", {
      method: "POST",
      body: JSON.stringify({
        email,
        target: "ORGANIZATION",
        orgRole: role,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("inviteFailed"));
      return;
    }
    setMessage(t("inviteSent"));
    setInviteOpen(false);
    setEmail("");
    load();
  }

  async function resend(id: string) {
    await apiFetch(`/api/invitations/${id}/resend`, { method: "POST", body: "{}" });
    load();
  }

  async function cancelInvite(id: string) {
    await apiFetch(`/api/invitations/${id}/revoke`, { method: "POST", body: "{}" });
    load();
  }

  function openAssign(member: Member) {
    setAssignMember(member);
    setSelectedClients(member.clients.map((c) => c.id));
  }

  async function saveAssignments() {
    if (!assignMember) return;
    setError(null);
    const response = await apiFetch("/api/organization/members", {
      method: "PATCH",
      body: JSON.stringify({
        membershipId: assignMember.membershipId,
        clientIds: selectedClients,
      }),
    });
    if (!response.ok) {
      const data = await response.json();
      setError(data.error || t("inviteFailed"));
      return;
    }
    setAssignMember(null);
    load();
  }

  function roleLabel(key: string) {
    try {
      return tRoles(key);
    } catch {
      return key;
    }
  }

  if (loading) return <p className="muted">{t("loading")}</p>;

  return (
    <div className="stack">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <button type="button" className="button-primary" onClick={() => setInviteOpen(true)}>
            {t("invite")}
          </button>
        }
      />

      {message ? <p className="ok-text">{message}</p> : null}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card stack">
        <h2>{t("pending")}</h2>
        {invitations.length === 0 ? (
          <p className="muted">{tInv("invalid") === "Invitation is invalid or expired." ? "—" : "—"}</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("email")}</th>
                  <th>{t("role")}</th>
                  <th>{t("status")}</th>
                  <th>{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((inv) => (
                  <tr key={inv.id}>
                    <td>{inv.email}</td>
                    <td>
                      {inv.orgRole === "ORG_ADMIN"
                        ? roleLabel("accountantAdmin")
                        : inv.orgRole === "ORG_READ_ONLY"
                          ? roleLabel("reportsOnly")
                          : roleLabel("payrollAdmin")}
                    </td>
                    <td>
                      <StatusBadge label={inv.status === "PENDING" ? "Pending" : inv.status} tone="warn" />
                    </td>
                    <td className="table-actions">
                      <button type="button" className="button-link" onClick={() => void resend(inv.id)}>
                        {t("resend")}
                      </button>
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => void cancelInvite(inv.id)}
                      >
                        {t("cancel")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card stack">
        <h2>{t("activeUsers")}</h2>
        {members.length === 0 ? (
          <EmptyState title={t("empty")} description={t("emptyBody")} />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("name")}</th>
                  <th>{t("email")}</th>
                  <th>{t("role")}</th>
                  <th>{t("clients")}</th>
                  <th>{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.membershipId}>
                    <td>{m.name}</td>
                    <td>{m.email}</td>
                    <td>{m.roleLabel}</td>
                    <td>
                      {m.clients.length
                        ? m.clients.map((c) => c.legalName).join(", ")
                        : t("noClients")}
                    </td>
                    <td>
                      <button type="button" className="button-link" onClick={() => openAssign(m)}>
                        {t("assignClients")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">{t("firmWideNote")}</p>
      </section>

      <Modal open={inviteOpen} title={t("invite")} onClose={() => setInviteOpen(false)}>
        <form className="stack" onSubmit={invite}>
          <label>
            {t("email")}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            {t("role")}
            <select value={role} onChange={(e) => setRole(e.target.value as OrgRole)}>
              {FIRM_INVITE_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {roleLabel(opt.key)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="button-primary">
            {t("invite")}
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(assignMember)}
        title={t("assignClients")}
        onClose={() => setAssignMember(null)}
      >
        <div className="stack">
          <p className="muted">{t("selectClients")}</p>
          {clients.map((c) => (
            <label key={c.id} className="checkbox-row">
              <input
                type="checkbox"
                checked={selectedClients.includes(c.id)}
                onChange={(e) => {
                  setSelectedClients((prev) =>
                    e.target.checked
                      ? [...prev, c.id]
                      : prev.filter((id) => id !== c.id),
                  );
                }}
              />
              {c.legalName}
            </label>
          ))}
          <button type="button" className="button-primary" onClick={() => void saveAssignments()}>
            {t("saveAssignments")}
          </button>
        </div>
      </Modal>
    </div>
  );
}
