'use client'

import { useState, useCallback, useRef } from 'react'
import { ChatLayout, Message, ToolCallCard } from '@/components/ChatLayout'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// AG-UI 事件类型
enum EventType {
  RUN_STARTED = 'RUN_STARTED',
  RUN_FINISHED = 'RUN_FINISHED',
  RUN_ERROR = 'RUN_ERROR',
  TEXT_MESSAGE_START = 'TEXT_MESSAGE_START',
  TEXT_MESSAGE_CONTENT = 'TEXT_MESSAGE_CONTENT',
  TEXT_MESSAGE_END = 'TEXT_MESSAGE_END',
  TOOL_CALL_START = 'TOOL_CALL_START',
  TOOL_CALL_ARGS = 'TOOL_CALL_ARGS',
  TOOL_CALL_END = 'TOOL_CALL_END',
  TOOL_CALL_RESULT = 'TOOL_CALL_RESULT',
  STEP_STARTED = 'STEP_STARTED',
  STEP_FINISHED = 'STEP_FINISHED',
}

interface AGUIEvent {
  type: EventType
  timestamp?: number
  messageId?: string
  role?: string
  delta?: string
  toolCallId?: string
  toolCallName?: string
  result?: string
  runId?: string
  threadId?: string
  message?: string
  stepName?: string
}

// 聚合后的事件显示项
interface AggregatedEvent {
  type: string
  count: number
  lastDelta?: string
  toolCallName?: string
  stepName?: string
  totalChars?: number
}

