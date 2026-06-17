import { useMemo, useEffect, useRef, useState } from 'react';
import { useAccount } from 'wagmi';
import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTransactionStore } from '@/store/transactionStore';
import type { Transaction, TransactionType } from '@/store/transactionStore';
import { transactionService } from '@/lib/transactionService';
import { loadInChunks, CHUNK_THRESHOLD } from '@/utils/chunkLoader';

/**
 * Query key factory for transaction queries
 */
export const transactionQueryKeys = {
  all: ['transactions'] as const,
  list: (walletAddress?: string) =>
    walletAddress
      ? (['transactions', 'list', walletAddress] as const)
      : (['transactions', 'list'] as const),
  byType: (type: TransactionType) => ['transactions', 'type', type] as const,
  byId: (id: string) => ['transactions', 'id', id] as const,
};

/**
 * Hook for fetching all transactions for the connected wallet
 */
export function useTransactionsQuery() {
  const { address } = useAccount();

  return useQuery({
    queryKey: transactionQueryKeys.list(address),
    queryFn: () => transactionService.getTransactions(address!),
    enabled: !!address,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 2,
  });
}

/**
 * Hook for retrying a failed transaction
 */
export function useRetryTransactionMutation() {
  const queryClient = useQueryClient();
  const { address } = useAccount();

  return useMutation({
    mutationFn: async (transactionId: string) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const transaction = useTransactionStore
        .getState()
        .transactions.find((tx) => tx.id === transactionId);
      if (!transaction) {
        throw new Error('Transaction not found');
      }
      return transaction;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transactionQueryKeys.list(address) });
    },
    retry: 1,
  });
}

/**
 * Combined hook for transaction history UI — merges API data with local store.
 *
 * When more than CHUNK_THRESHOLD (500) records arrive from the API the full
 * merged array is loaded into local state incrementally using
 * `requestAnimationFrame` batches (via `loadInChunks`).  This prevents the
 * main browser rendering thread from locking up during the initial hydration
 * of large transaction sets.
 */
export function useTransactionHistory() {
  const transactionStore = useTransactionStore();
  const { data: apiTransactions, isLoading, error, refetch } = useTransactionsQuery();
  const retryMutation = useRetryTransactionMutation();

  /**
   * Fully merged + sorted transaction array built from the API response and
   * any locally-tracked transactions in the zustand store.
   */
  const mergedTransactions = useMemo(() => {
    const merged = new Map<string, Transaction>();
    for (const tx of apiTransactions ?? []) {
      merged.set(tx.id, tx);
    }
    for (const tx of transactionStore.transactions) {
      merged.set(tx.id, tx);
    }
    return Array.from(merged.values()).sort((a, b) => b.timestamp - a.timestamp);
  }, [apiTransactions, transactionStore.transactions]);

  /**
   * The state that the UI actually consumes.  For small arrays this is set
   * synchronously; for large arrays it's populated chunk-by-chunk so the
   * browser can paint between batches.
   */
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isChunking, setIsChunking] = useState(false);
  const cancelChunkRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Cancel any in-flight chunked load from a previous render.
    cancelChunkRef.current?.();

    if (mergedTransactions.length === 0) {
      setTransactions([]);
      setIsChunking(false);
      return;
    }

    if (mergedTransactions.length <= CHUNK_THRESHOLD) {
      // Small dataset — commit all at once, no need to chunk.
      setTransactions(mergedTransactions);
      setIsChunking(false);
      return;
    }

    // Large dataset (>500 records) — load in RAF-batched chunks to avoid
    // blocking the main thread.
    setIsChunking(true);
    setTransactions([]); // Reset before starting chunked load.

    const cancel = loadInChunks<Transaction>(
      mergedTransactions,
      (chunk) => {
        setTransactions((prev) => [...prev, ...chunk]);
      },
      () => {
        setIsChunking(false);
      },
    );

    cancelChunkRef.current = cancel;

    return () => {
      cancel();
    };
  }, [mergedTransactions]);

  const getTransactionsByType = (type: TransactionType) =>
    transactions.filter((tx) => tx.type === type);

  const handleRetry = async (transaction: Transaction) => {
    if (transaction.status === 'failed') {
      try {
        await retryMutation.mutateAsync(transaction.id);
        return true;
      } catch (err) {
        logger.error('Failed to retry transaction:', err);
        return false;
      }
    }
    return false;
  };

  return {
    transactions,
    getTransactionsByType,
    retryTransaction: handleRetry,
    isRetrying: retryMutation.isPending,
    /** True while the initial chunked hydration is running */
    isChunking,
    isLoading: isLoading || transactionStore.isLoading || isChunking,
    error: error?.message ?? transactionStore.error,
    refetch,
  };
}
