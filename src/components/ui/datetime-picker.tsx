import * as React from "react"
import { format } from "date-fns"
import { Calendar as CalendarIcon, Clock } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Input } from "@/components/ui/input"

interface DateTimePickerProps {
  date: Date | undefined
  setDate: (date: Date | undefined) => void
  placeholder?: string
}

export function DateTimePicker({ date, setDate, placeholder = "Pick a date & time" }: DateTimePickerProps) {
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(date)
  const [timeValue, setTimeValue] = React.useState<string>(
    date ? format(date, "HH:mm") : "00:00"
  )

  React.useEffect(() => {
    if (date) {
      setSelectedDate(date)
      setTimeValue(format(date, "HH:mm"))
    } else {
      setSelectedDate(undefined)
      setTimeValue("00:00")
    }
  }, [date])

  const handleDateSelect = (newDate: Date | undefined) => {
    setSelectedDate(newDate)
    updateCombinedDate(newDate, timeValue)
  }

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = e.target.value
    setTimeValue(newTime)
    updateCombinedDate(selectedDate, newTime)
  }

  const updateCombinedDate = (d: Date | undefined, t: string) => {
    if (!d) {
      setDate(undefined)
      return
    }
    const [hours, minutes] = t.split(":").map(Number)
    const newDateTime = new Date(d)
    newDateTime.setHours(hours || 0, minutes || 0, 0, 0)
    setDate(newDateTime)
  }

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "flex w-full items-center justify-start text-left font-normal bg-background border border-input h-11 rounded-lg text-foreground shadow-none focus-visible:ring-3 focus-visible:ring-ring/50 px-4 hover:bg-muted/50",
          !date && "text-slate-500"
        )}
      >
        <CalendarIcon className="mr-2 h-4 w-4" />
        {date ? format(date, "PPP p") : <span>{placeholder}</span>}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 rounded-2xl shadow-overlay" align="start">
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={handleDateSelect}
          className="rounded-lg"
        />
        <div className="p-3 border-t border-slate-100 flex items-center gap-2 bg-slate-50 rounded-b-xl">
          <Clock className="w-4 h-4 text-slate-500" />
          <Input
            type="time"
            value={timeValue}
            onChange={handleTimeChange}
            className="flex-1 border-input shadow-none focus-visible:ring-ring/50 bg-background"
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
