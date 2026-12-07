import type { useSortable } from '@dnd-kit/sortable'
import type { KeyboardEvent, PointerEvent } from 'react'

type Listeners = ReturnType<typeof useSortable>['listeners']

/**
 * Splits a sortable's listeners: the mouse drags the whole item, the keyboard picks it up from
 * its grip only (so Enter and the arrows keep their meaning on the item itself).
 */
export function dragHandle(listeners: Listeners) {
  const pointer = listeners?.onPointerDown as ((e: PointerEvent) => void) | undefined
  const keyboard = listeners?.onKeyDown as ((e: KeyboardEvent) => void) | undefined
  return { onPointerDown: pointer, onKeyDown: keyboard }
}
