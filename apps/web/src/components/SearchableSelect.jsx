import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export function SearchableSelect({
  id,
  options = [],
  value = '',
  onChange,
  placeholder = 'Select option',
  searchPlaceholder = 'Type to search...',
  allowCustom = false,
  customLabel = 'Other (Enter manually)',
  invalid = false,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const selectedLabel = useMemo(() => {
    if (value === '__custom__') return customLabel;
    const hit = options.find((o) => String(o.value) === String(value));
    return hit ? hit.label : '';
  }, [options, value, customLabel]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 150);
    return options.filter((o) => String(o.label).toLowerCase().includes(q)).slice(0, 150);
  }, [options, query]);

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        style={{
          width: '100%',
          minHeight: 44,
          padding: '10px 14px',
          borderRadius: 8,
          border: `1px solid ${invalid ? '#DC2626' : open ? '#104D78' : '#C3D1DD'}`,
          background: disabled ? '#F2F5F9' : invalid ? '#FEF2F2' : '#FFFFFF',
          boxShadow: open
            ? '0 0 0 3px rgba(16, 77, 120, 0.14)'
            : invalid
              ? '0 0 0 1px rgba(220, 38, 38, 0.18)'
              : 'none',
          color: selectedLabel ? '#182C3D' : '#6E8194',
          fontSize: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
          transition: 'border-color 150ms ease, box-shadow 150ms ease',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selectedLabel || placeholder}
        </span>
        <ChevronDown
          size={16}
          style={{
            color: open ? '#104D78' : '#52677B',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 150ms ease',
            flexShrink: 0,
          }}
        />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 80,
            background: '#FFFFFF',
            border: '1px solid #D9E3EB',
            borderRadius: 10,
            boxShadow: '0 12px 32px rgba(16, 45, 77, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '8px 10px',
              borderBottom: '1px solid #E6EDF3',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: '#F7F9FC',
            }}
          >
            <Search size={14} style={{ color: '#6E8194', flexShrink: 0 }} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: 13.5,
                color: '#182C3D',
                padding: '4px 0',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 2,
                  cursor: 'pointer',
                  color: '#6E8194',
                  display: 'inline-flex',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div
            role="listbox"
            style={{
              maxHeight: 240,
              overflowY: 'auto',
              padding: '4px',
            }}
          >
            {filtered.length === 0 ? (
              <div style={{ padding: '12px 10px', fontSize: 13, color: '#6E8194', textAlign: 'center' }}>
                No matches found
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value, opt);
                      setOpen(false);
                      setQuery('');
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      border: 'none',
                      borderRadius: 6,
                      background: isSelected ? '#EBF2F8' : 'transparent',
                      color: isSelected ? '#102D4D' : '#182C3D',
                      fontWeight: isSelected ? 600 : 400,
                      fontSize: 13.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = '#F2F5F9';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {opt.label}
                    </span>
                    {isSelected && <Check size={14} style={{ color: '#104D78', flexShrink: 0 }} />}
                  </button>
                );
              })
            )}

            {allowCustom && (
              <button
                type="button"
                onClick={() => {
                  onChange('__custom__', { value: '__custom__', label: customLabel });
                  setOpen(false);
                  setQuery('');
                }}
                style={{
                  width: '100%',
                  marginTop: 4,
                  padding: '9px 10px',
                  border: 'none',
                  borderTop: '1px solid #E6EDF3',
                  borderRadius: '0 0 6px 6px',
                  background: value === '__custom__' ? '#FFF4EB' : '#FBFDFE',
                  color: '#D86E16',
                  fontWeight: 600,
                  fontSize: 13,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                + {customLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
