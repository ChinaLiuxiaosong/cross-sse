/**
 * 微信小程序策略
 *
 * 微信小程序原生没有 EventSource、也没有 fetch。
 * 使用 wx.request 的 enableChunked + onChunkReceived 拿到字节流，
 * 再用 SseParser 还原为消息。
 *
 * 注意：
 *   1. 基础库要求 ≥ 2.20.0（onChunkReceived 在 2.20 才稳定）
 *   2. TextDecoder 要求基础库 ≥ 2.21.0；更低版本需用 options.decoder 传入 polyfill
 *   3. wx.request 的 success 在流结束（服务端关闭）时回调，这里把它视作 onClose
 */
import { SseParser } from './parser'
import type { SseHandle, SseRequestOptions, SseStrategy } from './types'
import { SseError } from './types'

interface WxRequestTask {
  abort(): void
  onChunkReceived(cb: (res: { data: ArrayBuffer }) => void): void
}

interface WxLike {
  request(options: {
    url: string
    method?: string
    header?: Record<string, string>
    data?: string | Record<string, unknown>
    enableChunked: true
    responseType: 'arraybuffer'
    success?: (res: { statusCode: number; header?: Record<string, string> }) => void
    fail?: (err: { errMsg: string }) => void
    complete?: () => void
  }): WxRequestTask
}

function getWx(): WxLike {
  const g = globalThis as unknown as { wx?: WxLike }
  if (!g.wx || typeof g.wx.request !== 'function') {
    throw new SseError('UNSUPPORTED_PLATFORM', '当前环境未检测到 wx.request')
  }
  return g.wx
}

export const weappStrategy: SseStrategy = (options): SseHandle => {
  const wx = getWx()
  let aborted = false
  let closed = false

  const parser = new SseParser(
    (msg) => {
      if (aborted) return
      options.onMessage?.(msg)
    },
    { decoder: options.decoder },
  )

  const headers = {
    Accept: 'text/event-stream',
    ...options.headers,
  }

  const task = wx.request({
    url: options.url,
    method: options.method ?? 'GET',
    header: headers,
    data: options.body,
    enableChunked: true,
    responseType: 'arraybuffer',
    success(res) {
      if (aborted || closed) return
      closed = true
      if (res.statusCode >= 200 && res.statusCode < 300) {
        options.onClose?.()
      } else {
        options.onError?.(
          new SseError('BAD_STATUS', `HTTP ${res.statusCode}`),
        )
      }
    },
    fail(err) {
      if (aborted || closed) return
      closed = true
      options.onError?.(
        new SseError('NETWORK_ERROR', err?.errMsg || '请求失败', err),
      )
    },
  })

  task.onChunkReceived((res) => {
    if (aborted) return
    try {
      parser.feed(new Uint8Array(res.data))
    } catch (err) {
      options.onError?.(
        new SseError('PARSE_ERROR', '字节流解析失败', err),
      )
    }
  })

  return {
    abort() {
      if (aborted) return
      aborted = true
      try {
        task.abort()
      } catch {
        // ignore
      }
      parser.reset()
    },
    get aborted() {
      return aborted
    },
  }
}
