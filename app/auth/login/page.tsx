'use client'
import { signIn } from 'next-auth/react'
import { useState } from 'react'

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false)

  async function handleSignIn() {
    setIsLoading(true)
    await signIn('google', { callbackUrl: '/capture' })
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-bold mb-2">AI Planner</h1>
      <p className="text-gray-500 mb-8 text-center">Скажи — отримай план</p>
      <button
        onClick={handleSignIn}
        disabled={isLoading}
        className="w-full max-w-xs bg-black text-white py-4 px-6 rounded-2xl text-lg font-medium disabled:opacity-60"
      >
        {isLoading ? 'Перенаправляю…' : 'Увійти через Google'}
      </button>
    </main>
  )
}
