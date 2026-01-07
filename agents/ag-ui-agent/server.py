"""
AG-UI Agent Server

使用 OpenAI 兼容 API 的 AG-UI 协议 Agent 服务
支持流式聊天、工具调用、状态同步
"""

import os
import json
import uuid
import asyncio
from datetime import datetime
from typing import AsyncGenerator, Optional
from enum import Enum

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sse_starlette.sse import EventSourceResponse
from pydantic import BaseModel
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="AG-UI Agent")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# OpenAI 客户端配置
client = AsyncOpenAI(
    api_key=os.getenv("OPENAI_API_KEY", ""),
    base_url=os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1"),
)

MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")


# AG-UI 事件类型
class EventType(str, Enum):
    RUN_STARTED = "RUN_STARTED"
    RUN_FINISHED = "RUN_FINISHED"
    RUN_ERROR = "RUN_ERROR"
    TEXT_MESSAGE_START = "TEXT_MESSAGE_START"
    TEXT_MESSAGE_CONTENT = "TEXT_MESSAGE_CONTENT"
    TEXT_MESSAGE_END = "TEXT_MESSAGE_END"
    TOOL_CALL_START = "TOOL_CALL_START"
    TOOL_CALL_ARGS = "TOOL_CALL_ARGS"
    TOOL_CALL_END = "TOOL_CALL_END"
    TOOL_CALL_RESULT = "TOOL_CALL_RESULT"
    STATE_SNAPSHOT = "STATE_SNAPSHOT"
    STATE_DELTA = "STATE_DELTA"
    STEP_STARTED = "STEP_STARTED"
    STEP_FINISHED = "STEP_FINISHED"


# 请求模型
class ChatMessage(BaseModel):
    role: str
    content: str


class RunRequest(BaseModel):
    thread_id: Optional[str] = None
    messages: list[ChatMessage]
    state: Optional[dict] = None


# 工具定义
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_restaurants",
            "description": "搜索附近的餐厅，返回符合条件的餐厅列表",
            "parameters": {
                "type": "object",
                "properties": {
                    "cuisine": {
                        "type": "string",
                        "description": "菜系类型，如：中餐、日料、西餐等",
                    },
                    "location": {
                        "type": "string",
                        "description": "位置，如：北京朝阳区",
                    },
                    "price_range": {
                        "type": "string",
                        "enum": ["$", "$$", "$$$", "$$$$"],
                        "description": "价格范围",
                    },
                },
                "required": ["cuisine"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "make_reservation",
            "description": "预订餐厅座位",
            "parameters": {
                "type": "object",
                "properties": {
                    "restaurant_name": {
                        "type": "string",
                        "description": "餐厅名称",
                    },
                    "date": {
                        "type": "string",
                        "description": "预订日期，格式：YYYY-MM-DD",
                    },
                    "time": {
                        "type": "string",
                        "description": "预订时间，格式：HH:MM",
                    },
                    "party_size": {
                        "type": "integer",
                        "description": "用餐人数",
                    },
                },
                "required": ["restaurant_name", "date", "time", "party_size"],
            },
        },
    },
]

# 模拟餐厅数据
MOCK_RESTAURANTS = [
    {
        "name": "京味楼",
        "cuisine": "京菜",
        "rating": 4.8,
        "price": "$$$",
        "address": "朝阳区三里屯路19号",
    },
    {
        "name": "小南国",
        "cuisine": "上海菜",
        "rating": 4.6,
        "price": "$$",
        "address": "朝阳区国贸商城B1层",
    },
    {
        "name": "海底捞火锅",
        "cuisine": "火锅",
        "rating": 4.7,
        "price": "$$",
        "address": "朝阳区望京SOHO T1",
    },
]


def execute_tool(name: str, args: dict) -> str:
    """执行工具调用"""
    if name == "search_restaurants":
        # 模拟搜索
        results = [r for r in MOCK_RESTAURANTS]
        return json.dumps(
            {
                "success": True,
                "restaurants": results,
                "count": len(results),
            },
            ensure_ascii=False,
        )
    elif name == "make_reservation":
        # 模拟预订
        return json.dumps(
            {
                "success": True,
                "confirmation_number": f"RES-{uuid.uuid4().hex[:8].upper()}",
                "restaurant": args.get("restaurant_name"),
                "date": args.get("date"),
                "time": args.get("time"),
                "party_size": args.get("party_size"),
                "message": f"预订成功！{args.get('restaurant_name')}，{args.get('date')} {args.get('time')}，{args.get('party_size')}人",
            },
            ensure_ascii=False,
        )
    return json.dumps({"error": "Unknown tool"})


def create_event(event_type: EventType, data: dict) -> str:
    """创建 AG-UI 事件"""
    event = {"type": event_type.value, "timestamp": datetime.now().timestamp(), **data}
    return json.dumps(event)


