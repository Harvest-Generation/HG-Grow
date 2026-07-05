import { redirect } from 'next/navigation'

export default async function RegisterRedirect({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const params = await searchParams
  const returnTo = params.returnTo as string
  if (returnTo) {
    redirect(`/login?view=signUp&returnTo=${encodeURIComponent(returnTo)}`)
  }
  redirect('/login?view=signUp')
}
