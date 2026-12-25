import { useRef } from 'react'
import { newIdempotencyKey } from '@/lib/idempotency'

// Aynı içerik yeniden gönderilirse (kopan bağlantı, çift tıklama) aynı anahtar kullanılır; içerik değişince yenilenir.
// İstek başarılı olunca reset çağrılır: aynı tutarda ikinci işlem ayrı bir istektir.
export function useIdempotencyKey() {
  const last = useRef(null)
  return {
    keyFor: (data) => {
      const content = JSON.stringify(data)
      if (last.current?.content !== content) last.current = { content, key: newIdempotencyKey() }
      return last.current.key
    },
    reset: () => { last.current = null },
  }
}
