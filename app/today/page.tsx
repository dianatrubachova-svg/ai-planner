'use client'
import { useRouter } from 'next/navigation'

export default function TodayPage() {
  const router = useRouter()

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <h1 className="text-xl font-bold mb-6">Сьогодні</h1>
      <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-4">
        <p className="text-4xl">📅</p>
        <p className="text-center">Скидай задачі в Capture,<br />відправляй їх на сьогодні з Inbox</p>
        <button
          onClick={() => router.push('/capture')}
          className="mt-4 bg-black text-white py-3 px-6 rounded-2xl text-base font-medium"
        >
          🎙 Додати задачі
        </button>
      </div>
    </main>
  )
}
