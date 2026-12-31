import React, { useMemo, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { DayPicker, type DateRange } from 'react-day-picker';
import { endOfMonth, format, isValid, parseISO, startOfMonth, subDays } from 'date-fns';
import { ArrowDown, ArrowUp, Calendar, Clock, Search, X } from 'lucide-react';
import { EmptyState } from './feedback.js';

function parseDateValue(value?: string): Date | undefined {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

function toIsoDate(date?: Date): string {
  return date && isValid(date) ? format(date, 'yyyy-MM-dd') : '';
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`uf-search-wrap ${className}`}>
      <Search size={16} className="uf-search-icon" aria-hidden="true" />
      <input
        type="search"
        aria-label={ariaLabel}
        className="form-input uf-search-input"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          className="uf-search-clear"
          aria-label="Clear search"
          onClick={() => onChange('')}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function DateRangePicker({
  from,
  to,
  onChange,
  placeholder = 'Pick date range',
}: {
  from: string;
  to: string;
  onChange: (next: { from: string; to: string }) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hasPickedStart, setHasPickedStart] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setHasPickedStart(false);
    }
  };

  const selected: DateRange | undefined = useMemo(() => {
    const f = parseDateValue(from);
    const t = parseDateValue(to);
    if (!f && !t) return undefined;
    return { from: f, to: t };
  }, [from, to]);

  const label = useMemo(() => {
    if (selected?.from && selected?.to) {
      return `${format(selected.from, 'dd MMM yyyy')} – ${format(selected.to, 'dd MMM yyyy')}`;
    }
    if (selected?.from) {
      return `From ${format(selected.from, 'dd MMM yyyy')}`;
    }
    if (selected?.to) {
      return `Until ${format(selected.to, 'dd MMM yyyy')}`;
    }
    return placeholder;
  }, [selected, placeholder]);

  const applyPreset = (range: { from: Date; to: Date }) => {
    onChange({ from: toIsoDate(range.from), to: toIsoDate(range.to) });
    setOpen(false);
  };

  const today = new Date();

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Select date range"
          className={`uf-date-trigger ${!from && !to ? 'is-placeholder' : ''}`}
        >
          <Calendar size={15} style={{ color: 'var(--uf-muted)', flexShrink: 0 }} aria-hidden="true" />
          <span>{label}</span>
          {(from || to) && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date range"
              className="uf-date-clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange({ from: '', to: '' });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange({ from: '', to: '' });
                }
              }}
            >
              <X size={13} />
            </span>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="uf-popover-content" align="start" sideOffset={6}>
          <div className="uf-date-popover-layout">
            <div className="uf-date-presets">
              <button
                type="button"
                className="uf-date-preset-btn"
                onClick={() => applyPreset({ from: today, to: today })}
              >
                Today
              </button>
              <button
                type="button"
                className="uf-date-preset-btn"
                onClick={() => applyPreset({ from: subDays(today, 6), to: today })}
              >
                Last 7 days
              </button>
              <button
                type="button"
                className="uf-date-preset-btn"
                onClick={() => applyPreset({ from: subDays(today, 29), to: today })}
              >
                Last 30 days
              </button>
              <button
                type="button"
                className="uf-date-preset-btn"
                onClick={() => applyPreset({ from: startOfMonth(today), to: endOfMonth(today) })}
              >
                This month
              </button>
              {(from || to) && (
                <button
                  type="button"
                  className="uf-date-preset-btn danger"
                  onClick={() => {
                    onChange({ from: '', to: '' });
                    setOpen(false);
                  }}
                >
                  Clear filter
                </button>
              )}
            </div>
            <DayPicker
              className="uf-rdp"
              mode="range"
              numberOfMonths={2}
              selected={selected}
              defaultMonth={selected?.from ?? today}
              onSelect={(range) => {
                const nextFrom = toIsoDate(range?.from);
                const nextTo = toIsoDate(range?.to);
                onChange({ from: nextFrom, to: nextTo });
                if (!nextFrom) {
                  setHasPickedStart(false);
                  return;
                }
                if (nextFrom && nextTo && (hasPickedStart || nextFrom !== nextTo)) {
                  setHasPickedStart(false);
                  setOpen(false);
                } else {
                  setHasPickedStart(true);
                }
              }}
            />
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function DateTimePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date & time',
  ariaLabel = 'Select date and time',
}: {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);

  const [datePart, timePart] = useMemo(() => {
    if (!value) return ['', '10:00'];
    const parts = value.split('T');
    return [parts[0] || '', (parts[1] || '10:00').slice(0, 5)];
  }, [value]);

  const selectedDate = useMemo(() => parseDateValue(datePart), [datePart]);

  const displayLabel = useMemo(() => {
    if (!selectedDate) return placeholder;
    return `${format(selectedDate, 'dd MMM yyyy')}, ${timePart}`;
  }, [selectedDate, timePart, placeholder]);

  const updateDateTime = (nextDate?: Date, nextTime?: string) => {
    const d = nextDate ?? selectedDate;
    if (!d) {
      onChange('');
      return;
    }
    const t = (nextTime ?? timePart) || '10:00';
    onChange(`${toIsoDate(d)}T${t}`);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-label={ariaLabel}
          className={`uf-date-trigger full-width ${!selectedDate ? 'is-placeholder' : ''}`}
        >
          <Calendar size={15} style={{ color: 'var(--uf-muted)', flexShrink: 0 }} aria-hidden="true" />
          <span>{displayLabel}</span>
          {value && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date and time"
              className="uf-date-clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange('');
                }
              }}
            >
              <X size={13} />
            </span>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="uf-popover-content" align="start" sideOffset={6}>
          <DayPicker
            className="uf-rdp"
            mode="single"
            selected={selectedDate}
            defaultMonth={selectedDate ?? new Date()}
            onSelect={(day) => {
              if (day) updateDateTime(day, timePart);
            }}
          />
          <div className="uf-datetime-footer">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--uf-navy)' }}>
              <Clock size={14} aria-hidden="true" />
              Time
              <input
                type="time"
                className="uf-time-input"
                value={timePart}
                onChange={(e) => updateDateTime(selectedDate ?? new Date(), e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function FilterBar({
  children,
  actions,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="uf-filter-bar" role="region" aria-label="Filters">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
        {children}
      </div>
      {actions && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyTitle = 'No records found',
  emptyDescription,
  emptyAction,
  pagination,
  selectable = false,
  selectedKeys,
  onToggleKey,
  onToggleAll,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  pagination?: {
    total: number;
    limit: number;
    offset: number;
    onOffsetChange: (nextOffset: number) => void;
  };
  selectable?: boolean;
  selectedKeys?: Set<string>;
  onToggleKey?: (key: string) => void;
  onToggleAll?: (checked: boolean) => void;
}) {
  const [sortState, setSortState] = React.useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);

  const sortedRows = React.useMemo(() => {
    if (!sortState) return rows;
    const col = columns.find((c) => c.key === sortState.key);
    if (!col?.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av === bv) return 0;
      const cmp = av < bv ? -1 : 1;
      return sortState.dir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, columns, sortState]);

  if (rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const allSelected =
    selectable &&
    selectedKeys !== undefined &&
    rows.length > 0 &&
    rows.every((r) => selectedKeys.has(rowKey(r)));

  return (
    <div className="uf-table-wrap">
      <table className="uf-table">
        <thead>
          <tr>
            {selectable && (
              <th style={{ width: 40 }}>
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  checked={allSelected}
                  onChange={(e) => onToggleAll?.(e.target.checked)}
                />
              </th>
            )}
            {columns.map((col) => {
              const isSorted = sortState?.key === col.key;
              return (
                <th key={col.key} style={{ textAlign: col.align ?? 'left' }}>
                  {col.sortable && col.sortValue ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSortState((prev) =>
                          prev && prev.key === col.key
                            ? prev.dir === 'asc'
                              ? { key: col.key, dir: 'desc' }
                              : null
                            : { key: col.key, dir: 'asc' }
                        )
                      }
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        font: 'inherit',
                        color: 'inherit',
                        textTransform: 'inherit',
                        letterSpacing: 'inherit',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <span>{col.header}</span>
                      {isSorted &&
                        (sortState.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => {
            const k = rowKey(row);
            return (
              <tr key={k}>
                {selectable && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select row ${k}`}
                      checked={Boolean(selectedKeys?.has(k))}
                      onChange={() => onToggleKey?.(k)}
                    />
                  </td>
                )}
                {columns.map((col) => (
                  <td key={col.key} style={{ textAlign: col.align ?? 'left' }}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>

      {pagination && pagination.total > pagination.limit && (
        <div className="uf-table-footer">
          <span className="uf-tabular">
            Showing {pagination.offset + 1}–{Math.min(pagination.offset + rows.length, pagination.total)} of{' '}
            {pagination.total}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={pagination.offset === 0}
              onClick={() => pagination.onOffsetChange(Math.max(0, pagination.offset - pagination.limit))}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={pagination.offset + rows.length >= pagination.total}
              onClick={() => pagination.onOffsetChange(pagination.offset + pagination.limit)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
