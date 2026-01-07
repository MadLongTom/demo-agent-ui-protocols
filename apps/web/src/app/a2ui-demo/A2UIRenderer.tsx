'use client'

import React from 'react'

// A2UI 消息类型
export interface A2UIMessage {
  surfaceUpdate?: {
    surfaceId: string
    components: A2UIComponent[]
  }
  dataModelUpdate?: {
    surfaceId: string
    path: string
    contents: Array<{
      key: string
      valueString?: string
      valueNumber?: number
      valueBoolean?: boolean
    }>
  }
  beginRendering?: {
    surfaceId: string
    root: string
  }
  deleteSurface?: {
    surfaceId: string
  }
  textMessage?: {
    content: string
  }
}

export interface A2UIComponent {
  id: string
  component: Record<string, any>
}

interface A2UIRendererProps {
  components: A2UIComponent[]
  dataModel: Record<string, any>
  onAction?: (action: { name: string; context: any }) => void
}

// 解析数据路径
function resolvePath(dataModel: Record<string, any>, path: string): any {
  if (!path) return undefined
  
  // 移除开头的斜杠
  const normalizedPath = path.replace(/^\//, '')
  const parts = normalizedPath.split('/')
  
  // 情况1: 路径如 /restaurants/0/name
  // dataModel 结构: { "restaurants.0": { name: "xxx", ... } }
  if (parts.length >= 2) {
    // 尝试找到前缀匹配的 key
    for (let i = parts.length - 1; i >= 1; i--) {
      const prefix = parts.slice(0, i).join('.')
      const suffix = parts.slice(i)
      
      if (dataModel[prefix] !== undefined) {
        let current = dataModel[prefix]
        for (const key of suffix) {
          if (current && typeof current === 'object' && key in current) {
            current = current[key]
          } else {
            break
          }
        }
        if (current !== undefined) {
          return current
        }
      }
    }
  }
  
  // 情况2: 直接匹配完整路径（点分隔）
  const dotPath = parts.join('.')
  if (dataModel[dotPath] !== undefined) {
    return dataModel[dotPath]
  }
  
  // 情况3: 逐层查找
  let current: any = dataModel
  for (const part of parts) {
    if (current && typeof current === 'object') {
      if (part in current) {
        current = current[part]
      } else {
        return undefined
      }
    } else {
      return undefined
    }
  }
  
  return current
}

// 获取文本值
function getTextValue(
  value: { literalString?: string; path?: string } | undefined,
  dataModel: Record<string, any>
): string {
  if (!value) return ''
  if (value.literalString) return value.literalString
  if (value.path) {
    const resolved = resolvePath(dataModel, value.path)
    return resolved !== undefined ? String(resolved) : ''
  }
  return ''
}

// A2UI 渲染器
export function A2UIRenderer({ components, dataModel, onAction }: A2UIRendererProps) {
  // 构建组件映射
  const componentMap = new Map<string, A2UIComponent>()
  for (const comp of components) {
    componentMap.set(comp.id, comp)
  }

  // 处理 action
  const handleAction = (action: any) => {
    if (!action || !onAction) return

    const context: Record<string, any> = {}
    if (action.context) {
      for (const item of action.context) {
        if (item.value?.path) {
          context[item.key] = resolvePath(dataModel, item.value.path)
        } else if (item.value?.literalString) {
          context[item.key] = item.value.literalString
        }
      }
    }

    onAction({ name: action.name, context })
  }

  // 渲染单个组件
  const renderComponent = (id: string): React.ReactNode => {
    const comp = componentMap.get(id)
    if (!comp) return null

    const def = comp.component
    const type = Object.keys(def)[0]
    const props = def[type]

    switch (type) {
      case 'Column':
        return (
          <div key={id} className="flex flex-col gap-3">
            {props.children?.explicitList?.map((childId: string) =>
              renderComponent(childId)
            )}
          </div>
        )

      case 'Row':
        return (
          <div key={id} className="flex flex-row gap-3 flex-wrap">
            {props.children?.explicitList?.map((childId: string) =>
              renderComponent(childId)
            )}
          </div>
        )

      case 'Card':
        return (
          <div
            key={id}
            className={`bg-white rounded-xl shadow-md p-4 border border-gray-100 ${
              props.action ? 'cursor-pointer hover:shadow-lg transition-shadow' : ''
            }`}
            onClick={props.action ? () => handleAction(props.action) : undefined}
          >
            {props.children?.explicitList?.map((childId: string) =>
              renderComponent(childId)
            )}
          </div>
        )

      case 'Text': {
        const text = getTextValue(props.text, dataModel)
        const hint = props.usageHint || 'body1'

        const styles: Record<string, string> = {
          h1: 'text-3xl font-bold text-gray-900',
          h2: 'text-xl font-semibold text-gray-800',
          h3: 'text-lg font-medium text-gray-800',
          body1: 'text-base text-gray-700',
          body2: 'text-sm text-gray-600',
          caption: 'text-xs text-gray-500',
        }

        return (
          <span key={id} className={styles[hint] || styles.body1}>
            {text}
          </span>
        )
      }

      case 'Chip': {
        const label = getTextValue(props.label, dataModel)
        return (
          <span
            key={id}
            className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm"
          >
            {label}
          </span>
        )
      }

      case 'Button': {
        const variant = props.variant || 'contained'
        const baseStyles = 'px-4 py-2 rounded-lg font-medium transition-colors'
        const variantStyles =
          variant === 'outlined'
            ? 'border-2 border-gray-300 text-gray-700 hover:bg-gray-50'
            : 'bg-indigo-600 text-white hover:bg-indigo-700'

        return (
          <button
            key={id}
            className={`${baseStyles} ${variantStyles}`}
            onClick={() => handleAction(props.action)}
          >
            {props.child && renderComponent(props.child)}
          </button>
        )
      }

      case 'DatePicker': {
        const label = getTextValue(props.label, dataModel)
        const value = props.value?.path
          ? resolvePath(dataModel, props.value.path)
          : ''

        return (
          <div key={id} className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">{label}</label>
            <input
              type="date"
              defaultValue={value}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        )
      }

      case 'TimePicker': {
        const label = getTextValue(props.label, dataModel)
        const value = props.value?.path
          ? resolvePath(dataModel, props.value.path)
          : ''

        return (
          <div key={id} className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">{label}</label>
            <input
              type="time"
              defaultValue={value}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        )
      }

      case 'Slider': {
        const label = getTextValue(props.label, dataModel)
        const value = props.value?.path
          ? resolvePath(dataModel, props.value.path)
          : props.min || 1
        const min = props.min || 1
        const max = props.max || 10

        return (
          <div key={id} className="flex flex-col gap-2">
            <label className="text-sm font-medium text-gray-700">
              {label}: <span className="text-indigo-600">{value}</span>
            </label>
            <input
              type="range"
              min={min}
              max={max}
              defaultValue={value}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
          </div>
        )
      }

      case 'TextField': {
        const label = getTextValue(props.label, dataModel)
        const value = props.text?.path
          ? resolvePath(dataModel, props.text.path)
          : ''

        return (
          <div key={id} className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">{label}</label>
            <input
              type="text"
              defaultValue={value}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
        )
      }

      default:
        return (
          <div key={id} className="text-gray-400 text-sm">
            Unknown component: {type}
          </div>
        )
    }
  }

  // 找到根组件
  const rootComp = components.find((c) => c.id === 'root')
  if (!rootComp) {
    return <div className="text-gray-500">No root component found</div>
  }

  return (
    <div className="a2ui-surface p-4 bg-gray-50 rounded-xl">
      {renderComponent('root')}
    </div>
  )
}
