'use client'

import React, { useState, useEffect } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'

interface CompletionChartProps {
  data: {
    title: string
    completionRate: number
  }[]
}

export function CompletionChart({ data }: CompletionChartProps) {
  const [isMounted, setIsMounted] = useState(false)

  // Only render after mount to ensure container dimensions are available
  // and to prevent hydration mismatches with dynamic widths
  useEffect(() => {
    setIsMounted(true)
  }, [])

  if (!isMounted) {
    return <div className="w-full h-full min-h-[300px] bg-slate-50/50 animate-pulse" />
  }

  return (
    <div className="w-full h-full min-h-[300px] mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart 
          data={data} 
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f8fafc" />
          <XAxis 
            dataKey="title" 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'serif', fontStyle: 'italic' }}
            interval={0}
          />
          <YAxis 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'serif', fontStyle: 'italic' }}
            domain={[0, 100]}
          />
          <Tooltip 
            cursor={{ fill: '#f8fafc' }}
            contentStyle={{ 
              borderRadius: '0px', 
              border: '1px solid #f1f5f9',
              boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.02)',
              fontSize: '12px',
              fontFamily: 'serif',
              fontStyle: 'italic'
            }}
          />
          <Bar dataKey="completionRate" barSize={24}>
            {data.map((_, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill="#475569" 
                fillOpacity={0.1} 
                stroke="#475569" 
                strokeWidth={0.5} 
                className="hover:fill-opacity-100 transition-all duration-500 cursor-crosshair" 
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
