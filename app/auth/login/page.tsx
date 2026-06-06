'use client'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  async function signInWithGoogle() {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar',
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-bold mb-2">AI Planner</h1>
      <p className="text-gray-500 mb-8 text-center">Скажи — отримай план</p>
      <button
        onClick={signInWithGoogle}
        className="w-full max-w-xs bg-black text-white py-4 px-6 rounded-2xl text-lg font-medium"
      >
        Увійти через Google
      </button>
    </main>
  )
}
