'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

interface Task { id: string; title: string; type: string; estimated_minutes: number; priority: string; status: string; calendar_event_id: string | null }
interface Assignment { task_id: string; start_time: string; end_time: string }

const TYPE_LABELS: Record<string, string> = { call: '📞', focus: '🎯', operational: '⚙️', quick: '⚡' }
const today = new Date().toISOString().split('T')[0]
const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
}

export default function TodayPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [carryOver, setCarryOver] = useState<Task[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [feedbackFor, setFeedbackFor] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    async function load() {
      await fetch('/api/tasks/carry-over', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: yesterday }) })
      const [todayRes, carryRes, scheduleRes] = await Promise.all([
        fetch(`/api/tasks?status=scheduled&date=${today}`).then(r => r.json()),
        fetch('/api/tasks?status=carry_over').then(r => r.json()),
        fetch('/api/schedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: today }) }).then(r => r.json()),
      ])
      setTasks(todayRes.tasks ?? [])
      setCarryOver(carryRes.tasks ?? [])
      setAssignments(scheduleRes.assignments ?? [])
      setIsLoading(false)
    }
    load()
  }, [])

  async function handleConfirmCalendar(task: Task, assignment: Assignment) {
    await fetch('/api/calendar/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task_id: task.id, title: task.title, start_time: assignment.start_time, end_time: assignment.end_time }) })
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, calendar_event_id: 'confirmed' } : t))
  }

  async function handleDone(taskId: string, feedback: 'less' | 'same' | 'more') {
    await Promise.all([
      fetch(`/api/tasks/${taskId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'done', time_feedback: feedback }) }),
      fetch('/api/calibration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task_id: taskId, feedback }) }),
    ])
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'done' } : t))
    setFeedbackFor(null)
  }

  async function handleCarryReschedule(id: string) {
    await fetch(`/api/tasks/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'scheduled', scheduled_for: today }) })
    const task = carryOver.find(t => t.id === id)
    if (task) { setTasks(prev => [...prev, { ...task, status: 'scheduled' }]); setCarryOver(prev => prev.filter(t => t.id !== id)) }
  }

  async function handleCarryDelete(id: string) {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' })
    setCarryOver(prev => prev.filter(t => t.id !== id))
  }

  if (isLoading) return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Сьогодні</h1>
      </div>
      <div className="flex flex-col items-center justify-center flex-1 gap-3 text-gray-400">
        <span className="w-8 h-8 border-2 border-gray-200 border-t-black rounded-full animate-spin" />
        <p className="text-sm">Будую план дня…</p>
      </div>
    </main>
  )

  const done = tasks.filter(t => t.status === 'done')
  const pending = tasks.filter(t => t.status !== 'done')

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Сьогодні</h1>
        {tasks.length > 0 && (
          <span className="text-gray-400 text-sm">{done.length}/{tasks.length} ✓</span>
        )}
      </div>

      {tasks.length === 0 && carryOver.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-4">
          <p className="text-4xl">📅</p>
          <p className="text-center">Скидай задачі в Capture,<br />відправляй їх на сьогодні з Inbox</p>
          <button onClick={() => router.push('/capture')} className="mt-2 bg-black text-white py-3 px-6 rounded-2xl text-base font-medium">🎙 Додати задачі</button>
        </div>
      )}

      {[...pending, ...done].map(task => {
        const a = assignments.find(x => x.task_id === task.id)
        const isDone = task.status === 'done'
        return (
          <div key={task.id} className={`border rounded-2xl p-4 mb-3 ${isDone ? 'opacity-50 bg-gray-50 border-gray-100' : 'border-gray-100'}`}>
            {a && <div className="text-xs text-gray-400 mb-1 font-medium">{formatTime(a.start_time)} – {formatTime(a.end_time)}</div>}
            <div className="flex items-start gap-3">
              <button
                onClick={() => !isDone && setFeedbackFor(task.id)}
                className={`mt-0.5 w-5 h-5 rounded-full border-2 flex-shrink-0 transition-colors ${isDone ? 'bg-black border-black' : 'border-gray-300'}`}
              />
              <div className="flex-1">
                <p className={`font-medium ${isDone ? 'line-through text-gray-400' : ''}`}>
                  {TYPE_LABELS[task.type]} {task.title}
                </p>
                <p className="text-sm text-gray-400 mt-0.5">{task.estimated_minutes} хв</p>
              </div>
            </div>
            {!isDone && a && !task.calendar_event_id && (
              <button onClick={() => handleConfirmCalendar(task, a)} className="mt-3 w-full border border-gray-200 rounded-xl py-2.5 text-sm text-gray-600">
                📅 Підтвердити в Calendar
              </button>
            )}
            {!isDone && task.calendar_event_id && <p className="mt-2 text-xs text-green-600 text-center">✓ В Calendar</p>}
            {feedbackFor === task.id && (
              <div className="mt-3 border-t border-gray-100 pt-3">
                <p className="text-xs text-gray-400 mb-2">Скільки часу пішло?</p>
                <div className="flex gap-2">
                  {(['less','same','more'] as const).map(f => (
                    <button key={f} onClick={() => handleDone(task.id, f)} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm">
                      {f === 'less' ? '⚡ Менше' : f === 'same' ? '✓ Стільки' : '🐢 Більше'}
                    </button>
                  ))}
                </div>
                <button onClick={() => setFeedbackFor(null)} className="mt-2 text-xs text-gray-400 underline w-full text-center">Пропустити</button>
              </div>
            )}
          </div>
        )
      })}

      {carryOver.length > 0 && (
        <div className="mt-4">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Не зроблено вчора ({carryOver.length})</h2>
          {carryOver.map(task => (
            <div key={task.id} className="border border-amber-100 bg-amber-50 rounded-2xl p-4 mb-3">
              <p className="font-medium text-sm">{task.title}</p>
              <div className="flex gap-2 mt-3">
                <button onClick={() => handleCarryReschedule(task.id)} className="flex-1 bg-black text-white py-2 rounded-xl text-xs font-medium">На сьогодні</button>
                <button onClick={() => handleCarryDelete(task.id)} className="w-9 flex items-center justify-center border border-gray-200 bg-white rounded-xl text-gray-400 text-xs">✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  )
}
