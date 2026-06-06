'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

const TYPE_LABELS: Record<string, string> = {
  call: '📞 дзвінок',
  focus: '🎯 фокус',
  operational: '⚙️ операційне',
  quick: '⚡ швидко',
}

interface Task {
  id: string
  title: string
  type: string
  estimated_minutes: number
  priority: string
  entities: string[]
  status: string
  scheduled_for?: string
}

export default function TodayPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    const all = JSON.parse(localStorage.getItem('inbox') ?? '[]')
    setTasks(all.filter((t: Task) => t.status === 'today' && t.scheduled_for === today))
    setIsLoading(false)
  }, [])

  function handleDone(id: string) {
    const all = JSON.parse(localStorage.getItem('inbox') ?? '[]')
    localStorage.setItem('inbox', JSON.stringify(all.map((t: Task) =>
      t.id === id ? { ...t, status: 'done' } : t
    )))
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  if (isLoading) return <main className="p-6"><p className="text-gray-400">Завантаження…</p></main>

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Сьогодні</h1>
        <span className="text-gray-400 text-sm">{tasks.length} задач</span>
      </div>

      {tasks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-4">
          <p className="text-4xl">📅</p>
          <p className="text-center">Скидай задачі в Capture,<br />відправляй їх на сьогодні з Inbox</p>
          <button onClick={() => router.push('/capture')} className="mt-2 bg-black text-white py-3 px-6 rounded-2xl text-base font-medium">
            🎙 Додати задачі
          </button>
        </div>
      ) : (
        tasks.map(task => (
          <div key={task.id} className="border border-gray-100 rounded-2xl p-4 mb-3">
            <div className="flex items-start gap-3">
              <button
                onClick={() => handleDone(task.id)}
                className="mt-0.5 w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0"
              />
              <div className="flex-1">
                <p className="font-medium">{task.title}</p>
                <div className="flex gap-2 mt-1 text-sm text-gray-400">
                  <span>{TYPE_LABELS[task.type] ?? task.type}</span>
                  <span>·</span>
                  <span>{task.estimated_minutes} хв</span>
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </main>
  )
}
