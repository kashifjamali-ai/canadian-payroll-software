import {
  isValidBusinessNumber,
  isValidCraPayrollAccount,
  isValidGstHst,
  normalizeBusinessNumber,
  normalizeCraPayrollAccount,
  normalizeGstHst,
} from "@/lib/canada/cra";

export type CraFieldErrors = {
  businessNumber?: string;
  craPayrollAccount?: string;
  gstHstNumber?: string;
};

export function validateCompanyCraFields(input: {
  businessNumber?: string | null;
  craPayrollAccount?: string | null;
  gstHstNumber?: string | null;
}): { ok: true; normalized: Record<string, string | null> } | { ok: false; errors: CraFieldErrors } {
  const errors: CraFieldErrors = {};
  const normalized: Record<string, string | null> = {
    businessNumber: null,
    craPayrollAccount: null,
    gstHstNumber: null,
  };

  if (input.businessNumber?.trim()) {
    const bn = normalizeBusinessNumber(input.businessNumber);
    if (!isValidBusinessNumber(bn)) {
      errors.businessNumber = "Business number must be exactly 9 digits.";
    } else {
      normalized.businessNumber = bn;
    }
  }

  if (input.craPayrollAccount?.trim()) {
    const cra = normalizeCraPayrollAccount(input.craPayrollAccount);
    if (!isValidCraPayrollAccount(cra)) {
      errors.craPayrollAccount = "CRA payroll account must match #########RP####.";
    } else {
      normalized.craPayrollAccount = cra;
    }
  }

  if (input.gstHstNumber?.trim()) {
    const gst = normalizeGstHst(input.gstHstNumber);
    if (!isValidGstHst(gst)) {
      errors.gstHstNumber = "GST/HST number must match #########RT####.";
    } else {
      normalized.gstHstNumber = gst;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, normalized };
}

export function craValidationErrorMessage(errors: CraFieldErrors): string {
  return Object.values(errors).filter(Boolean).join(" ");
}
