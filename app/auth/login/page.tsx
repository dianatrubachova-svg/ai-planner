'use client'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

function LoginForm() {
  const [isLoading, setIsLoading] = useState(false)
  const searchParams = useSearchParams()
  const hasError = searchParams.get('error') === 'auth_failed'

  async function signInWithGoogle() {
    setIsLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar',
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) {
      setIsLoading(false)
    }
  }

  return (
    <>
      {hasError && (
        <p className="text-red-500 text-sm mb-4">Помилка входу. Спробуй ще раз.</p>
      )}
      <button
        onClick={signInWithGoogle}
        disabled={isLoading}
        className="w-full max-w-xs bg-black text-white py-4 px-6 rounded-2xl text-lg font-medium disabled:opacity-60"
      >
        {isLoading ? 'Перенаправляю…' : 'Увійти через Google'}
      </button>
    </>
  )
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-bold mb-2">AI Planner</h1>
      <p className="text-gray-500 mb-8 text-center">Скажи — отримай план</p>
      <Suspense fallback={
        <button
          disabled
          className="w-full max-w-xs bg-black text-white py-4 px-6 rounded-2xl text-lg font-medium disabled:opacity-60"
        >
          Увійти через Google
        </button>
      }>
        <LoginForm />
      </Suspense>
    </main>
  )
}
