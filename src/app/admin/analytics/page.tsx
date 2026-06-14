import { getAdminAnalytics } from '@/lib/actions/analytics.actions'
import { Users, BookOpen, MessageCircle, ShieldAlert } from 'lucide-react'

export default async function AnalyticsDashboard() {
  const result = await getAdminAnalytics()

  if (!result.success) {
    return (
      <div className="p-12 flex flex-col items-center justify-center text-center border rounded-xl bg-slate-50 border-slate-200">
        <ShieldAlert className="w-10 h-10 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Access Denied</h2>
        <p className="text-slate-500">{result.error}</p>
      </div>
    )
  }

  const { data } = result

  return (
    <div className="max-w-5xl mx-auto py-12 px-6 sm:px-8 animate-in fade-in duration-700">
      <div className="mb-12 flex flex-col items-center text-center">
        <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight mb-3">Platform Analytics</h1>
        <p className="text-slate-500 text-lg max-w-lg">Track learner engagement, module progression, and formal teacher assignments across your church.</p>
      </div>
      
      {/* Top Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
        <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-8 flex flex-col items-center text-center transition-transform duration-300">
          <div className="p-4 bg-indigo-100/50 rounded-full mb-4">
            <Users className="w-7 h-7 text-indigo-600" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-1">Total Learners</p>
            <p className="text-4xl font-extrabold text-slate-800">{data.totalLearners}</p>
          </div>
        </div>
        
        <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-8 flex flex-col items-center text-center transition-transform duration-300">
          <div className="p-4 bg-blue-100/50 rounded-full mb-4">
            <BookOpen className="w-7 h-7 text-blue-600" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-1">Published Modules</p>
            <p className="text-4xl font-extrabold text-slate-800">{data.totalModules}</p>
          </div>
        </div>
        
        <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-8 flex flex-col items-center text-center transition-transform duration-300">
          <div className="p-4 bg-emerald-100/50 rounded-full mb-4">
            <MessageCircle className="w-7 h-7 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-1">WhatsApp Requests</p>
            <p className="text-4xl font-extrabold text-slate-800">{data.whatsappRequests}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Dynamic Teacher Capture from WhatsApp */}
        <div className="bg-white/70 backdrop-blur-xl rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 overflow-hidden flex flex-col">
          <div className="bg-white/40 px-8 py-6 border-b border-white/50 text-center">
            <h2 className="text-xl font-bold text-slate-800">Dynamic Teacher Tracking</h2>
            <p className="text-sm text-slate-500 mt-1">Captured dynamically when learners request study notes.</p>
          </div>
          
          <div className="p-0">
            {data.teacherStats.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic">No data captured yet.</div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.teacherStats.map((stat, idx) => (
                  <li key={idx} className="p-6 md:p-8 hover:bg-white/50 transition-colors">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-5 gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-slate-800">{stat.teacherName}</h3>
                        <div className="inline-flex items-center px-3 py-1 mt-2 rounded-full bg-emerald-50 border border-emerald-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-2"></span>
                          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">{stat.requestCount} Notes Requested</span>
                        </div>
                      </div>
                    </div>
                    <div className="bg-slate-50/50 rounded-2xl p-5 border border-slate-100/50">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Active Learners Studying Under Teacher</p>
                      <div className="flex flex-wrap gap-2">
                        {stat.learners.map((learner, lIdx) => (
                          <span key={lIdx} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white text-slate-700 border border-slate-200 shadow-sm">
                            {learner}
                          </span>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Formal Database Assignments */}
        <div className="bg-white/70 backdrop-blur-xl rounded-[2.5rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 overflow-hidden flex flex-col">
          <div className="bg-white/40 px-8 py-6 border-b border-white/50 text-center">
            <h2 className="text-xl font-bold text-slate-800">Formal Cohort Assignments</h2>
            <p className="text-sm text-slate-500 mt-1">Official database mapping of Students to Teachers.</p>
          </div>
          
          <div className="p-0">
            {data.formalAssignments.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center">
                <ShieldAlert className="w-8 h-8 text-slate-300 mb-3" />
                <p className="text-slate-500 italic text-sm">No formal teacher assignments found in the database yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 text-xs font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100">
                      <th className="px-6 py-4">Learner</th>
                      <th className="px-6 py-4">Assigned Teacher</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.formalAssignments.map((assignment, idx) => (
                      <tr key={idx} className="hover:bg-white/50 transition-colors">
                        <td className="px-8 py-5">
                          <p className="font-bold text-slate-800">{assignment.learnerName}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{assignment.learnerEmail}</p>
                        </td>
                        <td className="px-8 py-5">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-indigo-50/80 text-indigo-700 border border-indigo-100/50">
                            {assignment.teacherName}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
