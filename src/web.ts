/**
 * 浏览器 / H5 策略
 *
 * 基于 @microsoft/fetch-event-source 实现，相比浏览器原生 EventSource：
 *   - 支持自定义 Header（包括 Authorization）
 *   - 支持 POST/PUT 等方法
 *   - 支持中止
 *   - 页面隐藏时连接保持（移动端 PWA / 后台 tab）
 */
import { fetchEventSource, EventStreamContentType } from '@microsoft/fetch-event-source'
import type { SseHandle, SseRequestOptions, SseStrategy } from './types'
import { SseError } from './types'

class FatalError extends Error {}

export const webStrategy: SseStrategy = (options): SseHandle => {
  const controller = new AbortController()
  let aborted = false

  const bodyString =
    options.body === undefined
      ? undefined
      : typeof options.body === 'string'
        ? options.body
        : JSON.stringify(options.body)

  fetchEventSource(options.url, {
    method: options.method ?? 'GET',
    headers: options.headers,
    body: bodyString,
    signal: controller.signal,
    // 页面隐藏时保持连接
    openWhenHidden: true,
    async onopen(response) {
      if (response.ok && response.headers.get('content-type')?.includes(EventStreamContentType)) {
        return
      }
      if (response.status === 0 || response.status >= 500) {
        throw new SseError('NETWORK_ERROR', `连接失败：${response.status}`)
      }
      if (!response.ok) {
        throw new FatalError(`HTTP ${response.status}`)
      }
      throw new FatalError(`非 SSE 响应：${response.headers.get('content-type') ?? 'unknown'}`)
    },
    onmessage(event) {
      options.onMessage?.({
        event: event.event || 'message',
        data: event.data,
        id: event.id,
        retry: event.retry,
      })
    },
    onclose() {
      // 默认 fetchEventSource 不会自动重连；什么都不做表示流结束
    },
    onerror(error) {
      // 抛 FatalError 后 fetchEventSource 会停止重试
      if (error instanceof FatalError || error instanceof SseError) throw error
      throw new SseError('NETWORK_ERROR', error?.message || '网络错误', error)
    },
  })
    .then(() => {
      if (!aborted) options.onClose?.()
    })
    .catch((err) => {
      if (aborted) return
      if (err instanceof SseError) {
        options.onError?.(err)
      } else if (err instanceof FatalError) {
        options.onError?.(new SseError('BAD_STATUS', err.message, err))
      } else {
        options.onError?.(new SseError('NETWORK_ERROR', err?.message || '未知错误', err))
      }
    })

  return {
    abort() {
      if (aborted) return
      aborted = true
      controller.abort()
    },
    get aborted() {
      return aborted
    },
  }
}
