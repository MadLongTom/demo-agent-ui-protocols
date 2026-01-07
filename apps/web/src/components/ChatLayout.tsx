'use client'

import { useState, useRef, useEffect, ReactNode } from 'react'
import { Send, Loader2, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  isStreaming?: boolean
  // A2UI 特有：组件数据
  uiComponents?: any[]
  // MCP-UI 特有：UI 资源
  uiResource?: any
  // AG-UI 特有：工具调用
  toolCalls?: Array<{
    id: string
    name: string
    args: any
    result?: any
    status: 'pending' | 'running' | 'completed' | 'error'
  }>
}

interface ChatLayoutProps {
  title: string
  subtitle: string
  color: string
  children?: ReactNode
  messages: Message[]
  onSendMessage: (message: string) => void
  isLoading?: boolean
  inputPlaceholder?: string
  renderMessage?: (message: Message) => ReactNode
  sidePanel?: ReactNode
}

export function ChatLayout({
  title,
  subtitle,
  color,
  messages,
  onSendMessage,
  isLoading = false,
  inputPlaceholder = '输入消息...',
  renderMessage,
  sidePanel,
}: ChatLayoutProps) {
  const [input, setInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (input.trim() && !isLoading) {
      onSendMessage(input.trim())
      setInput('')
    }
  }

  const defaultRenderMessage = (message: Message) => (
    <div className="prose prose-sm max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {message.content}
      </ReactMarkdown>
    </div>
  )

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Header */}
      <header className={`bg-gradient-to-r ${color} text-white shadow-lg flex-shrink-0`}>
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold">{title}</h1>
              <p className="text-sm opacity-90">{subtitle}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
            {messages.length === 0 && (
              <div className="text-center text-gray-500 mt-8">
                <p className="text-lg mb-2">👋 欢迎体验 {title} Demo</p>
                <p className="text-sm">发送消息开始对话</p>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex animate-fade-in ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    message.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white shadow-md'
                  }`}
                >
                  {renderMessage ? renderMessage(message) : defaultRenderMessage(message)}
                  {message.isStreaming && (
                    <span className="typing-cursor ml-1" />
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t bg-white p-4 flex-shrink-0">
            <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
              <div className="flex gap-3">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={inputPlaceholder}
                  disabled={isLoading}
                  className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-gray-100"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Side Panel (optional) */}
        {sidePanel && (
          <div className="w-80 border-l bg-gray-50 overflow-y-auto flex-shrink-0">
            {sidePanel}
          </div>
        )}
      </div>
    </div>
  )
}

// 工具调用组件
export function ToolCallCard({
  toolCall,
}: {
  toolCall: Message['toolCalls'][0]
}) {
  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800',
    running: 'bg-blue-100 text-blue-800',
    completed: 'bg-green-100 text-green-800',
    error: 'bg-red-100 text-red-800',
  }

  return (
    <div className="mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium text-sm text-gray-700">
          🔧 {toolCall.name}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-xs ${
            statusColors[toolCall.status]
          }`}
        >
          {toolCall.status}
        </span>
      </div>
      {toolCall.args && (
        <pre className="text-xs bg-gray-100 p-2 rounded overflow-x-auto">
          {JSON.stringify(toolCall.args, null, 2)}
        </pre>
      )}
      {toolCall.result && (
        <div className="mt-2 text-xs text-gray-600">
          <span className="font-medium">结果：</span>
          <pre className="bg-green-50 p-2 rounded mt-1 overflow-x-auto">
            {typeof toolCall.result === 'string'
              ? toolCall.result
              : JSON.stringify(toolCall.result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}
