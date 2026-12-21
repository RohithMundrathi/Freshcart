'use client';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { Pagination } from '@astryxdesign/core/Pagination';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/20/solid';
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type RowSelectionState, type SortingState } from '@tanstack/react-table';
import { useEffect, useState } from 'react';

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

/** Click-to-sort headers, pagination, optional row select, and loading / empty / error states, on the Astryx Table. */
export function DataTable<T>({ columns, data, getRowId, loading, error, onRetry, emptyTitle = 'Nothing here yet', emptyMessage = 'Rows will show up here.', pageSize = 10, selectable, onSelectionChange, onRowClick }: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selection, setSelection] = useState<RowSelectionState>({});

  const cols: ColumnDef<T, any>[] = selectable
    ? [{
        id: 'select',
        header: ({ table }) => <CheckboxInput label="Select all rows on this page" isLabelHidden value={table.getIsAllPageRowsSelected()} onChange={(v) => table.toggleAllPageRowsSelected(v)} />,
        cell: ({ row }) => <CheckboxInput label="Select row" isLabelHidden value={row.getIsSelected()} onChange={(v) => row.toggleSelected(v)} />,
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

  if (error) return <EmptyState title="We could not load this" description={error} actions={onRetry ? <Button label="Try again" onClick={onRetry} /> : undefined} />;
  if (!loading && data.length === 0) return <EmptyState title={emptyTitle} description={emptyMessage} />;

  return (
    <Card padding={0}>
      <VStack gap={0}>
        <Table hasHover={!!onRowClick}>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => {
                  const dir = h.column.getIsSorted();
                  const head = flexRender(h.column.columnDef.header, h.getContext());
                  return (
                    <TableHeaderCell key={h.id} aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}>
                      {h.column.getCanSort() ? (
                        <Button variant="ghost" size="sm" label={typeof h.column.columnDef.header === 'string' ? h.column.columnDef.header : h.column.id} onClick={h.column.getToggleSortingHandler()}
                          icon={dir === 'asc' ? <ChevronUpIcon width={14} height={14} /> : <ChevronDownIcon width={14} height={14} />} />
                      ) : head}
                    </TableHeaderCell>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 5 }, (_, i) => (
                  <TableRow key={i}>{cols.map((_, j) => <TableCell key={j}><Skeleton height={16} index={i} /></TableCell>)}</TableRow>
                ))
              : table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id} onClick={onRowClick ? () => onRowClick(row.original) : undefined}>
                    {row.getVisibleCells().map((c) => <TableCell key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>)}
                  </TableRow>
                ))}
          </TableBody>
        </Table>
        <HStack gap={1} padding={2} vAlign="center" hAlign="between" wrap="wrap">
          <Text type="supporting">{loading ? 'Loading' : `${data.length} row${data.length === 1 ? '' : 's'}${selectable ? `, ${Object.keys(selection).length} selected` : ''}`}</Text>
          <Pagination page={table.getState().pagination.pageIndex + 1} onChange={(p) => table.setPageIndex(p - 1)} totalItems={data.length} pageSize={pageSize} variant="compact" />
        </HStack>
      </VStack>
    </Card>
  );
}