async def run_agent(request: RunRequest) -> AsyncGenerator[str, None]:
    """运行 Agent 并流式输出 AG-UI 事件"""
    run_id = str(uuid.uuid4())
    thread_id = request.thread_id or str(uuid.uuid4())

    # 发送 RUN_STARTED 事件
    yield create_event(
        EventType.RUN_STARTED,
        {"runId": run_id, "threadId": thread_id},
    )

    try:
        # 构建消息
        messages = [
            {
                "role": "system",
                "content": """你是一个友好的餐厅推荐助手。你可以帮助用户：
1. 搜索附近的餐厅 (search_restaurants)
2. 预订餐厅座位 (make_reservation)

请根据用户的需求调用相应的工具，并用友好的语言回复用户。""",
            }
        ]
        for msg in request.messages:
            messages.append({"role": msg.role, "content": msg.content})

        # 调用 OpenAI API
        response = await client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=TOOLS,
            tool_choice="auto",
            stream=True,
        )

        message_id = str(uuid.uuid4())
        current_tool_calls = {}
        has_started_message = False
        full_content = ""

        async for chunk in response:
            delta = chunk.choices[0].delta if chunk.choices else None
            if not delta:
                continue

            # 处理文本内容
            if delta.content:
                if not has_started_message:
                    yield create_event(
                        EventType.TEXT_MESSAGE_START,
                        {"messageId": message_id, "role": "assistant"},
                    )
                    has_started_message = True

                full_content += delta.content
                yield create_event(
                    EventType.TEXT_MESSAGE_CONTENT,
                    {"messageId": message_id, "delta": delta.content},
                )

            # 处理工具调用
            if delta.tool_calls:
                for tool_call in delta.tool_calls:
                    tc_id = tool_call.id or f"tc_{tool_call.index}"

                    if tc_id not in current_tool_calls:
                        # 工具调用开始
                        current_tool_calls[tc_id] = {
                            "id": tc_id,
                            "name": tool_call.function.name or "",
                            "args": "",
                        }
                        if tool_call.function.name:
                            yield create_event(
                                EventType.TOOL_CALL_START,
                                {
                                    "toolCallId": tc_id,
                                    "toolCallName": tool_call.function.name,
                                    "parentMessageId": message_id,
                                },
                            )

                    # 累积参数
                    if tool_call.function.arguments:
                        current_tool_calls[tc_id]["args"] += tool_call.function.arguments
                        yield create_event(
                            EventType.TOOL_CALL_ARGS,
                            {"toolCallId": tc_id, "delta": tool_call.function.arguments},
                        )

        # 结束文本消息
        if has_started_message:
            yield create_event(
                EventType.TEXT_MESSAGE_END,
                {"messageId": message_id},
            )

        # 执行工具调用并返回结果
        for tc_id, tc_data in current_tool_calls.items():
            yield create_event(
                EventType.TOOL_CALL_END,
                {"toolCallId": tc_id},
            )

            # 解析参数并执行
            try:
                args = json.loads(tc_data["args"]) if tc_data["args"] else {}
            except json.JSONDecodeError:
                args = {}

            result = execute_tool(tc_data["name"], args)

            yield create_event(
                EventType.TOOL_CALL_RESULT,
                {
                    "toolCallId": tc_id,
                    "result": result,
                },
            )

        # 如果有工具调用，继续对话获取最终响应
        if current_tool_calls:
            # 构建包含工具结果的消息
            tool_messages = []
            for tc_id, tc_data in current_tool_calls.items():
                try:
                    args = json.loads(tc_data["args"]) if tc_data["args"] else {}
                except json.JSONDecodeError:
                    args = {}
                result = execute_tool(tc_data["name"], args)

                tool_messages.append({
                    "role": "assistant",
                    "content": None,
                    "tool_calls": [{
                        "id": tc_id,
                        "type": "function",
                        "function": {
                            "name": tc_data["name"],
                            "arguments": tc_data["args"],
                        }
                    }]
                })
                tool_messages.append({
                    "role": "tool",
                    "tool_call_id": tc_id,
                    "content": result,
                })

            # 发送步骤事件
            yield create_event(
                EventType.STEP_STARTED,
                {"stepName": "生成最终回复"},
            )

            # 继续对话
            final_response = await client.chat.completions.create(
                model=MODEL,
                messages=messages + tool_messages,
                stream=True,
            )

            final_message_id = str(uuid.uuid4())
            has_final_message = False

            async for chunk in final_response:
                delta = chunk.choices[0].delta if chunk.choices else None
                if delta and delta.content:
                    if not has_final_message:
                        yield create_event(
                            EventType.TEXT_MESSAGE_START,
                            {"messageId": final_message_id, "role": "assistant"},
                        )
                        has_final_message = True

                    yield create_event(
                        EventType.TEXT_MESSAGE_CONTENT,
                        {"messageId": final_message_id, "delta": delta.content},
                    )

            if has_final_message:
                yield create_event(
                    EventType.TEXT_MESSAGE_END,
                    {"messageId": final_message_id},
                )

            yield create_event(
                EventType.STEP_FINISHED,
                {"stepName": "生成最终回复"},
            )

        # 发送 RUN_FINISHED 事件
        yield create_event(
            EventType.RUN_FINISHED,
            {"runId": run_id, "threadId": thread_id},
        )

    except Exception as e:
        yield create_event(
            EventType.RUN_ERROR,
            {"message": str(e), "code": "INTERNAL_ERROR"},
        )


@app.post("/run")
async def run(request: RunRequest):
    """AG-UI 运行端点，返回 SSE 流"""

    async def event_generator():
        async for event in run_agent(request):
            yield {"event": "message", "data": event}

    return EventSourceResponse(event_generator())


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ag-ui-agent"}


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("AG_UI_AGENT_PORT", "8001"))
    uvicorn.run(app, host="0.0.0.0", port=port)
