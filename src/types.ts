/**
 * 类型定义
 */

/** 单条 SSE 消息（按规范字段） */
export interface SseMessage {
  /** event 字段，默认 "message" */
  event: string
  /** data 字段，多行 data: 会用 \n 连接 */
  data: string
  /** 服务端下发的事件 id */
  id: string
  /** 服务端建议的重连间隔（毫秒），undefined 表示未指定 */
  retry: number | undefined
}

/** 错误码 */
export type SseErrorCode =
  /** 网络错误（连不上、断网） */
  | 'NETWORK_ERROR'
  /** HTTP 状态码非 2xx */
  | 'BAD_STATUS'
  /** Content-Type 不是 text/event-stream */
  | 'BAD_CONTENT_TYPE'
  /** 用户主动 abort */
  | 'ABORTED'
  /** 字节流解析失败 */
  | 'PARSE_ERROR'
  /** 平台不支持（既不是浏览器也不是已知小程序） */
  | 'UNSUPPORTED_PLATFORM'

/** 标准化错误 */
export class SseError extends Error {
  constructor(
    public readonly code: SseErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message)
    this.name = 'SseError'
  }
}

/** 调用方传入的选项 */
export interface SseRequestOptions {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  headers?: Record<string, string>
  /** POST/PUT 的请求体；建议传字符串或可被 JSON.stringify 的对象 */
  body?: string | Record<string, unknown>
  /** 收到每条消息（一条 = 一个空行结束的 event 块） */
  onMessage?: (msg: SseMessage) => void
  /** 流正常结束 */
  onClose?: () => void
  /** 出错；只要触发就视为终态 */
  onError?: (err: SseError) => void
  /**
   * 自动重连配置；默认 false。
   * 注意：HTTP 状态非 2xx 视为业务错误，不会触发重连。
   */
  autoReconnect?: boolean | {
    /** 初始延迟，毫秒，默认 1000 */
    initialDelayMs?: number
    /** 最大延迟，毫秒，默认 30000 */
    maxDelayMs?: number
    /** 最大重连次数，默认 5；超过后 onError(NETWORK_ERROR) */
    maxRetries?: number
  }
  /**
   * 自定义文本解码器（用于把 byte 转字符串）。
   * 默认用全局 TextDecoder；微信小程序基础库 < 2.21 时需要传入 polyfill。
   */
  decoder?: { decode(input?: Uint8Array): string }
}

/** sse() 调用返回的句柄 */
export interface SseHandle {
  /** 中止当前连接（不会触发 onError） */
  abort(): void
  /** 当前是否已 abort */
  readonly aborted: boolean
}

/**
 * 平台策略接口
 *
 * 不同平台（浏览器 / 微信小程序 / ...）只需实现这一个函数即可接入。
 */
export type SseStrategy = (options: SseRequestOptions) => SseHandle
