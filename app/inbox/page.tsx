'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import TaskCard from '@/components/TaskCard'
import type { Task } from '@/lib/supabase/types'

export default function InboxPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    fetch('/api/tasks?status=inbox')
      .then(r => r.json())
      .then(({ tasks }) => setTasks(tasks ?? []))
      .finally(() => setIsLoading(false))
  }, [])

  async function handleScheduleToday(id: string) {
    const today = new Date().toISOString().split('T')[0]
    await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'scheduled', scheduled_for: today }),
    })
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  async function handleDelete(id: string) {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  if (isLoading) {
    return <main className="p-6"><p className="text-gray-400">Завантаження…</p></main>
  }

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Inbox</h1>
        <span className="text-gray-400 text-sm">{tasks.length} задач</span>
      </div>

      {tasks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <p>Inbox пустий 🎉</p>
          <button
            onClick={() => router.push('/capture')}
            className="mt-4 text-black underline text-sm"
          >
            Додати задачі
          </button>
        </div>
      ) : (
        tasks.map(task => (
          <TaskCard
            key={task.id}
            task={task}
            onScheduleToday={handleScheduleToday}
            onDelete={handleDelete}
          />
        ))
      )}
    </main>
  )
}
