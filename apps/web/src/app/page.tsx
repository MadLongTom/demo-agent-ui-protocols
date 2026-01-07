import Link from 'next/link'

export default function Home() {
  const demos = [
    {
      id: 'ag-ui',
      title: 'AG-UI',
      subtitle: 'Agent-User Interaction Protocol',
      description: '开放的事件驱动协议，标准化 AI Agent 与前端应用的双向连接，支持流式聊天、工具调用、状态同步',
      color: 'from-purple-500 to-indigo-600',
      features: ['SSE 事件流', '工具调用生命周期', '状态同步', 'Human-in-the-loop'],
      href: '/ag-ui-demo',
    },
    {
      id: 'a2ui',
      title: 'A2UI',
      subtitle: 'Agent-to-User Interface',
      description: 'LLM 友好的声明式 UI 规范，使用邻接表模型（扁平组件列表 + ID 引用），支持数据绑定和渐进式渲染',
      color: 'from-blue-500 to-cyan-600',
      features: ['邻接表模型', '数据绑定', 'JSONL 流', '渐进式渲染'],
      href: '/a2ui-demo',
    },
    {
      id: 'mcp-ui',
      title: 'MCP-UI',
      subtitle: 'Model Context Protocol UI',
      description: 'MCP 协议的 UI 扩展，Tool 响应返回 UIResource，支持 HTML/URL/RemoteDOM 三种渲染方式',
      color: 'from-green-500 to-emerald-600',
      features: ['UIResource', 'iframe 沙箱', 'UI Actions', 'postMessage'],
      href: '/mcp-ui-demo',
    },
  ]

  return (
    <main className="min-h-screen py-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            🤖 Agent-UI Protocols Demo
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            探索三种智能体与前端交互的标准协议，了解它们的设计理念和适用场景
          </p>
        </div>

        {/* Protocol Comparison */}
        <div className="mb-16">
          <h2 className="text-2xl font-semibold text-gray-800 mb-6 text-center">
            协议定位对比
          </h2>
          <div className="bg-white rounded-xl shadow-lg p-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-3 px-4 text-left">维度</th>
                  <th className="py-3 px-4 text-left text-purple-600">AG-UI</th>
                  <th className="py-3 px-4 text-left text-blue-600">A2UI</th>
                  <th className="py-3 px-4 text-left text-green-600">MCP-UI</th>
                </tr>
              </thead>
              <tbody className="text-gray-600">
                <tr className="border-b">
                  <td className="py-3 px-4 font-medium">定位</td>
                  <td className="py-3 px-4">Agent↔前端 交互协议</td>
                  <td className="py-3 px-4">Agent→前端 UI规范</td>
                  <td className="py-3 px-4">MCP Tool UI 扩展</td>
                </tr>
                <tr className="border-b">
                  <td className="py-3 px-4 font-medium">数据格式</td>
                  <td className="py-3 px-4">SSE 事件流 (~16种事件)</td>
                  <td className="py-3 px-4">JSONL 消息 (4种类型)</td>
                  <td className="py-3 px-4">UIResource (3种mimeType)</td>
                </tr>
                <tr className="border-b">
                  <td className="py-3 px-4 font-medium">渲染方式</td>
                  <td className="py-3 px-4">前端自行实现</td>
                  <td className="py-3 px-4">客户端组件映射</td>
                  <td className="py-3 px-4">iframe / RemoteDOM</td>
                </tr>
                <tr className="border-b">
                  <td className="py-3 px-4 font-medium">UI 控制</td>
                  <td className="py-3 px-4">前端完全控制</td>
                  <td className="py-3 px-4">Agent 生成 + 客户端渲染</td>
                  <td className="py-3 px-4">Server 生成完整 UI</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium">来源</td>
                  <td className="py-3 px-4">CopilotKit</td>
                  <td className="py-3 px-4">Google</td>
                  <td className="py-3 px-4">社区 (实验性)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Demo Cards */}
        <div className="grid md:grid-cols-3 gap-8">
          {demos.map((demo) => (
            <Link
              key={demo.id}
              href={demo.href}
              className="group block"
            >
              <div className="bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                {/* Header */}
                <div className={`bg-gradient-to-r ${demo.color} p-6 text-white`}>
                  <h3 className="text-2xl font-bold mb-1">{demo.title}</h3>
                  <p className="text-sm opacity-90">{demo.subtitle}</p>
                </div>

                {/* Content */}
                <div className="p-6">
                  <p className="text-gray-600 mb-4 text-sm leading-relaxed">
                    {demo.description}
                  </p>

                  {/* Features */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {demo.features.map((feature) => (
                      <span
                        key={feature}
                        className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full"
                      >
                        {feature}
                      </span>
                    ))}
                  </div>

                  {/* CTA */}
                  <div className="flex items-center text-sm font-medium text-gray-900 group-hover:text-indigo-600 transition-colors">
                    查看演示
                    <svg
                      className="ml-2 w-4 h-4 transform group-hover:translate-x-1 transition-transform"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Protocol Details */}
        <div className="mt-16">
          <h2 className="text-2xl font-semibold text-gray-800 mb-6 text-center">
            协议核心特性
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {/* AG-UI Details */}
            <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl p-6 border border-purple-100">
              <h3 className="font-bold text-purple-800 mb-3">AG-UI 事件类型</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                  <span className="text-gray-700">生命周期: RunStarted/Finished/Error</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                  <span className="text-gray-700">文本消息: TextMessage Start/Content/End</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                  <span className="text-gray-700">工具调用: ToolCall Start/Args/End/Result</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                  <span className="text-gray-700">状态管理: StateSnapshot/StateDelta</span>
                </div>
              </div>
            </div>
            
            {/* A2UI Details */}
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl p-6 border border-blue-100">
              <h3 className="font-bold text-blue-800 mb-3">A2UI 消息类型</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                  <span className="text-gray-700">surfaceUpdate: 组件定义（邻接表）</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                  <span className="text-gray-700">dataModelUpdate: 数据模型更新</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                  <span className="text-gray-700">beginRendering: 触发渲染信号</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                  <span className="text-gray-700">deleteSurface: 删除 UI 区域</span>
                </div>
              </div>
            </div>
            
            {/* MCP-UI Details */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border border-green-100">
              <h3 className="font-bold text-green-800 mb-3">MCP-UI 资源类型</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-400"></span>
                  <span className="text-gray-700">text/html: iframe srcDoc 渲染</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-400"></span>
                  <span className="text-gray-700">text/uri-list: iframe src 外部 URL</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-400"></span>
                  <span className="text-gray-700">remote-dom: Shopify RemoteDOM</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-400"></span>
                  <span className="text-gray-700">UI Actions: tool/prompt/notify/link</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Architecture Diagram */}
        <div className="mt-16">
          <h2 className="text-2xl font-semibold text-gray-800 mb-6 text-center">
            协议架构关系
          </h2>
          <div className="bg-white rounded-xl shadow-lg p-8">
            {/* Architecture Diagram - HTML Version */}
            <div className="flex flex-col items-center gap-4">
              {/* 用户前端应用 */}
              <div className="w-full max-w-2xl bg-gradient-to-r from-gray-700 to-gray-800 text-white rounded-xl px-6 py-4 text-center shadow-lg">
                <div className="font-semibold text-lg">用户前端应用</div>
                <div className="text-gray-300 text-sm">Next.js / React</div>
              </div>
              
              {/* 连接线 */}
              <div className="flex items-center justify-center gap-8 w-full max-w-2xl">
                <div className="flex-1 h-px bg-gray-300"></div>
                <div className="w-px h-8 bg-gray-400"></div>
                <div className="flex-1 h-px bg-gray-300"></div>
              </div>
              
              {/* 三个协议 */}
              <div className="grid grid-cols-3 gap-6 w-full max-w-3xl">
                {/* AG-UI */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-full bg-gradient-to-br from-purple-500 to-indigo-600 text-white rounded-xl p-4 text-center shadow-lg transform hover:scale-105 transition-transform">
                    <div className="font-bold text-lg">AG-UI</div>
                    <div className="text-purple-100 text-xs mt-1">交互协议层</div>
                    <div className="mt-2 px-2 py-1 bg-white/20 rounded-full text-xs">SSE 事件流</div>
                  </div>
                  <svg className="w-6 h-6 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                  <div className="w-full bg-purple-50 border-2 border-purple-200 rounded-xl p-3 text-center">
                    <div className="font-medium text-purple-800 text-sm">LangGraph Agent</div>
                    <div className="text-purple-600 text-xs">Python + OpenAI</div>
                  </div>
                </div>
                
                {/* A2UI */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-full bg-gradient-to-br from-blue-500 to-cyan-600 text-white rounded-xl p-4 text-center shadow-lg transform hover:scale-105 transition-transform">
                    <div className="font-bold text-lg">A2UI</div>
                    <div className="text-blue-100 text-xs mt-1">UI 规范层</div>
                    <div className="mt-2 px-2 py-1 bg-white/20 rounded-full text-xs">JSONL 消息</div>
                  </div>
                  <svg className="w-6 h-6 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                  <div className="w-full bg-blue-50 border-2 border-blue-200 rounded-xl p-3 text-center">
                    <div className="font-medium text-blue-800 text-sm">Python Agent</div>
                    <div className="text-blue-600 text-xs">FastAPI + ADK</div>
                  </div>
                </div>
                
                {/* MCP-UI */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-full bg-gradient-to-br from-green-500 to-emerald-600 text-white rounded-xl p-4 text-center shadow-lg transform hover:scale-105 transition-transform">
                    <div className="font-bold text-lg">MCP-UI</div>
                    <div className="text-green-100 text-xs mt-1">MCP 扩展层</div>
                    <div className="mt-2 px-2 py-1 bg-white/20 rounded-full text-xs">UIResource</div>
                  </div>
                  <svg className="w-6 h-6 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                  <div className="w-full bg-green-50 border-2 border-green-200 rounded-xl p-3 text-center">
                    <div className="font-medium text-green-800 text-sm">MCP Server</div>
                    <div className="text-green-600 text-xs">Python + FastAPI</div>
                  </div>
                </div>
              </div>
              
              {/* 底部 LLM 层 */}
              <div className="flex items-center justify-center gap-8 w-full max-w-2xl mt-2">
                <div className="flex-1 h-px bg-gray-300"></div>
                <div className="w-px h-8 bg-gray-400"></div>
                <div className="flex-1 h-px bg-gray-300"></div>
              </div>
              
              <div className="w-full max-w-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl px-6 py-4 text-center shadow-lg">
                <div className="font-semibold text-lg">🧠 LLM Backend</div>
                <div className="text-amber-100 text-sm">OpenAI Compatible API (自定义 Endpoint)</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-16 text-center text-gray-500 text-sm">
          <p>Demo for Agent-UI Protocols Comparison | 2026</p>
        </footer>
      </div>
    </main>
  )
}
