"use client";

import { FormEvent } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/auth/fetch";

type BrandingData = {
  logoPath?: string | null;
  brandColor?: string | null;
  emailSignature?: string | null;
  pdfBrandingEnabled?: boolean;
};

export function CompanyBrandingSection({
  company,
  onChange,
  onSaved,
}: {
  company: BrandingData;
  onChange: (patch: Partial<BrandingData>) => void;
  onSaved: () => void;
}) {
  const t = useTranslations("branding");
  const tCompany = useTranslations("company");

  async function saveBranding(e: FormEvent) {
    e.preventDefault();
    const response = await apiFetch("/api/companies/current", {
      method: "PATCH",
      body: JSON.stringify({
        logoPath: company.logoPath,
        brandColor: company.brandColor,
        emailSignature: company.emailSignature,
        pdfBrandingEnabled: company.pdfBrandingEnabled,
      }),
    });
    if (response.ok) onSaved();
  }

  return (
    <form className="card stack" onSubmit={saveBranding}>
      <h2>{t("title")}</h2>
      <p className="muted">{t("note")}</p>
      <label>
        {t("logoPath")}
        <input
          value={company.logoPath || ""}
          onChange={(e) => onChange({ logoPath: e.target.value })}
          placeholder="/storage/logos/company.png"
        />
      </label>
      <label>
        {t("logoUpload")}
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string" && reader.result.length < 100_000) {
                onChange({ logoPath: reader.result });
              } else {
                onChange({ logoPath: `/storage/logos/${file.name}` });
              }
            };
            reader.readAsDataURL(file);
          }}
        />
      </label>
      {company.logoPath?.startsWith("data:") ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={company.logoPath} alt="" className="brand-logo-preview" />
      ) : null}
      <label>
        {t("brandColor")}
        <input
          type="color"
          value={company.brandColor || "#0f6a4d"}
          onChange={(e) => onChange({ brandColor: e.target.value })}
        />
      </label>
      <label>
        {t("emailSignature")}
        <textarea
          rows={4}
          value={company.emailSignature || ""}
          onChange={(e) => onChange({ emailSignature: e.target.value })}
        />
      </label>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={company.pdfBrandingEnabled ?? true}
          onChange={(e) => onChange({ pdfBrandingEnabled: e.target.checked })}
        />
        {t("pdfBrandingEnabled")}
      </label>
      <button type="submit" className="button-primary">
        {tCompany("save")}
      </button>
    </form>
  );
}
