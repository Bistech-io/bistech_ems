'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BangladeshDateInputProps {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
  disabled?: boolean;
  required?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  className?: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isoToBangladeshDate(iso: string): string {
  const trimmed = iso.trim().slice(0, 10);
  if (!ISO_DATE_RE.test(trimmed)) return '';
  const [yyyy, mm, dd] = trimmed.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

function isValidCalendarDate(day: number, month: number, year: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function formatDigitsToBd(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function BangladeshDateInput({
  id,
  value,
  onChange,
  disabled = false,
  required = false,
  min,
  max,
  placeholder = 'DD/MM/YYYY',
  className,
}: BangladeshDateInputProps) {
  const pickerRef = useRef<HTMLInputElement>(null);
  const [draftText, setDraftText] = useState<string | null>(null);

  const displayValue = draftText ?? isoToBangladeshDate(value);

  function handleTextChange(e: ChangeEvent<HTMLInputElement>) {
    const formatted = formatDigitsToBd(e.target.value);
    setDraftText(formatted);

    if (formatted === '') {
      onChange('');
      return;
    }

    if (formatted.length === 10) {
      const [ddStr, mmStr, yyyyStr] = formatted.split('/');
      const dd = Number(ddStr);
      const mm = Number(mmStr);
      const yyyy = Number(yyyyStr);
      if (isValidCalendarDate(dd, mm, yyyy)) {
        onChange(`${yyyyStr}-${mmStr}-${ddStr}`);
      }
    }
  }

  function handleBlur() {
    if (draftText === null) return;
    if (draftText === '') {
      setDraftText(null);
      onChange('');
      return;
    }
    if (draftText.length === 10) {
      const [ddStr, mmStr, yyyyStr] = draftText.split('/');
      if (isValidCalendarDate(Number(ddStr), Number(mmStr), Number(yyyyStr))) {
        onChange(`${yyyyStr}-${mmStr}-${ddStr}`);
        setDraftText(null);
        return;
      }
    }
    // Revert invalid/partial input to current prop value
    setDraftText(null);
  }

  function handlePickerChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.value;
    setDraftText(null);
    onChange(picked);
  }

  function openNativePicker() {
    if (disabled || !pickerRef.current) return;
    try {
      if (typeof pickerRef.current.showPicker === 'function') {
        pickerRef.current.showPicker();
      } else {
        pickerRef.current.click();
      }
    } catch {
      pickerRef.current.click();
    }
  }

  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={10}
        required={required}
        disabled={disabled}
        value={displayValue}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        className={cn('pr-9', className)}
      />
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        min={min}
        max={max}
        value={ISO_DATE_RE.test(value.slice(0, 10)) ? value.slice(0, 10) : ''}
        onChange={handlePickerChange}
        className="pointer-events-none absolute right-2 h-5 w-5 opacity-0"
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={openNativePicker}
        aria-label="Open calendar picker"
        className="absolute right-2.5 flex h-6 w-6 items-center justify-center rounded-md text-[#6E8078] transition-colors hover:text-[#4CAF7D] disabled:pointer-events-none disabled:opacity-40"
      >
        <Calendar className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
