'use client'
import type { Task } from '@/lib/supabase/types'

const TYPE_LABELS: Record<string, string> = {
  call: '📞 дзвінок',
  focus: '🎯 фокус',
  operational: '⚙️ операційне',
  quick: '⚡ швидко',
}

interface Props {
  task: Task
  onScheduleToday: (id: string) => void
  onDelete: (id: string) => void
}

export default function TaskCard({ task, onScheduleToday, onDelete }: Props) {
  return (
    <div className="border border-gray-100 rounded-2xl p-4 mb-3">
      <p className="font-medium text-base">{task.title}</p>
      <div className="flex flex-wrap gap-2 mt-2 text-sm text-gray-500">
        <span>{TYPE_LABELS[task.type]}</span>
        <span>·</span>
        <span>{task.estimated_minutes} хв</span>
        <span>·</span>
        <span className={task.priority === 'must' ? 'text-red-500 font-medium' : ''}>
          {task.priority}
        </span>
      </div>
      {task.entities.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {task.entities.map(e => (
            <span key={e} className="text-xs bg-gray-100 rounded-full px-2 py-0.5">
              🔗 {e}
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2 mt-4">
        <button
          onClick={() => onScheduleToday(task.id)}
          className="flex-1 bg-black text-white py-2.5 rounded-xl text-sm font-medium"
        >
          На сьогодні
        </button>
        <button
          onClick={() => onDelete(task.id)}
          className="w-10 h-10 flex items-center justify-center border border-gray-200 rounded-xl text-gray-400"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
