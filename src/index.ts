/**
 * cross-sse 浏览器入口
 *
 * 浏览器 / H5 用户：
 *   import { sse } from 'cross-sse'
 *
 * 微信小程序用户：
 *   import { sse } from 'cross-sse/weapp'
 *
 * 自定义平台（如 Node 或测试）：
 *   import { sse } from 'cross-sse/manual'
 *   const handle = sse(myStrategy, options)
 *
 * 这样按入口拆分有两个好处：
 *   1. 小程序构建不会把 @microsoft/fetch-event-source 带进去（它依赖 browser fetch）
 *   2. 用户在 IDE 里能直接看到「这个入口在哪个平台用」
 */
import { webStrategy } from './web'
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

export { webStrategy } from './web'

/** 浏览器场景下使用：等价于 webStrategy(options) */
export function sse(options: SseRequestOptions): SseHandle {
  return webStrategy(options)
}
