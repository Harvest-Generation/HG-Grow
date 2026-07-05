import { redirect } from 'next/navigation'

export default function RegisterRedirect({ searchParams }: { searchParams: { [key: string]: string | string[] | undefined } }) {
  const returnTo = searchParams.returnTo as string
  if (returnTo) {
    redirect(`/login?view=signUp&returnTo=${encodeURIComponent(returnTo)}`)
  }
  redirect('/login?view=signUp')
}
