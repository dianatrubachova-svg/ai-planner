'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

const TYPE_LABELS: Record<string, string> = {
  call: '📞 дзвінок', focus: '🎯 фокус', operational: '⚙️ операційне', quick: '⚡ швидко',
}

interface Task { id: string; title: string; type: string; estimated_minutes: number; priority: string; entities: string[] }

export default function InboxPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    fetch('/api/tasks?status=inbox').then(r => r.json()).then(({ tasks }) => setTasks(tasks ?? [])).finally(() => setIsLoading(false))
  }, [])

  async function handleScheduleToday(id: string) {
    const today = new Date().toISOString().split('T')[0]
    await fetch(`/api/tasks/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'scheduled', scheduled_for: today }) })
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  async function handleDelete(id: string) {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  if (isLoading) return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Inbox</h1>
      </div>
      {[1,2,3].map(i => (
        <div key={i} className="border border-gray-100 rounded-2xl p-4 mb-3 animate-pulse">
          <div className="h-4 bg-gray-100 rounded w-3/4 mb-3" />
          <div className="h-3 bg-gray-100 rounded w-1/2" />
        </div>
      ))}
    </main>
  )

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Inbox</h1>
        {tasks.length > 0 && <span className="text-gray-400 text-sm">{tasks.length} задач</span>}
      </div>
      {tasks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-3">
          <p className="text-4xl">✨</p>
          <p className="font-medium text-gray-600">Inbox пустий</p>
          <p className="text-sm text-center">Надиктуй або напиши свої задачі<br />і AI розбере їх для тебе</p>
          <button
            onClick={() => router.push('/capture')}
            className="mt-2 bg-black text-white py-3 px-6 rounded-2xl text-sm font-medium"
          >
            🎙 Додати задачі
          </button>
        </div>
      ) : tasks.map(task => (
        <div key={task.id} className="border border-gray-100 rounded-2xl p-4 mb-3">
          <p className="font-medium text-base leading-snug">{task.title}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-gray-400">
            <span className="bg-gray-100 rounded-lg px-2 py-0.5 text-xs">{TYPE_LABELS[task.type] ?? task.type}</span>
            <span>{task.estimated_minutes} хв</span>
            {task.priority === 'must' && (
              <span className="text-red-500 font-medium text-xs">● must</span>
            )}
          </div>
          {task.entities?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {task.entities.map(e => (
                <span key={e} className="text-xs bg-blue-50 text-blue-600 rounded-full px-2 py-0.5">🔗 {e}</span>
              ))}
            </div>
          )}
          <div className="flex gap-2 mt-4">
            <button
              onClick={() => handleScheduleToday(task.id)}
              className="flex-1 bg-black text-white py-2.5 rounded-xl text-sm font-semibold"
            >
              На сьогодні
            </button>
            <button
              onClick={() => handleDelete(task.id)}
              className="w-10 h-10 flex items-center justify-center border border-gray-200 rounded-xl text-gray-400 hover:border-red-200 hover:text-red-400 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      ))}
    </main>
  )
}
