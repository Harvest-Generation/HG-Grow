'use client'

import { useState } from 'react'
import { format, isValid, parse } from 'date-fns'
import { CalendarIcon, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const VALUE_FORMAT = 'yyyy-MM-dd'

function parseValue(value: string | undefined) {
  if (!value) return undefined
  const date = parse(value, VALUE_FORMAT, new Date())
  return isValid(date) ? date : undefined
}

/**
 * Calendar date picker for the GET report filters. The chosen day is written to
 * a hidden `yyyy-mm-dd` input, so the surrounding server-rendered form (and the
 * shareable filter URL) works exactly as it did with a native date input.
 */
export function DateFilterField({ name, label, defaultValue, className }: {
  name: string
  label: string
  defaultValue?: string
  className?: string
}) {
  const [date, setDate] = useState(() => parseValue(defaultValue))
  const [open, setOpen] = useState(false)

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-sm font-medium text-foreground">{label}</span>
      <input type="hidden" name={name} value={date ? format(date, VALUE_FORMAT) : ''} />
      <div className="relative">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            aria-label={date ? `${label}: ${format(date, 'd MMMM yyyy')}` : `${label}: choose a date`}
            className={cn(
              'flex h-11 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-left text-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
              date ? 'text-slate-900' : 'text-slate-400'
            )}
          >
            <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{date ? format(date, 'd MMM yyyy') : 'Any date'}</span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-0">
            <Calendar
              mode="single"
              selected={date}
              defaultMonth={date}
              captionLayout="dropdown"
              startMonth={new Date(new Date().getFullYear() - 5, 0)}
              endMonth={new Date(new Date().getFullYear() + 1, 11)}
              onSelect={value => { setDate(value); setOpen(false) }}
            />
          </PopoverContent>
        </Popover>
        {date && (
          <button
            type="button"
            onClick={() => setDate(undefined)}
            aria-label={`Clear ${label.toLowerCase()} date`}
            className="touch-target-44 absolute right-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
