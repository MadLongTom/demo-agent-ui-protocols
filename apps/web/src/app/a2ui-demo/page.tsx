'use client'

import { useState, useCallback } from 'react'
import { ChatLayout, Message } from '@/components/ChatLayout'
import { A2UIRenderer, A2UIMessage } from './A2UIRenderer'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function A2UIDemo() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [rawMessages, setRawMessages] = useState<A2UIMessage[]>([])
  const [showRawData, setShowRawData] = useState(false)
  const [currentSurface, setCurrentSurface] = useState<{
    components: any[]
    dataModel: Record<string, any>
  } | null>(null)

  const handleAction = useCallback(async (action: { name: string; context: any }) => {
    setIsLoading(true)

    try {
      const response = await fetch('http://localhost:8002/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [],
          action: action,
        }),
      })

      if (!response.ok) throw new Error('Request failed')

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader')

      const decoder = new TextDecoder()
      let buffer = ''
      const newMessages: A2UIMessage[] = []
      let newComponents: any[] = []
      let newDataModel: Record<string, any> = { ...currentSurface?.dataModel }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const msg: A2UIMessage = JSON.parse(line.slice(6))
              newMessages.push(msg)

              if (msg.surfaceUpdate) {
                newComponents = msg.surfaceUpdate.components
              }
              if (msg.dataModelUpdate) {
                const path = msg.dataModelUpdate.path
                const data: Record<string, any> = {}
                for (const item of msg.dataModelUpdate.contents) {
                  if (item.valueString !== undefined) {
                    data[item.key] = item.valueString
                  } else if (item.valueNumber !== undefined) {
                    data[item.key] = item.valueNumber
                  } else if (item.valueBoolean !== undefined) {
                    data[item.key] = item.valueBoolean
                  }
                }
                // 简单的路径处理
                const pathKey = path.replace(/^\//, '').replace(/\//g, '.')
                newDataModel[pathKey] = data
              }
            } catch (e) {
              console.error('Parse error:', e)
            }
          }
        }
      }

      setRawMessages((prev) => [...prev, ...newMessages])
      if (newComponents.length > 0) {
        setCurrentSurface({ components: newComponents, dataModel: newDataModel })
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setIsLoading(false)
    }
  }, [currentSurface])

  const handleSendMessage = useCallback(async (content: string) => {
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)
    setRawMessages([])
    // 清除当前 UI
    setCurrentSurface(null)

    try {
      const response = await fetch('http://localhost:8002/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content }],
        }),
      })

      if (!response.ok) throw new Error('Request failed')

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader')

      const decoder = new TextDecoder()
      let buffer = ''
      const newMessages: A2UIMessage[] = []
      let newComponents: any[] = []
      let newDataModel: Record<string, any> = {}
      let textContent = ''
      let hasUI = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const msg: A2UIMessage = JSON.parse(line.slice(6))
              newMessages.push(msg)

              if (msg.surfaceUpdate) {
                newComponents = msg.surfaceUpdate.components
                hasUI = true
              }
              if (msg.dataModelUpdate) {
                const path = msg.dataModelUpdate.path
                const data: Record<string, any> = {}
                for (const item of msg.dataModelUpdate.contents) {
                  if (item.valueString !== undefined) {
                    data[item.key] = item.valueString
                  } else if (item.valueNumber !== undefined) {
                    data[item.key] = item.valueNumber
                  } else if (item.valueBoolean !== undefined) {
                    data[item.key] = item.valueBoolean
                  }
                }
                const pathKey = path.replace(/^\//, '').replace(/\//g, '.')
                newDataModel[pathKey] = data
              }
              if (msg.textMessage) {
                textContent += (textContent ? '\n' : '') + msg.textMessage.content
              }
              if (msg.beginRendering) {
                // 收到 beginRendering 时更新 UI
                if (newComponents.length > 0) {
                  setCurrentSurface({ components: newComponents, dataModel: newDataModel })
                }
              }
            } catch (e) {
              console.error('Parse error:', e)
            }
          }
        }
      }

      setRawMessages(newMessages)

      // 添加 assistant 消息
      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: textContent || '',
        timestamp: new Date(),
        uiComponents: hasUI ? newComponents : undefined,
      }
      setMessages((prev) => [...prev, assistantMessage])

      // 只有在有 UI 组件时才更新 surface
      if (hasUI && newComponents.length > 0) {
        setCurrentSurface({ components: newComponents, dataModel: newDataModel })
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
    }
  }, [])

  const renderMessage = (message: Message) => (
    <div>
      {message.content && (
        <div className="prose prose-sm max-w-none mb-3">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {message.content}
          </ReactMarkdown>
        </div>
      )}
      {message.uiComponents && currentSurface && (
        <A2UIRenderer
          components={currentSurface.components}
          dataModel={currentSurface.dataModel}
          onAction={handleAction}
        />
      )}
    </div>
  )

  const sidePanel = (
    <div className="p-4">
      <h3 className="font-semibold text-gray-700 mb-3">📋 A2UI 消息流</h3>
      
      {/* 视图切换 */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={() => setShowRawData(false)}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
            !showRawData
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          摘要视图
        </button>
        <button
          onClick={() => setShowRawData(true)}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
            showRawData
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          原始数据 ({rawMessages.length})
        </button>
      </div>
      
      {!showRawData ? (
        <div className="space-y-2 max-h-[55vh] overflow-y-auto">
          {rawMessages.map((msg, idx) => (
            <div
              key={idx}
              className="p-2 bg-white rounded border border-gray-200 text-xs"
            >
              {msg.surfaceUpdate && (
                <div className="text-blue-600 font-mono">
                  surfaceUpdate ({msg.surfaceUpdate.components.length} components)
                </div>
              )}
              {msg.dataModelUpdate && (
                <div className="text-green-600 font-mono">
                  dataModelUpdate: {msg.dataModelUpdate.path}
                </div>
              )}
              {msg.beginRendering && (
                <div className="text-purple-600 font-mono">
                  beginRendering: {msg.beginRendering.root}
                </div>
              )}
              {msg.textMessage && (
                <div className="text-gray-600 font-mono truncate">
                  textMessage: {msg.textMessage.content.substring(0, 50)}...
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2 max-h-[55vh] overflow-y-auto">
          {rawMessages.map((msg, idx) => (
            <div
              key={idx}
              className="p-2 bg-gray-900 rounded text-xs font-mono overflow-x-auto"
            >
              <pre className="text-green-400 whitespace-pre-wrap break-all">
                {JSON.stringify(msg, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <ChatLayout
      title="A2UI Demo"
      subtitle="Agent-to-User Interface - 声明式 UI 组件规范"
      color="from-blue-500 to-cyan-600"
      messages={messages}
      onSendMessage={handleSendMessage}
      isLoading={isLoading}
      inputPlaceholder="试试：帮我找几家餐厅"
      renderMessage={renderMessage}
      sidePanel={sidePanel}
    />
  )
}
