'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

export default function AnalyticsDashboard() {
  const [data, setData] = useState({ totalLearners: 0, activeThisWeek: 0, publishedModules: 0 })
  const [chartData, setChartData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      const supabase = createClient()

      // Simple mock loading of aggregates for now
      // In production, these should be securely fetched via an RPC call or complex server query
      const [{ count: totalLearners }, { count: publishedModules }] = await Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'learner'),
        supabase.from('modules').select('*', { count: 'exact', head: true }).eq('is_published', true)
      ])

      const { data: progressData } = await supabase.from('learner_progress').select('module_id, status')
      
      const counts: Record<string, number> = {}
      if (progressData) {
      progressData.forEach((p: { module_id: string; status: string }) => {
          if (p.status === 'completed') {
            counts[p.module_id] = (counts[p.module_id] || 0) + 1
          }
        })
      }

      // Map module ids to titles
      const { data: modules } = await supabase.from('modules').select('id, title')
      const formattedChart = modules?.map((m: { id: string; title: string }) => ({
        name: m.title.substring(0, 15) + '...',
        completions: counts[m.id] || 0
      })) || []

      setData({
        totalLearners: totalLearners || 0,
        activeThisWeek: Math.floor((totalLearners || 0) * 0.8), // Placeholder logic
        publishedModules: publishedModules || 0
      })
      setChartData(formattedChart)
      setLoading(false)
    }
    loadData()
  }, [])

  if (loading) return <div className="p-8 text-center animate-pulse">Loading Analytics...</div>

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900 mb-8">Platform Analytics</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <p className="text-sm font-medium text-slate-500">Total Learners</p>
          <p className="text-3xl font-bold text-indigo-600 mt-2">{data.totalLearners}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <p className="text-sm font-medium text-slate-500">Active This Week</p>
          <p className="text-3xl font-bold text-emerald-600 mt-2">{data.activeThisWeek}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <p className="text-sm font-medium text-slate-500">Published Modules</p>
          <p className="text-3xl font-bold text-blue-600 mt-2">{data.publishedModules}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-medium text-slate-900 mb-6">Module Completions</h2>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#f1f5f9' }} />
              <Bar dataKey="completions" fill="#4f46e5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
