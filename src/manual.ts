/**
 * 手动指定策略的入口（用于自定义平台 / Node / 测试）
 *
 *   import { sse, type SseStrategy } from 'cross-sse/manual'
 *   const myStrategy: SseStrategy = (options) => { ... }
 *   const handle = sse(myStrategy, { url, ... })
 */
import type { SseHandle, SseRequestOptions, SseStrategy } from './types'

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

export function sse(
  strategy: SseStrategy,
  options: SseRequestOptions,
): SseHandle {
  return strategy(options)
}
