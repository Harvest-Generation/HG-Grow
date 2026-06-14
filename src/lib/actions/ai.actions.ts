'use server'

import { createServerClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types/app.types'
import { generateText } from 'ai'
import { google } from '@ai-sdk/google'
import { openai } from '@ai-sdk/openai'

/**
 * AI Provider Configuration
 * Easily swap this out to use OpenAI by changing the model to:
 * const model = openai('gpt-4o-mini')
 * And ensure OPENAI_API_KEY is set in your .env.local
 */
const getModel = () => {
  // Using Google Gemini by default (fast & cost-effective)
  // Ensure GEMINI_API_KEY is in your environment variables
  return google('gemini-2.5-flash')
}

/**
 * AI Reflection Assistant
 * Generates a starting prompt for a learner's reflection based on the module context.
 */
export async function generateReflectionDraft(moduleTitle: string, moduleCategory: string): Promise<ActionResult<{ draft: string }>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    const { text } = await generateText({
      model: getModel(),
      system: 'You are a helpful discipleship mentor.',
      prompt: `A learner has just completed a study module titled "${moduleTitle}" in the category "${moduleCategory}".
Provide a short, thoughtful 2-3 sentence paragraph to help kickstart their personal reflection.
Ask an open-ended question about how they can apply this to their life.
Keep it encouraging, spiritual, and simple. Do not write a full essay, just a starting thought.`
    })

    return { success: true, data: { draft: text } }
  } catch (err: any) {
    console.error('[generateReflectionDraft]', err)
    return { success: false, error: err.message || 'Failed to generate reflection.' }
  }
}

/**
 * AI Mentor Insight
 * Generates a quick status report for the admin/teacher regarding a specific learner.
 */
export async function generateMentorInsight(learnerName: string, daysSinceActivity: number, currentModule: string, status: string): Promise<ActionResult<{ insight: string }>> {
  try {
    const supabase = await createServerClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return { success: false, error: 'Unauthenticated' }

    const { text } = await generateText({
      model: getModel(),
      system: 'You are an AI assistant for a discipleship platform.',
      prompt: `Provide a 2-sentence summary and recommendation for a teacher managing this learner:
- Learner Name: ${learnerName}
- Current Module: ${currentModule}
- Status: ${status}
- Days Since Activity: ${daysSinceActivity}

Give actionable advice to the teacher on what they should do next (e.g., "Send an encouraging message" or "Celebrate their completion").`
    })

    return { success: true, data: { insight: text } }
  } catch (err: any) {
    console.error('[generateMentorInsight]', err)
    return { success: false, error: err.message || 'Failed to generate mentor insight.' }
  }
}
