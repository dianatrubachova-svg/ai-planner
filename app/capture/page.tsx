'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import VoiceRecorder from '@/components/VoiceRecorder'
import type { ParsedTask } from '@/lib/claude/parse-tasks'

export default function CapturePage() {
  const [text, setText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  function handleTranscript(transcript: string) {
    setText(prev => prev ? `${prev} ${transcript}` : transcript)
    setError('')
  }

  async function handleSubmit() {
    if (!text.trim() || isLoading) return
    setIsLoading(true)
    setError('')
    try {
      const parseRes = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      const { tasks, error } = await parseRes.json()
      if (error) throw new Error(error)
      if (!tasks?.length) {
        setError('AI не знайшов задач. Спробуй написати детальніше.')
        return
      }

      await Promise.all((tasks as ParsedTask[]).map((task) =>
        fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: task.title,
            type: task.type,
            estimated_minutes: task.estimated_minutes,
            energy_level: task.energy_level,
            priority: task.priority,
            deadline: task.deadline ?? null,
            entities: task.entities ?? [],
            linked_task_ids: [],
          }),
        })
      ))
      router.push('/inbox')
    } catch {
      setError('Щось пішло не так. Перевір з\'єднання і спробуй ще.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="flex flex-col min-h-screen p-6 pb-28">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">Що у тебе в голові?</h1>
        <p className="text-gray-400 text-sm">Напиши або надиктуй — AI розбере на задачі</p>
      </div>

      <textarea
        value={text}
        onChange={e => { setText(e.target.value); setError('') }}
        placeholder="Написати Анні про презу, забукати зал до п'ятниці, дзвінок з клієнтом о 15:00, доробити слайди…"
        className="flex-1 w-full border border-gray-200 rounded-2xl p-4 text-base resize-none focus:outline-none focus:ring-2 focus:ring-black min-h-[200px] placeholder:text-gray-300"
      />

      {error && (
        <p className="mt-3 text-sm text-red-500 text-center">{error}</p>
      )}

      <div className="mt-4 flex flex-col gap-3">
        <VoiceRecorder onTranscript={handleTranscript} />
        <button
          onClick={handleSubmit}
          disabled={!text.trim() || isLoading}
          className="w-full bg-black text-white py-4 rounded-2xl text-base font-semibold disabled:opacity-30 transition-opacity"
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Розбираю…
            </span>
          ) : '→ Розпланувати'}
        </button>
      </div>
    </main>
  )
}
