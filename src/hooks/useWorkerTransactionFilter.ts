/**
 * useWorkerTransactionFilter
 *
 * Delegates the filter + sort work to a dedicated Web Worker so the main
 * rendering thread stays free during heavy computation on large transaction
 * arrays (>500 records).
 *
 * Falls back to a synchronous in-process filter when:
 *  - Web Workers are not available (SSR / test environments).
 *  - The dataset is below the threshold (≤ 500 records).
 */

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  useDeferredValue,
} from 'react';
import type { Transaction, TransactionType, TransactionStatus } from '@/store/transactionStore';
import type { FilterCriteria, FilterRequest, FilterResponse } from '@/workers/transactionFilter.worker';
import { CHUNK_THRESHOLD } from '@/utils/chunkLoader';

export type { FilterCriteria };

interface UseWorkerTransactionFilterOptions {
  transactions: Transaction[];
  criteria: FilterCriteria;
}

interface UseWorkerTransactionFilterResult {
  filtered: Transaction[];
  /** True while the worker (or sync fallback) is computing */
  isFiltering: boolean;
}

// ─── Synchronous fallback ────────────────────────────────────────────────────
// Mirrors the logic in the worker so we can use it when workers are unavailable.

function filterAndSortSync(
  transactions: Transaction[],
  criteria: FilterCriteria,
): Transaction[] {
  let result = transactions;

  if (criteria.typeFilter !== 'all') {
    result = result.filter((tx) => tx.type === criteria.typeFilter);
  }

  if (criteria.statusFilter !== 'all') {
    result = result.filter((tx) => tx.status === criteria.statusFilter);
  }

  if (criteria.propertyFilter) {
    const propLower = criteria.propertyFilter.toLowerCase();
    result = result.filter((tx) => tx.propertyId?.toLowerCase().includes(propLower));
  }

  if (criteria.amountRange[0] > 0 || criteria.amountRange[1] < 1_000_000) {
    result = result.filter((tx) => {
      const value = parseFloat(tx.value ?? '0');
      return value >= criteria.amountRange[0] && value <= criteria.amountRange[1];
    });
  }

  if (criteria.gasPriceRange[0] > 0 || criteria.gasPriceRange[1] < 100) {
    result = result.filter((tx) => {
      const gasPrice = parseFloat(tx.gasPrice ?? '0');
      return gasPrice >= criteria.gasPriceRange[0] && gasPrice <= criteria.gasPriceRange[1];
    });
  }

  if (criteria.dateFrom !== null) {
    result = result.filter((tx) => tx.timestamp >= criteria.dateFrom!);
  }
  if (criteria.dateTo !== null) {
    result = result.filter((tx) => tx.timestamp <= criteria.dateTo!);
  }

  if (criteria.searchTerm) {
    const term = criteria.searchTerm.toLowerCase();
    result = result.filter(
      (tx) =>
        tx.hash.toLowerCase().includes(term) ||
        tx.description?.toLowerCase().includes(term) ||
        tx.from.toLowerCase().includes(term) ||
        tx.to?.toLowerCase().includes(term),
    );
  }

  return [...result].sort((a, b) => {
    let cmp = 0;
    if (criteria.sortBy === 'timestamp') {
      cmp = a.timestamp - b.timestamp;
    } else if (criteria.sortBy === 'value') {
      cmp = parseFloat(a.value ?? '0') - parseFloat(b.value ?? '0');
    } else if (criteria.sortBy === 'gasUsed') {
      cmp = parseFloat(a.gasUsed ?? '0') - parseFloat(b.gasUsed ?? '0');
    }
    return criteria.sortOrder === 'asc' ? cmp : -cmp;
  });
}

// ─── Check for Worker availability ──────────────────────────────────────────

function isWorkerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined'
  );
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useWorkerTransactionFilter({
  transactions,
  criteria,
}: UseWorkerTransactionFilterOptions): UseWorkerTransactionFilterResult {
  const workerRef = useRef<Worker | null>(null);
  const [filtered, setFiltered] = useState<Transaction[]>([]);
  const [isFiltering, setIsFiltering] = useState(false);

  // Defer expensive criteria changes so React can render intermediate UI first.
  const deferredCriteria = useDeferredValue(criteria);
  const deferredTransactions = useDeferredValue(transactions);

  // Initialise or reuse the worker (created once, torn down on unmount).
  const getWorker = useCallback((): Worker | null => {
    if (!isWorkerSupported()) return null;

    if (!workerRef.current) {
      workerRef.current = new Worker(
        new URL('../workers/transactionFilter.worker.ts', import.meta.url),
        { type: 'module' },
      );
    }

    return workerRef.current;
  }, []);

  useEffect(() => {
    // For small datasets skip the async worker round-trip entirely.
    if (deferredTransactions.length <= CHUNK_THRESHOLD || !isWorkerSupported()) {
      setIsFiltering(true);
      const result = filterAndSortSync(deferredTransactions, deferredCriteria);
      setFiltered(result);
      setIsFiltering(false);
      return;
    }

    const worker = getWorker();
    if (!worker) {
      // Worker unavailable — fall back to sync computation.
      setIsFiltering(true);
      const result = filterAndSortSync(deferredTransactions, deferredCriteria);
      setFiltered(result);
      setIsFiltering(false);
      return;
    }

    setIsFiltering(true);

    const handleMessage = (event: MessageEvent<FilterResponse>) => {
      if (event.data.type === 'FILTER_RESULT') {
        setFiltered(event.data.filtered);
        setIsFiltering(false);
      }
    };

    const handleError = () => {
      // Worker error — fall back silently to sync computation.
      const result = filterAndSortSync(deferredTransactions, deferredCriteria);
      setFiltered(result);
      setIsFiltering(false);
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);

    const request: FilterRequest = {
      type: 'FILTER',
      transactions: deferredTransactions,
      criteria: deferredCriteria,
    };

    worker.postMessage(request);

    return () => {
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
    };
  }, [deferredTransactions, deferredCriteria, getWorker]);

  // Terminate the worker when this hook is unmounted.
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  return { filtered, isFiltering };
}
