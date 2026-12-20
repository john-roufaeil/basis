import { useState } from "react";
import type { BankAccount } from "@/types/account";
import type { BankStatement } from "@/types/bank-statement";

/** Statements may contain spaces or dashes in account numbers. */
function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function findMatchingAccount(
  accounts: BankAccount[] | undefined,
  perceivedAccountNumber: string | undefined,
): BankAccount | undefined {
  if (!accounts || !perceivedAccountNumber) return undefined;

  const perceived = digitsOnly(perceivedAccountNumber);
  if (!perceived) return undefined;

  return accounts.find((account) => digitsOnly(account.account_number) === perceived);
}

export function useAccountPreselect(
  doc: BankStatement | undefined,
  accounts: BankAccount[] | undefined,
) {
  // undefined means no manual selection has been made yet.
  const [manualSelection, setManualSelection] = useState<string | null | undefined>(
    undefined,
  );

  const [newAccountRequest, setNewAccountRequest] = useState<{
    awaiting: boolean;
    existingAccountIds: Set<string>;
  }>({
    awaiting: false,
    existingAccountIds: new Set(),
  });

  const matchingAccount = findMatchingAccount(accounts, doc?.perceivedAccountNumber);

  const newlyCreatedAccount = newAccountRequest.awaiting
    ? [...(accounts ?? [])]
        .filter((account) => !newAccountRequest.existingAccountIds.has(account.id))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
    : undefined;

  const selectedAccountId =
    newlyCreatedAccount?.id ??
    (manualSelection !== undefined ? manualSelection : (matchingAccount?.id ?? null));

  function setSelectedAccountId(value: string | null) {
    setManualSelection(value);
  }

  function setAwaitingNewAccount(awaiting: boolean) {
    setNewAccountRequest({
      awaiting,
      existingAccountIds: awaiting
        ? new Set((accounts ?? []).map((account) => account.id))
        : new Set(),
    });
  }

  return {
    selectedAccountId,
    setSelectedAccountId,
    setAwaitingNewAccount,
  };
}
