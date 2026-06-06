import type { SupabaseClient } from '@supabase/supabase-js'
import type { CalibrationByType } from '@/lib/supabase/types'

export async function getCalibration(
  supabase: SupabaseClient,
  userId: string
): Promise<CalibrationByType> {
  const { data } = await supabase
    .from('time_logs')
    .select('task_type, estimated_minutes, actual_minutes')
    .eq('user_id', userId)

  const defaults: CalibrationByType = { call: 1, focus: 1, operational: 1, quick: 1 }
  if (!data || data.length === 0) return defaults

  const sums: Record<string, { ratio: number; count: number }> = {}
  for (const row of data) {
    if (!row.estimated_minutes || row.estimated_minutes <= 0) continue
    if (!sums[row.task_type]) sums[row.task_type] = { ratio: 0, count: 0 }
    sums[row.task_type].ratio += row.actual_minutes / row.estimated_minutes
    sums[row.task_type].count += 1
  }

  return {
    call: sums.call ? sums.call.ratio / sums.call.count : 1,
    focus: sums.focus ? sums.focus.ratio / sums.focus.count : 1,
    operational: sums.operational ? sums.operational.ratio / sums.operational.count : 1,
    quick: sums.quick ? sums.quick.ratio / sums.quick.count : 1,
  }
}

export function getGoogleAccessToken(session: { provider_token?: string | null } | null): string | null {
  return session?.provider_token ?? null
}
