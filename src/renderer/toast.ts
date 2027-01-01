/**
 * Tiny replacement for buefy's programmatic `Toast.open()`.
 */
import { reactive } from 'vue'

export interface ToastMessage {
  id: number
  message: string
  type: string
  duration: number
  position: string
}

const state = reactive<{ messages: ToastMessage[] }>({ messages: [] })
let nextId = 0

export function useToastQueue () {
  return state
}

function open (options: Partial<ToastMessage> & { message: string }): void {
  const toast: ToastMessage = {
    id: nextId++,
    message: options.message,
    type: options.type || 'is-info',
    duration: options.duration === undefined ? 2500 : options.duration,
    position: options.position || 'is-top'
  }

  state.messages.push(toast)

  if (toast.duration > 0) {
    setTimeout(() => dismiss(toast.id), toast.duration)
  }
}

function dismiss (id: number): void {
  const index = state.messages.findIndex(toast => toast.id === id)
  if (index !== -1) { state.messages.splice(index, 1) }
}

export const toast = { open, dismiss }
export default toast
