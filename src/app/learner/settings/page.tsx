import { getProfile } from '@/lib/actions/profile.actions'
import { ProfileSettingsForm } from '@/components/learners/ProfileSettingsForm'

export default async function LearnerSettingsPage() {
  const result = await getProfile()

  if (!result.success) {
    return (
      <div className="p-12 text-center border border-dashed border-slate-200 bg-slate-50/20">
        <p className="text-slate-500  text-sm">Failed to load profile settings: {result.error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-10">
        <div className="space-y-2">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-800">Profile Settings</h2>
          <p className="text-slate-500 text-lg max-w-lg">Manage your personal information, profile picture, and communication preferences.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl p-6 md:p-8 border border-border">
        <ProfileSettingsForm initialData={result.data} />
      </div>
    </div>
  )
}
