export type TaskType = 'call' | 'focus' | 'operational' | 'quick'
export type EnergyLevel = 'high' | 'medium' | 'low'
export type TaskPriority = 'must' | 'nice'
export type TaskStatus = 'inbox' | 'scheduled' | 'done' | 'carry_over'
export type TimeFeedback = 'less' | 'same' | 'more'

export interface Task {
  id: string
  user_id: string
  title: string
  type: TaskType
  estimated_minutes: number
  energy_level: EnergyLevel
  deadline: string | null
  priority: TaskPriority
  linked_task_ids: string[]
  entities: string[]
  status: TaskStatus
  scheduled_for: string | null
  calendar_event_id: string | null
  actual_minutes: number | null
  time_feedback: TimeFeedback | null
  created_at: string
}

export interface BrainDump {
  id: string
  user_id: string
  raw_text: string
  created_at: string
}

export interface TimeLog {
  id: string
  user_id: string
  task_type: TaskType
  estimated_minutes: number
  actual_minutes: number
  created_at: string
}

export interface CalibrationByType {
  call: number
  focus: number
  operational: number
  quick: number
}
