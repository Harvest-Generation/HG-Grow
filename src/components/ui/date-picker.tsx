'use client'

import { useState } from 'react'
import { format, isValid, parse } from 'date-fns'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function parseDate(value?: string) {
  if (!value) return undefined
  const date = parse(value, 'yyyy-MM-dd', new Date())
  return isValid(date) ? date : undefined
}

/** Controlled calendar dates stay as yyyy-MM-dd, without time-zone conversion. */
export function DatePicker({ id, label, value, onChange, min, disabled }: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const date = parseDate(value)
  const minimum = parseDate(min)
  const today = new Date()

  function selectDate(selected: Date | undefined) {
    if (!selected) return
    onChange(format(selected, 'yyyy-MM-dd'))
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        type="button"
        disabled={disabled}
        aria-label={`${label}: ${date ? format(date, 'd MMMM yyyy') : 'choose a date'}`}
        className={cn(
          'group flex h-11 w-full items-center gap-3 rounded-lg border border-input bg-background pl-3 pr-4 text-left text-sm shadow-none transition-colors hover:border-primary/40 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:border-primary/40 data-popup-open:bg-background disabled:pointer-events-none disabled:opacity-50',
          date ? 'font-medium text-slate-900' : 'text-slate-500'
        )}
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg text-primary">
          <CalendarDays className="size-4" aria-hidden="true" />
        </span>
        <span className="flex-1 truncate">{date ? format(date, 'd MMM yyyy') : 'Select date'}</span>
        <ChevronDown className="size-4 shrink-0 text-slate-400 transition-transform motion-reduce:transition-none group-data-popup-open:rotate-180" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="w-auto max-w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-2xl bg-popover p-0 text-popover-foreground shadow-overlay">
        <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3">
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">{date ? format(date, 'EEEE, d MMMM yyyy') : 'Choose a validity date'}</p>
        </div>
        <Calendar
          mode="single"
          required
          selected={date}
          defaultMonth={date ?? minimum}
          disabled={minimum ? { before: minimum } : undefined}
          onSelect={selectDate}
          autoFocus
          className="p-3 [--cell-size:2.75rem] sm:[--cell-size:2.25rem] [--cell-radius:0.5rem]"
        />
        <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
          <span className="text-xs text-slate-500">All-day validity</span>
          <Button type="button" variant="ghost" size="sm" disabled={Boolean(min && format(today, 'yyyy-MM-dd') < min)} onClick={() => selectDate(today)} className="rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 hover:text-primary">
            Today
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
