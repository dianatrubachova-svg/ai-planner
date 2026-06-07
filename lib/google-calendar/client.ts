import { sql } from '@/lib/db/client'
import type { CalibrationByType } from '@/lib/supabase/types'

export async function getCalibration(userId: string): Promise<CalibrationByType> {
  const defaults: CalibrationByType = { call: 1, focus: 1, operational: 1, quick: 1 }
  try {
    const { rows } = await sql`
      SELECT task_type, estimated_minutes, actual_minutes
      FROM time_logs WHERE user_id = ${userId}
    `
    if (!rows.length) return defaults

    const sums: Record<string, { ratio: number; count: number }> = {}
    for (const row of rows) {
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
  } catch {
    return defaults
  }
}

export function getGoogleAccessToken(accessToken: string | undefined): string | null {
  return accessToken ?? null
}
