import { Fragment } from 'react'

/**
 * Keeps each move whole: a line may otherwise break after a hyphen, inside Megaminx's "R--",
 * or at the space inside Square-1's "(3, -2)".
 */
export function ScrambleMoves({ scramble }: { scramble: string }) {
  if (!/[-(]/.test(scramble)) {
    return scramble
  }
  return scramble.split(/\s+(?![^(]*\))/).map((move, index) => (
    <Fragment key={index}>
      {index > 0 ? ' ' : null}
      <span className="scramble-move">{move}</span>
    </Fragment>
  ))
}
