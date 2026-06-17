/**
 * Transaction Filter Web Worker
 *
 * Offloads heavy filter + sort computation from the main rendering thread.
 * Receives a FilterRequest message and replies with a FilterResponse containing
 * the filtered, sorted result slice — keeping the UI thread free to paint.
 *
 * This worker is instantiated via `new Worker(new URL(...))` in supported
 * environments.  Next.js / Turbopack bundles `*.worker.ts` as a separate chunk
 * when created with the URL constructor pattern.
 */

import type { Transaction, TransactionType, TransactionStatus } from '@/store/transactionStore';

export interface FilterCriteria {
  typeFilter: TransactionType | 'all';
  statusFilter: TransactionStatus | 'all';
  propertyFilter: string;
  amountRange: [number, number];
  gasPriceRange: [number, number];
  dateFrom: number | null;  // ms timestamp
  dateTo: number | null;    // ms timestamp
  searchTerm: string;
  sortBy: 'timestamp' | 'value' | 'gasUsed';
  sortOrder: 'asc' | 'desc';
}

export interface FilterRequest {
  type: 'FILTER';
  transactions: Transaction[];
  criteria: FilterCriteria;
}

export interface FilterResponse {
  type: 'FILTER_RESULT';
  filtered: Transaction[];
  /** Total count after filtering (before any pagination the UI applies) */
  total: number;
}

// ─── Worker message handler ─────────────────────────────────────────────────

self.onmessage = (event: MessageEvent<FilterRequest>) => {
  const { type, transactions, criteria } = event.data;

  if (type !== 'FILTER') return;

  const result = filterAndSort(transactions, criteria);

  const response: FilterResponse = {
    type: 'FILTER_RESULT',
    filtered: result,
    total: result.length,
  };

  self.postMessage(response);
};

// ─── Pure filter + sort logic ────────────────────────────────────────────────

function filterAndSort(transactions: Transaction[], criteria: FilterCriteria): Transaction[] {
  let filtered = transactions;

  // Type filter
  if (criteria.typeFilter !== 'all') {
    filtered = filtered.filter((tx) => tx.type === criteria.typeFilter);
  }

  // Status filter
  if (criteria.statusFilter !== 'all') {
    filtered = filtered.filter((tx) => tx.status === criteria.statusFilter);
  }

  // Property filter
  if (criteria.propertyFilter) {
    const propLower = criteria.propertyFilter.toLowerCase();
    filtered = filtered.filter((tx) => tx.propertyId?.toLowerCase().includes(propLower));
  }

  // Amount range
  if (criteria.amountRange[0] > 0 || criteria.amountRange[1] < 1_000_000) {
    filtered = filtered.filter((tx) => {
      const value = parseFloat(tx.value ?? '0');
      return value >= criteria.amountRange[0] && value <= criteria.amountRange[1];
    });
  }

  // Gas price range
  if (criteria.gasPriceRange[0] > 0 || criteria.gasPriceRange[1] < 100) {
    filtered = filtered.filter((tx) => {
      const gasPrice = parseFloat(tx.gasPrice ?? '0');
      return gasPrice >= criteria.gasPriceRange[0] && gasPrice <= criteria.gasPriceRange[1];
    });
  }

  // Date range
  if (criteria.dateFrom !== null) {
    filtered = filtered.filter((tx) => tx.timestamp >= criteria.dateFrom!);
  }
  if (criteria.dateTo !== null) {
    filtered = filtered.filter((tx) => tx.timestamp <= criteria.dateTo!);
  }

  // Search term
  if (criteria.searchTerm) {
    const term = criteria.searchTerm.toLowerCase();
    filtered = filtered.filter(
      (tx) =>
        tx.hash.toLowerCase().includes(term) ||
        tx.description?.toLowerCase().includes(term) ||
        tx.from.toLowerCase().includes(term) ||
        tx.to?.toLowerCase().includes(term),
    );
  }

  // Sort
  const sorted = [...filtered].sort((a, b) => {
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

  return sorted;
}
