'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import VoiceRecorder from '@/components/VoiceRecorder'
import type { ParsedTask } from '@/lib/claude/parse-tasks'

export default function CapturePage() {
  const [text, setText] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  function handleTranscript(transcript: string) {
    setText(prev => prev ? `${prev} ${transcript}` : transcript)
  }

  async function handleSubmit() {
    if (!text.trim() || isLoading) return
    setIsLoading(true)
    try {
      const parseRes = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      const { tasks, error } = await parseRes.json()
      if (error) throw new Error(error)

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
            deadline: task.deadline,
            entities: task.entities ?? [],
            linked_task_ids: [],
          }),
        })
      ))
      router.push('/inbox')
    } catch (err) {
      console.error(err)
      alert('Помилка. Спробуй ще раз.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="flex flex-col min-h-screen p-6 pb-24">
      <h1 className="text-xl font-bold mb-1">Що у тебе в голові?</h1>
      <p className="text-gray-400 text-sm mb-6">Напиши або надиктуй — решту зробить AI</p>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Написати Анні, доробити презу, забукати зал…"
        className="flex-1 w-full border border-gray-200 rounded-2xl p-4 text-base resize-none focus:outline-none focus:ring-2 focus:ring-black min-h-[180px]"
      />
      <div className="mt-6 flex flex-col gap-3">
        <VoiceRecorder onTranscript={handleTranscript} />
        <button
          onClick={handleSubmit}
          disabled={!text.trim() || isLoading}
          className="w-full bg-black text-white py-4 rounded-2xl text-lg font-medium disabled:opacity-40"
        >
          {isLoading ? 'Розбираю…' : '→ Розпланувати'}
        </button>
      </div>
    </main>
  )
}
