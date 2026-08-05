import { describe, expect, it } from 'vitest'
import { planToScreen, screenToPlan } from '@geometry/transform'

describe('planToScreen / screenToPlan', () => {
  const t = { scale: 0.1, offsetX: 20, offsetY: 30 }

  it('maps plan mm to screen px', () => {
    expect(planToScreen(t, { x: 1000, y: 2000 })).toEqual({ x: 120, y: 230 })
  })

  it('is the inverse of screenToPlan', () => {
    const plan = { x: 1234, y: 5678 }
    const screen = planToScreen(t, plan)
    const roundTripped = screenToPlan(t, screen)
    expect(roundTripped.x).toBeCloseTo(plan.x, 6)
    expect(roundTripped.y).toBeCloseTo(plan.y, 6)
  })
})
