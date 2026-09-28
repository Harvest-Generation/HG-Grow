'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * One-time-code field drawn as one box per digit.
 *
 * A single real <input> sits invisibly over the boxes, so paste, keyboard
 * editing and iOS/Android "fill code from email/SMS" keep working natively;
 * the boxes are purely visual.
 */
export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled,
  autoFocus,
  id,
}: {
  value: string
  onChange: (value: string) => void
  length?: number
  disabled?: boolean
  autoFocus?: boolean
  id?: string
}) {
  const [focused, setFocused] = useState(Boolean(autoFocus))
  const activeIndex = Math.min(value.length, length - 1)
  const inputRef = useRef<HTMLInputElement>(null)

  // The field often mounts while the "sending code" request is still pending
  // (disabled), which makes the native autoFocus a no-op; focus once enabled.
  useEffect(() => {
    if (autoFocus && !disabled) inputRef.current?.focus()
  }, [autoFocus, disabled])

  function keepCaretAtEnd(input: HTMLInputElement) {
    const end = input.value.length
    input.setSelectionRange(end, end)
  }

  return (
    <div className="relative">
      <div className="grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }} aria-hidden="true">
        {Array.from({ length }, (_, index) => {
          const digit = value[index] ?? ''
          const isActive = focused && index === activeIndex && value.length < length
          return (
            <div
              key={index}
              className={cn(
                'flex h-14 items-center justify-center rounded-[10px] border bg-white text-2xl font-semibold tabular-nums text-slate-900 transition-colors',
                isActive ? 'border-slate-900 ring-2 ring-slate-900/10' : digit ? 'border-slate-400' : 'border-slate-200',
                disabled && 'bg-slate-50 text-slate-400'
              )}
            >
              {digit || (isActive && <span className="h-6 w-px animate-pulse bg-slate-900" />)}
            </div>
          )
        })}
      </div>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        aria-label={`${length}-digit verification code`}
        value={value}
        onChange={event => onChange(event.target.value.replace(/\D/g, '').slice(0, length))}
        onFocus={event => { setFocused(true); keepCaretAtEnd(event.currentTarget) }}
        onClick={event => keepCaretAtEnd(event.currentTarget)}
        onBlur={() => setFocused(false)}
        disabled={disabled}
        // 16px text stops iOS zooming in on focus; the input itself is invisible.
        className="absolute inset-0 h-full w-full cursor-text text-base opacity-0 caret-transparent disabled:cursor-not-allowed"
      />
    </div>
  )
}
