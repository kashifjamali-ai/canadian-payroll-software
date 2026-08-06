import { EmployeeStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Empty placeholder names used when a wizard draft is first created. */
export function isPlaceholderDraftName(firstName: string, lastName: string) {
  return firstName === "Draft" && lastName === "Employee";
}

/**
 * Find a resumable empty draft for this company so refresh/resubmit does not
 * create orphan employees.
 */
export async function findResumableEmptyDraft(companyId: string) {
  return prisma.employee.findFirst({
    where: {
      companyId,
      isDraft: true,
      status: EmployeeStatus.DRAFT,
      firstName: "Draft",
      lastName: "Employee",
      wizardStep: { lte: 1 },
      sinCiphertext: null,
    },
    orderBy: { createdAt: "desc" },
    include: {
      employments: true,
      earningComponents: true,
      banking: true,
      taxProfile: true,
      documents: true,
      notes: true,
    },
  });
}
