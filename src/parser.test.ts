import { describe, expect, it, vi } from 'vitest'
import { SseParser } from './parser'
import type { SseMessage } from './types'

const enc = new TextEncoder()
const toBytes = (s: string): Uint8Array => enc.encode(s)

function collect(): { messages: SseMessage[]; onMessage: (m: SseMessage) => void } {
  const messages: SseMessage[] = []
  return {
    messages,
    onMessage: (m) => messages.push({ ...m }),
  }
}

describe('SseParser', () => {
  it('解析单条最简消息', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data: hello\n\n'))
    expect(messages).toEqual([
      { event: 'message', data: 'hello', id: '', retry: undefined },
    ])
  })

  it('支持多个 data 行合并为一条消息（以 \\n 连接）', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data: line1\ndata: line2\ndata: line3\n\n'))
    expect(messages).toHaveLength(1)
    expect(messages[0].data).toBe('line1\nline2\nline3')
  })

  it('支持自定义 event / id / retry 字段', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('event: chunk\ndata: x\nid: 42\nretry: 5000\n\n'))
    expect(messages[0]).toEqual({
      event: 'chunk',
      data: 'x',
      id: '42',
      retry: 5000,
    })
  })

  it('忽略注释行', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes(': heartbeat\ndata: real\n\n'))
    expect(messages).toEqual([
      { event: 'message', data: 'real', id: '', retry: undefined },
    ])
  })

  it('兼容 \\r\\n 行尾', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data: a\r\ndata: b\r\n\r\n'))
    expect(messages[0].data).toBe('a\nb')
  })

  it('兼容 \\r 单字符行尾', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data: a\rdata: b\r\r'))
    expect(messages[0].data).toBe('a\nb')
  })

  it('字节流被任意切分时仍能正确解析', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    const full = 'data: hello world\nevent: chunk\n\ndata: second\n\n'
    const bytes = toBytes(full)
    // 每 1 字节喂一次
    for (let i = 0; i < bytes.length; i++) {
      parser.feed(bytes.subarray(i, i + 1))
    }
    expect(messages).toEqual([
      { event: 'chunk', data: 'hello world', id: '', retry: undefined },
      { event: 'message', data: 'second', id: '', retry: undefined },
    ])
  })

  it('字段没有冒号时也能识别（field 视为整行，value 为空）', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data\n\n'))
    // data 字段值为空，按 SSE 规范不触发消息事件
    expect(messages).toHaveLength(0)
  })

  it('": " 形式只跳过一个前导空格', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data:  two-spaces\n\n'))
    // 跳一个空格后还剩一个
    expect(messages[0].data).toBe(' two-spaces')
  })

  it('未完成的最后一行会等待下一次 feed', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data: par'))
    parser.feed(toBytes('tial\n\n'))
    expect(messages[0].data).toBe('partial')
  })

  it('reset 后状态清空', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data: abandoned\n'))
    parser.reset()
    parser.feed(toBytes('data: fresh\n\n'))
    expect(messages).toEqual([
      { event: 'message', data: 'fresh', id: '', retry: undefined },
    ])
  })

  it('retry 非数字时忽略', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    parser.feed(toBytes('data: x\nretry: not-a-number\n\n'))
    expect(messages[0].retry).toBeUndefined()
  })

  it('完全空白事件块不会触发回调', () => {
    const fn = vi.fn()
    const parser = new SseParser(fn)
    parser.feed(toBytes('\n\n\n'))
    expect(fn).not.toHaveBeenCalled()
  })

  it('UTF-8 中文 / emoji 跨 chunk 边界（解码器会缓存）', () => {
    const { messages, onMessage } = collect()
    const parser = new SseParser(onMessage)
    // "你好" UTF-8: e4 bd a0 e5 a5 bd
    const fullLine = 'data: 你好👋\n\n'
    const bytes = toBytes(fullLine)
    // 在 emoji 中间切分（注意：当前实现每行整体 decode，跨 chunk 边界靠 buffer 拼接保证完整）
    const half = Math.floor(bytes.length / 2)
    parser.feed(bytes.subarray(0, half))
    parser.feed(bytes.subarray(half))
    expect(messages[0].data).toBe('你好👋')
  })
})
