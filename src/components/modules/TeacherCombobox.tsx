'use client'

import * as React from "react"
import { Check, ChevronsUpDown, Search } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"

interface TeacherComboboxProps {
  teachers: { id: string; full_name: string | null }[]
  value: string
  onChange: (value: string) => void
  className?: string
  disabled?: boolean
}

export function TeacherCombobox({ teachers, value, onChange, className, disabled = false }: TeacherComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  const filteredTeachers = teachers.filter((teacher) =>
    teacher.full_name?.toLowerCase().includes(search.toLowerCase())
  )

  const selectedTeacher = teachers.find((teacher) => teacher.id === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between h-11 px-3 bg-white border-slate-200 text-slate-800 hover:bg-slate-50 font-normal shadow-sm", className)}
        >
          {value
            ? selectedTeacher?.full_name || "Unknown Teacher"
            : "Select a teacher..."}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50 text-slate-400" />
        </Button>
      } />
      <PopoverContent className="w-[350px] p-0 border-slate-200 bg-white shadow-md rounded-xl overflow-hidden" align="start">
        <div className="flex items-center border-b border-slate-100 px-3 py-2 bg-slate-50">
          <Search className="mr-2 h-4 w-4 shrink-0 opacity-50 text-slate-400" />
          <input
            className="flex h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 text-slate-800 font-medium"
            placeholder="Search teachers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <ScrollArea className="h-[240px]">
          <div className="p-2 space-y-1">
            {filteredTeachers.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 italic">No teachers found.</div>
            ) : (
              filteredTeachers.map((teacher) => (
                <div
                  key={teacher.id}
                  onClick={() => {
                    onChange(teacher.id === value ? "" : teacher.id)
                    setOpen(false)
                  }}
                  className={cn(
                    "relative flex cursor-pointer select-none items-center rounded-lg px-2.5 py-2.5 text-sm outline-none transition-colors hover:bg-emerald-50 hover:text-emerald-900",
                    value === teacher.id ? "bg-emerald-50 text-emerald-900 font-semibold" : "text-slate-700"
                  )}
                >
                  <Check
                    className={cn(
                      "mr-3 h-4 w-4 text-emerald-600",
                      value === teacher.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {teacher.full_name}
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
