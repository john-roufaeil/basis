import { useState } from "react";
import { useCategoriesForType } from "@/queries/categories";
import type { BankStatement, ExtractedTransaction } from "@/types/bank-statement";

export function useExtractedTransactionsDraft(doc: BankStatement | undefined) {
  const expenseCategories = useCategoriesForType("expense");

  const [draftState, setDraftState] = useState<{
    sourceStatus: BankStatement["status"] | undefined;
    sourceTransactions: ExtractedTransaction[] | undefined;
    draft: ExtractedTransaction[];
  }>({
    sourceStatus: undefined,
    sourceTransactions: undefined,
    draft: [],
  });

  const sourceStatus = doc?.status;
  const sourceTransactions = doc?.extractedTransactions;

  const isCurrentSource =
    draftState.sourceStatus === sourceStatus &&
    draftState.sourceTransactions === sourceTransactions;

  const draft = isCurrentSource ? draftState.draft : (sourceTransactions ?? []);

  function updateDraftTransaction(
    txId: string,
    patch: Partial<Omit<ExtractedTransaction, "id">>,
  ) {
    setDraftState({
      sourceStatus,
      sourceTransactions,
      draft: draft.map((tx) => (tx.id === txId ? { ...tx, ...patch } : tx)),
    });
  }

  function deleteDraftTransaction(txId: string) {
    setDraftState({
      sourceStatus,
      sourceTransactions,
      draft: draft.filter((tx) => tx.id !== txId),
    });
  }

  function addDraftTransaction() {
    if (!doc) return;

    setDraftState({
      sourceStatus,
      sourceTransactions,
      draft: [
        ...draft,
        {
          id: crypto.randomUUID(),
          datetime: `${doc.uploadDate.slice(0, 10)}T00:00:00`,
          title: "",
          category: expenseCategories[0]?.name ?? "other",
          type: "expense",
          amount: 0,
        },
      ],
    });
  }

  return {
    draft,
    updateDraftTransaction,
    deleteDraftTransaction,
    addDraftTransaction,
  };
}
