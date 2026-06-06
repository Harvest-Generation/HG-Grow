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
    <div className="w-full aspect-[4/3] md:aspect-[16/9] lg:aspect-[2/1] min-h-[300px] mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis 
            dataKey="title" 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            interval={0}
          />
          <YAxis 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            domain={[0, 100]}
          />
          <Tooltip 
            cursor={{ fill: '#f8fafc' }}
            contentStyle={{ 
              borderRadius: '0px', 
              border: '1px solid #e2e8f0',
              boxShadow: 'none',
              fontSize: '12px',
              fontFamily: 'serif'
            }}
          />
          <Bar dataKey="completionRate" radius={[0, 0, 0, 0]}>
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill="#0f172a" />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