export default function AGUIDemo() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [aggregatedEvents, setAggregatedEvents] = useState<AggregatedEvent[]>([])
  const [currentStep, setCurrentStep] = useState<string | null>(null)
  const [rawEvents, setRawEvents] = useState<AGUIEvent[]>([])
  const [showRawData, setShowRawData] = useState(false)
  const threadIdRef = useRef<string | null>(null)

  const handleSendMessage = useCallback(async (content: string) => {
    // 添加用户消息
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)
    setAggregatedEvents([])
    setRawEvents([])

    // 准备 assistant 消息占位
    const assistantMessageId = `assistant-${Date.now()}`
    let currentAssistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
      toolCalls: [],
    }

    // 消息 ID 映射
    const toolCallMap = new Map<string, number>()
    
    // 聚合事件追踪
    let lastEventType: string | null = null
    let currentAggregated: AggregatedEvent[] = []
    let totalContentChars = 0

    try {
      const response = await fetch('http://localhost:8001/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          thread_id: threadIdRef.current,
          messages: [{ role: 'user', content }],
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader')

      const decoder = new TextDecoder()
      let buffer = ''
      let hasAddedAssistantMessage = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const event: AGUIEvent = JSON.parse(line.slice(6))
              
              // 保存原始事件
              setRawEvents(prev => [...prev, event])
              
              // 聚合事件逻辑
              if (event.type === lastEventType && event.type === EventType.TEXT_MESSAGE_CONTENT) {
                // 同类型事件累加
                const lastIdx = currentAggregated.length - 1
                if (lastIdx >= 0) {
                  currentAggregated[lastIdx] = {
                    ...currentAggregated[lastIdx],
                    count: currentAggregated[lastIdx].count + 1,
                    totalChars: (currentAggregated[lastIdx].totalChars || 0) + (event.delta?.length || 0),
                    lastDelta: event.delta,
                  }
                }
              } else if (event.type === lastEventType && event.type === EventType.TOOL_CALL_ARGS) {
                // 工具参数累加
                const lastIdx = currentAggregated.length - 1
                if (lastIdx >= 0) {
                  currentAggregated[lastIdx] = {
                    ...currentAggregated[lastIdx],
                    count: currentAggregated[lastIdx].count + 1,
                    totalChars: (currentAggregated[lastIdx].totalChars || 0) + (event.delta?.length || 0),
                  }
                }
              } else {
                // 新事件类型
                currentAggregated.push({
                  type: event.type,
                  count: 1,
                  lastDelta: event.delta,
                  toolCallName: event.toolCallName,
                  stepName: event.stepName,
                  totalChars: event.delta?.length || 0,
                })
              }
              lastEventType = event.type
              setAggregatedEvents([...currentAggregated])

              switch (event.type) {
                case EventType.RUN_STARTED:
                  threadIdRef.current = event.threadId || null
                  break

                case EventType.TEXT_MESSAGE_START:
                  if (event.messageId) {
                    if (!hasAddedAssistantMessage) {
                      setMessages((prev) => [...prev, currentAssistantMessage])
                      hasAddedAssistantMessage = true
                    }
                  }
                  break

                case EventType.TEXT_MESSAGE_CONTENT:
                  if (event.delta) {
                    totalContentChars += event.delta.length
                    currentAssistantMessage = {
                      ...currentAssistantMessage,
                      content: currentAssistantMessage.content + event.delta,
                    }
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === currentAssistantMessage.id ? currentAssistantMessage : m
                      )
                    )
                  }
                  break

                case EventType.TEXT_MESSAGE_END:
                  currentAssistantMessage = {
                    ...currentAssistantMessage,
                    isStreaming: false,
                  }
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === currentAssistantMessage.id ? currentAssistantMessage : m
                    )
                  )
                  break

                case EventType.TOOL_CALL_START:
                  if (event.toolCallId && event.toolCallName) {
                    const toolCall = {
                      id: event.toolCallId,
                      name: event.toolCallName,
                      args: {},
                      status: 'running' as const,
                    }
                    currentAssistantMessage = {
                      ...currentAssistantMessage,
                      toolCalls: [...(currentAssistantMessage.toolCalls || []), toolCall],
                    }
                    toolCallMap.set(event.toolCallId, (currentAssistantMessage.toolCalls?.length || 1) - 1)
                    
                    if (!hasAddedAssistantMessage) {
                      setMessages((prev) => [...prev, currentAssistantMessage])
                      hasAddedAssistantMessage = true
                    } else {
                      setMessages((prev) =>
                        prev.map((m) =>
                          m.id === currentAssistantMessage.id ? currentAssistantMessage : m
                        )
                      )
                    }
                  }
                  break

                case EventType.TOOL_CALL_ARGS:
                  // 参数流式更新（可选展示）
                  break

                case EventType.TOOL_CALL_END:
                  if (event.toolCallId) {
                    const idx = toolCallMap.get(event.toolCallId)
                    if (idx !== undefined && currentAssistantMessage.toolCalls) {
                      const updatedToolCalls = [...currentAssistantMessage.toolCalls]
                      updatedToolCalls[idx] = {
                        ...updatedToolCalls[idx],
                        status: 'pending',
                      }
                      currentAssistantMessage = {
                        ...currentAssistantMessage,
                        toolCalls: updatedToolCalls,
                      }
                      setMessages((prev) =>
                        prev.map((m) =>
                          m.id === currentAssistantMessage.id ? currentAssistantMessage : m
                        )
                      )
                    }
                  }
                  break

                case EventType.TOOL_CALL_RESULT:
                  if (event.toolCallId && event.result) {
                    const idx = toolCallMap.get(event.toolCallId)
                    if (idx !== undefined && currentAssistantMessage.toolCalls) {
                      const updatedToolCalls = [...currentAssistantMessage.toolCalls]
                      let parsedResult
                      try {
                        parsedResult = JSON.parse(event.result)
                      } catch {
                        parsedResult = event.result
                      }
                      updatedToolCalls[idx] = {
                        ...updatedToolCalls[idx],
                        result: parsedResult,
                        status: 'completed',
                      }
                      currentAssistantMessage = {
                        ...currentAssistantMessage,
                        toolCalls: updatedToolCalls,
                      }
                      setMessages((prev) =>
                        prev.map((m) =>
                          m.id === currentAssistantMessage.id ? currentAssistantMessage : m
                        )
                      )
                    }
                  }
                  break

                case EventType.STEP_STARTED:
                  setCurrentStep(event.stepName || null)
                  break

                case EventType.STEP_FINISHED:
                  setCurrentStep(null)
                  break

                case EventType.RUN_ERROR:
                  console.error('Run error:', event.message)
                  break
              }
            } catch (e) {
              console.error('Parse error:', e)
            }
          }
        }
      }
    } catch (error) {
      console.error('Error:', error)
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: `❌ 发生错误: ${error instanceof Error ? error.message : '未知错误'}`,
          timestamp: new Date(),
        },
      ])
    } finally {
      setIsLoading(false)
      setCurrentStep(null)
    }
  }, [])

  const renderMessage = (message: Message) => (
    <div>
      {message.content && (
        <div className="prose prose-sm max-w-none">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {message.content}
          </ReactMarkdown>
          {message.isStreaming && (
            <span className="inline-block w-2 h-4 bg-purple-500 animate-pulse ml-1" />
          )}
        </div>
      )}
      {message.toolCalls?.map((tc) => (
        <ToolCallCard key={tc.id} toolCall={tc} />
      ))}
    </div>
  )

  const sidePanel = (
    <div className="p-4">
      <h3 className="font-semibold text-gray-700 mb-3">📡 AG-UI 事件流</h3>
      {currentStep && (
        <div className="mb-3 p-2 bg-blue-50 rounded-lg text-sm text-blue-700">
          ⏳ {currentStep}
        </div>
      )}
      
      {/* 视图切换 */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={() => setShowRawData(false)}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
            !showRawData
              ? 'bg-purple-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          聚合视图
        </button>
        <button
          onClick={() => setShowRawData(true)}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
            showRawData
              ? 'bg-purple-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          原始数据 ({rawEvents.length})
        </button>
      </div>
      
      {!showRawData ? (
        <div className="space-y-2 max-h-[55vh] overflow-y-auto">
          {aggregatedEvents.map((event, idx) => (
            <div
              key={idx}
              className="p-2 bg-white rounded border border-gray-200 text-xs"
            >
              <div className="flex justify-between items-center">
                <span className="font-mono text-purple-600">{event.type}</span>
                {event.count > 1 && (
                  <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full text-xs">
                    ×{event.count}
                  </span>
                )}
              </div>
              {event.totalChars !== undefined && event.totalChars > 0 && (
                <div className="text-gray-500 mt-1">
                  {event.type.includes('CONTENT') ? '📝' : '📦'} {event.totalChars} chars
                </div>
              )}
              {event.toolCallName && (
                <div className="text-gray-600 mt-1">🔧 {event.toolCallName}</div>
              )}
              {event.stepName && (
                <div className="text-gray-600 mt-1">📍 {event.stepName}</div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2 max-h-[55vh] overflow-y-auto">
          {rawEvents.slice(-50).map((event, idx) => (
            <div
              key={idx}
              className="p-2 bg-gray-900 rounded text-xs font-mono overflow-x-auto"
            >
              <pre className="text-green-400 whitespace-pre-wrap break-all">
                {JSON.stringify(event, null, 2)}
              </pre>
            </div>
          ))}
          {rawEvents.length > 50 && (
            <div className="text-center text-gray-500 text-xs py-2">
              显示最近 50 条（共 {rawEvents.length} 条）
            </div>
          )}
        </div>
      )}
    </div>
  )

  return (
    <ChatLayout
      title="AG-UI Demo"
      subtitle="Agent-User Interaction Protocol - 事件驱动的双向通信"
      color="from-purple-500 to-indigo-600"
      messages={messages}
      onSendMessage={handleSendMessage}
      isLoading={isLoading}
      inputPlaceholder="试试：帮我找几家北京的中餐厅"
      renderMessage={renderMessage}
      sidePanel={sidePanel}
    />
  )
}
