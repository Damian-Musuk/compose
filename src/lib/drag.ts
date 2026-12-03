// Drag by a grip, with a mouse or a finger: the item under the pointer shows a teal line on the side the dragged
// item will go (before or after it), and dropping calls back with where it went.
import type { PointerEvent as ReactPointerEvent } from 'react'

type Options<T> = {
  /** The items that can be dropped onto, as a CSS selector. */
  selector: string
  /** 'x': the left half of an item drops before it, the right half after. 'y': the top and bottom halves. */
  axis: 'x' | 'y'
  /** Where a drop on this item, before or after it, would put the dragged one. Null if it can't go there. */
  place: (item: HTMLElement, after: boolean) => T | null
  onDrop: (to: T) => void
}

export function startDrag<T>(event: ReactPointerEvent<HTMLElement>, { selector, axis, place, onDrop }: Options<T>) {
  if (event.button !== 0) return
  event.preventDefault()
  const source = event.currentTarget.closest(selector)
  source?.classList.add('is-dragging')
  document.body.classList.add('is-dragging-item')
  let to: T | null = null
  const clear = () => document.querySelectorAll('.drop-before, .drop-after').forEach((item) => item.classList.remove('drop-before', 'drop-after'))
  const move = (moved: PointerEvent) => {
    clear()
    to = null
    if (moved.clientY < 90) window.scrollBy(0, -14)
    else if (moved.clientY > window.innerHeight - 110) window.scrollBy(0, 14)
    const item = document.elementFromPoint(moved.clientX, moved.clientY)?.closest<HTMLElement>(selector)
    if (!item) return
    const box = item.getBoundingClientRect()
    const after = axis === 'x' ? moved.clientX > box.left + box.width / 2 : moved.clientY > box.top + box.height / 2
    to = place(item, after)
    if (to !== null) item.classList.add(after ? 'drop-after' : 'drop-before')
  }
  const end = (dropped: boolean) => () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', drop)
    window.removeEventListener('pointercancel', cancel)
    clear()
    source?.classList.remove('is-dragging')
    document.body.classList.remove('is-dragging-item')
    if (dropped && to !== null) onDrop(to)
  }
  const drop = end(true)
  const cancel = end(false)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', drop)
  window.addEventListener('pointercancel', cancel)
}
