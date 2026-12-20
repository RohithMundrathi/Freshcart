'use client';
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type RowSelectionState, type SortingState } from '@tanstack/react-table';
import { useEffect, useState } from 'react';
import { Button, EmptyState, Icon, Skeleton } from '@/ui/fk';

type Props<T> = {
  columns: ColumnDef<T, any>[];
  data: T[];
  getRowId: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyMessage?: string;
  pageSize?: number;
  selectable?: boolean;
  onSelectionChange?: (rows: T[]) => void;
  onRowClick?: (row: T) => void;
};

/** Sticky header, click-to-sort, pagination, optional row select, and loading / empty / error states. Scrolls sideways on a phone. */
export function DataTable<T>({ columns, data, getRowId, loading, error, onRetry, emptyTitle = 'Nothing here yet', emptyMessage = 'Rows will show up here.', pageSize = 10, selectable, onSelectionChange, onRowClick }: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selection, setSelection] = useState<RowSelectionState>({});

  const cols: ColumnDef<T, any>[] = selectable
    ? [{
        id: 'select',
        header: ({ table }) => <input type="checkbox" aria-label="Select all rows on this page" checked={table.getIsAllPageRowsSelected()} onChange={table.getToggleAllPageRowsSelectedHandler()} className="size-s2 accent-brand" />,
        cell: ({ row }) => <input type="checkbox" aria-label="Select row" checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} onClick={(e) => e.stopPropagation()} className="size-s2 accent-brand" />,
        enableSorting: false,
      }, ...columns]
    : columns;

  const table = useReactTable({
    data, columns: cols, getRowId, state: { sorting, rowSelection: selection },
    onSortingChange: setSorting, onRowSelectionChange: setSelection, enableRowSelection: !!selectable,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });

  useEffect(() => {
    onSelectionChange?.(table.getSelectedRowModel().rows.map((r) => r.original));
  }, [selection]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <EmptyState art="basket" icon="alert" title="We could not load this" message={error} action={onRetry ? 'Try again' : undefined} onAction={onRetry} />;
  if (!loading && data.length === 0) return <EmptyState art="basket" title={emptyTitle} message={emptyMessage} />;

  return (
    <div className="rounded-lg border border-border bg-surface shadow-sm">
      <div className="max-h-[60vh] overflow-auto">
        <table className="w-full min-w-[640px] border-collapse text-body-sm">
          <thead className="sticky top-0 z-10 bg-surface-sunken text-left text-label text-ink-muted">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const dir = h.column.getIsSorted();
                  return (
                    <th key={h.id} scope="col" aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined} className="whitespace-nowrap px-s2 py-s1-5">
                      {h.column.getCanSort() ? (
                        <button type="button" onClick={h.column.getToggleSortingHandler()} className="inline-flex min-h-touch-min items-center gap-s0-5">
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          <Icon name={dir === 'asc' ? 'chev-up' : dir === 'desc' ? 'chev-down' : 'chev-down'} size={14} style={{ opacity: dir ? 1 : 0.35 }} />
                        </button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} className="border-t border-border"><td colSpan={cols.length} className="px-s2 py-s1-5"><Skeleton variant="line" /></td></tr>
                ))
              : table.getRowModel().rows.map((row) => (
                  <tr key={row.id} onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className={`border-t border-border ${onRowClick ? 'cursor-pointer hover:bg-surface-sunken' : ''} ${row.getIsSelected() ? 'bg-brand-subtle' : ''}`}>
                    {row.getVisibleCells().map((c) => <td key={c.id} className="px-s2 py-s1-5 align-middle">{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-s1 border-t border-border px-s2 py-s1 text-caption text-ink-muted">
        <span>{loading ? 'Loading' : `${data.length} row${data.length === 1 ? '' : 's'}${selectable ? `, ${Object.keys(selection).length} selected` : ''}`}</span>
        <span className="flex items-center gap-s1">
          <Button variant="ghost" size="sm" icon="chev-left" ariaLabel="Previous page" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} />
          <span className="tabular-nums">Page {table.getState().pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}</span>
          <Button variant="ghost" size="sm" icon="chev-right" ariaLabel="Next page" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} />
        </span>
      </div>
    </div>
  );
}
