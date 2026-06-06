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
  energy_level: string
  priority: string
  entities: string[]
  status: string
  created_at: string
}

export default function InboxPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('inbox') ?? '[]')
    setTasks(stored.filter((t: Task) => t.status === 'inbox'))
    setIsLoading(false)
  }, [])

  function handleScheduleToday(id: string) {
    const all = JSON.parse(localStorage.getItem('inbox') ?? '[]')
    const updated = all.map((t: Task) =>
      t.id === id ? { ...t, status: 'today', scheduled_for: new Date().toISOString().split('T')[0] } : t
    )
    localStorage.setItem('inbox', JSON.stringify(updated))
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  function handleDelete(id: string) {
    const all = JSON.parse(localStorage.getItem('inbox') ?? '[]')
    localStorage.setItem('inbox', JSON.stringify(all.filter((t: Task) => t.id !== id)))
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  if (isLoading) return <main className="p-6"><p className="text-gray-400">Завантаження…</p></main>

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Inbox</h1>
        <span className="text-gray-400 text-sm">{tasks.length} задач</span>
      </div>

      {tasks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <p>Inbox пустий 🎉</p>
          <button onClick={() => router.push('/capture')} className="mt-4 text-black underline text-sm">
            Додати задачі
          </button>
        </div>
      ) : (
        tasks.map(task => (
          <div key={task.id} className="border border-gray-100 rounded-2xl p-4 mb-3">
            <p className="font-medium text-base">{task.title}</p>
            <div className="flex flex-wrap gap-2 mt-2 text-sm text-gray-500">
              <span>{TYPE_LABELS[task.type] ?? task.type}</span>
              <span>·</span>
              <span>{task.estimated_minutes} хв</span>
              <span>·</span>
              <span className={task.priority === 'must' ? 'text-red-500 font-medium' : ''}>{task.priority}</span>
            </div>
            {task.entities.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {task.entities.map(e => (
                  <span key={e} className="text-xs bg-gray-100 rounded-full px-2 py-0.5">🔗 {e}</span>
                ))}
              </div>
            )}
            <div className="flex gap-2 mt-4">
              <button onClick={() => handleScheduleToday(task.id)} className="flex-1 bg-black text-white py-2.5 rounded-xl text-sm font-medium">
                На сьогодні
              </button>
              <button onClick={() => handleDelete(task.id)} className="w-10 h-10 flex items-center justify-center border border-gray-200 rounded-xl text-gray-400">
                ✕
              </button>
            </div>
          </div>
        ))
      )}
    </main>
  )
}
