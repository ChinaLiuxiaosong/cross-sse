/**
 * cross-sse 微信小程序入口
 *
 * 不导入 @microsoft/fetch-event-source，避免小程序构建报错。
 *
 *   import { sse } from 'cross-sse/weapp'
 *   const handle = sse({ url, ... })
 */
import { weappStrategy } from './weapp'
import type { SseHandle, SseRequestOptions } from './types'

export { SseError } from './types'
export type {
  SseHandle,
  SseMessage,
  SseRequestOptions,
  SseErrorCode,
  SseStrategy,
} from './types'

export { SseParser } from './parser'
export type { SseParserOptions } from './parser'

export { weappStrategy } from './weapp'

export function sse(options: SseRequestOptions): SseHandle {
  return weappStrategy(options)
}
