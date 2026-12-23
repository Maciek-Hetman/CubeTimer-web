import type { HTMLAttributes, ReactNode } from 'react'

export function Panel({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) {
  return (
    <div className={['panel', className].filter(Boolean).join(' ')} {...props}>
      {children}
    </div>
  )
}
