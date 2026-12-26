// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ScrambleMoves } from './ScrambleMoves'

function moves(scramble: string) {
  const { container } = render(<ScrambleMoves scramble={scramble} />)
  expect(container.textContent).toBe(scramble)
  return Array.from(container.querySelectorAll('.scramble-move'), (move) => move.textContent)
}

describe('ScrambleMoves', () => {
  it('keeps Square-1 turns whole', () => {
    expect(moves('(0, -1) / (4, 2) / (6, 0)')).toEqual(['(0, -1)', '/', '(4, 2)', '/', '(6, 0)'])
  })

  it('keeps Megaminx moves whole', () => {
    expect(moves("R-- D++ U'")).toEqual(['R--', 'D++', "U'"])
  })

  it('leaves other scrambles as plain text', () => {
    expect(moves("R U' F2")).toEqual([])
  })
})
