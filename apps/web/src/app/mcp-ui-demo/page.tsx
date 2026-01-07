'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { ChatLayout, Message } from '@/components/ChatLayout'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface UIResource {
  type: 'resource'
  resource: {
    uri: string
    mimeType: string
    text?: string
    blob?: string
  }
}

export default function MCPUIDemo() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [currentUI, setCurrentUI] = useState<UIResource | null>(null)
  const [logs, setLogs] = useState<string[]>([])
  const [rawResponses, setRawResponses] = useState<any[]>([])
  const [showRawData, setShowRawData] = useState(false)

  const addLog = (message: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`])
  }

  // 处理来自 iframe 的消息
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const data = event.data
      if (!data || !data.type) return

      addLog(`收到 UI Action: ${data.type}`)

      if (data.type === 'tool') {
        // 处理工具调用
        const { toolName, params } = data.payload
        addLog(`调用工具: ${toolName}`)

        setIsLoading(true)
        try {
          const response = await fetch('http://localhost:8003/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tool_call: { name: toolName, params },
            }),
          })

          const result = await response.json()
          setRawResponses(prev => [...prev, { source: 'tool_call', data: result }])

          if (result.type === 'ui_resource') {
            setCurrentUI(result.resource)
            addLog(`收到新 UI: ${result.resource.resource.uri}`)
            
            // 添加消息到聊天记录
            const assistantMessage: Message = {
              id: `assistant-${Date.now()}`,
              role: 'assistant',
              content: `📦 工具调用: ${toolName}`,
              timestamp: new Date(),
              uiResource: result.resource,
            }
            setMessages((prev) => [...prev, assistantMessage])
          }
        } catch (error) {
          console.error('Tool call error:', error)
          addLog(`错误: ${error}`)
        } finally {
          setIsLoading(false)
        }
      } else if (data.type === 'notify') {
        // 处理通知
        addLog(`通知: ${data.payload.message}`)
        alert(data.payload.message)
      } else if (data.type === 'prompt') {
        // 处理 prompt
        addLog(`Prompt: ${data.payload.prompt}`)
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [])

  const handleSendMessage = useCallback(async (content: string) => {
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)
    addLog(`发送消息: ${content}`)

    try {
      const response = await fetch('http://localhost:8003/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content }],
        }),
      })

      const result = await response.json()
      setRawResponses(prev => [...prev, { source: 'message', data: result }])
      addLog(`收到响应: ${result.type}`)

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
      }

      if (result.type === 'ui_resource') {
        setCurrentUI(result.resource)
        assistantMessage.content = `📦 工具调用: ${result.tool_name || 'UI'}`
        assistantMessage.uiResource = result.resource
        addLog(`UI 资源: ${result.resource.resource.uri}`)
      } else if (result.type === 'text') {
        assistantMessage.content = result.content
        setCurrentUI(null)
      } else if (result.type === 'error') {
        assistantMessage.content = `❌ 错误: ${result.message}`
      }

      setMessages((prev) => [...prev, assistantMessage])
    } catch (error) {
      console.error('Error:', error)
      addLog(`错误: ${error}`)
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
      {message.uiResource && currentUI && (
        <UIResourceRenderer resource={currentUI} />
      )}
    </div>
  )

  const sidePanel = (
    <div className="p-4">
      <h3 className="font-semibold text-gray-700 mb-3">📋 MCP-UI 日志</h3>
      
      {/* 视图切换 */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={() => setShowRawData(false)}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
            !showRawData
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          日志视图
        </button>
        <button
          onClick={() => setShowRawData(true)}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
            showRawData
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          原始数据 ({rawResponses.length})
        </button>
      </div>
      
      {!showRawData ? (
        <>
          <div className="space-y-1 max-h-[45vh] overflow-y-auto font-mono text-xs">
            {logs.slice(-30).map((log, idx) => (
              <div
                key={idx}
                className="p-2 bg-white rounded border border-gray-200 text-gray-600"
              >
                {log}
              </div>
            ))}
          </div>
          {currentUI && (
            <div className="mt-4">
              <h4 className="font-semibold text-gray-700 mb-2">当前 UI 资源</h4>
              <div className="p-2 bg-green-50 rounded text-xs">
                <div className="text-green-700 font-mono">{currentUI.resource.uri}</div>
                <div className="text-green-600">{currentUI.resource.mimeType}</div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-2 max-h-[55vh] overflow-y-auto">
          {rawResponses.map((resp, idx) => (
            <div
              key={idx}
              className="p-2 bg-gray-900 rounded text-xs font-mono overflow-x-auto"
            >
              <div className="text-yellow-400 mb-1">// {resp.source}</div>
              <pre className="text-green-400 whitespace-pre-wrap break-all">
                {JSON.stringify(resp.data, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <ChatLayout
      title="MCP-UI Demo"
      subtitle="Model Context Protocol UI - Tool 响应中返回交互式 UI"
      color="from-green-500 to-emerald-600"
      messages={messages}
      onSendMessage={handleSendMessage}
      isLoading={isLoading}
      inputPlaceholder="试试：帮我找几家餐厅"
      renderMessage={renderMessage}
      sidePanel={sidePanel}
    />
  )
}

// UI 资源渲染器
function UIResourceRenderer({ resource }: { resource: UIResource }) {
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const content = resource.resource.text || ''
  const mimeType = resource.resource.mimeType

  if (mimeType === 'text/html') {
    return (
      <div className="mcp-ui-container rounded-xl overflow-hidden border border-gray-200 shadow-sm">
        <iframe
          ref={iframeRef}
          srcDoc={content}
          sandbox="allow-scripts allow-forms"
          className="w-full border-0"
          style={{ height: '400px' }}
          title="MCP UI Resource"
        />
      </div>
    )
  }

  if (mimeType === 'text/uri-list') {
    const url = content.trim().split('\n')[0]
    return (
      <div className="mcp-ui-container rounded-xl overflow-hidden border border-gray-200 shadow-sm">
        <iframe
          ref={iframeRef}
          src={url}
          sandbox="allow-scripts allow-same-origin"
          className="w-full border-0"
          style={{ height: '400px' }}
          title="MCP UI Resource"
        />
      </div>
    )
  }

  return (
    <div className="p-4 bg-gray-100 rounded-xl text-gray-500">
      不支持的内容类型: {mimeType}
    </div>
  )
}
