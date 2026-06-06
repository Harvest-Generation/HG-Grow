'use client'

import React from 'react'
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
  return (
    <div className="w-full aspect-[4/3] md:aspect-[16/9] lg:aspect-[2.5/1] min-h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f8fafc" />
          <XAxis 
            dataKey="title" 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'serif', italic: true }}
            interval={0}
          />
          <YAxis 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'serif' }}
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
              <Cell key={`cell-${index}`} fill="#475569" fillOpacity={0.1} stroke="#475569" strokeWidth={0.5} className="hover:fill-opacity-100 transition-all duration-500 cursor-crosshair" />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
