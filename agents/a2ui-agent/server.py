"""
A2UI Agent Server

使用 OpenAI 兼容 API 的 A2UI 协议 Agent 服务
输出声明式 UI 组件 JSON，支持数据绑定和增量更新
"""

import os
import json
import uuid
from typing import AsyncGenerator
from datetime import datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sse_starlette.sse import EventSourceResponse
from pydantic import BaseModel
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="A2UI Agent")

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


# 请求模型
class ChatMessage(BaseModel):
    role: str
    content: str


class RunRequest(BaseModel):
    messages: list[ChatMessage]
    action: dict | None = None  # 用户触发的 action


# A2UI 组件生成器
class A2UIGenerator:
    """A2UI 消息生成器"""

    @staticmethod
    def surface_update(surface_id: str, components: list) -> dict:
        return {"surfaceUpdate": {"surfaceId": surface_id, "components": components}}

    @staticmethod
    def data_model_update(surface_id: str, path: str, contents: list) -> dict:
        return {
            "dataModelUpdate": {
                "surfaceId": surface_id,
                "path": path,
                "contents": contents,
            }
        }

    @staticmethod
    def begin_rendering(surface_id: str, root: str) -> dict:
        return {"beginRendering": {"surfaceId": surface_id, "root": root}}

    @staticmethod
    def delete_surface(surface_id: str) -> dict:
        return {"deleteSurface": {"surfaceId": surface_id}}

    @staticmethod
    def text_message(content: str) -> dict:
        """文本消息（非 UI）"""
        return {"textMessage": {"content": content}}


# 预定义的 UI 模板
def create_restaurant_list_ui(restaurants: list) -> list[dict]:
    """创建餐厅列表 UI"""
    components = [
        {
            "id": "root",
            "component": {
                "Column": {
                    "children": {
                        "explicitList": ["header", "restaurant-list", "action-row"]
                    }
                }
            },
        },
        {
            "id": "header",
            "component": {
                "Text": {"text": {"literalString": "🍽️ 推荐餐厅"}, "usageHint": "h2"}
            },
        },
        {
            "id": "restaurant-list",
            "component": {
                "Column": {
                    "children": {
                        "explicitList": [f"restaurant-{i}" for i in range(len(restaurants))]
                    }
                }
            },
        },
    ]

    # 添加每个餐厅卡片
    for i, restaurant in enumerate(restaurants):
        card_id = f"restaurant-{i}"
        components.extend([
            {
                "id": card_id,
                "component": {
                    "Card": {
                        "children": {"explicitList": [f"{card_id}-content"]},
                        "action": {
                            "name": "select_restaurant",
                            "context": [
                                {"key": "restaurant", "value": {"path": f"/restaurants/{i}"}}
                            ],
                        },
                    }
                },
            },
            {
                "id": f"{card_id}-content",
                "component": {
                    "Column": {
                        "children": {
                            "explicitList": [
                                f"{card_id}-name",
                                f"{card_id}-info",
                                f"{card_id}-address",
                            ]
                        }
                    }
                },
            },
            {
                "id": f"{card_id}-name",
                "component": {
                    "Text": {
                        "text": {"path": f"/restaurants/{i}/name"},
                        "usageHint": "h3",
                    }
                },
            },
            {
                "id": f"{card_id}-info",
                "component": {
                    "Row": {
                        "children": {
                            "explicitList": [f"{card_id}-cuisine", f"{card_id}-rating", f"{card_id}-price"]
                        }
                    }
                },
            },
            {
                "id": f"{card_id}-cuisine",
                "component": {
                    "Chip": {"label": {"path": f"/restaurants/{i}/cuisine"}}
                },
            },
            {
                "id": f"{card_id}-rating",
                "component": {
                    "Text": {
                        "text": {"path": f"/restaurants/{i}/ratingText"},
                        "usageHint": "body2",
                    }
                },
            },
            {
                "id": f"{card_id}-price",
                "component": {
                    "Text": {
                        "text": {"path": f"/restaurants/{i}/price"},
                        "usageHint": "body2",
                    }
                },
            },
            {
                "id": f"{card_id}-address",
                "component": {
                    "Text": {
                        "text": {"path": f"/restaurants/{i}/address"},
                        "usageHint": "caption",
                    }
                },
            },
        ])

    # 添加操作行
    components.extend([
        {
            "id": "action-row",
            "component": {
                "Row": {
                    "children": {"explicitList": ["refresh-btn"]}
                }
            },
        },
        {
            "id": "refresh-btn",
            "component": {
                "Button": {
                    "child": "refresh-btn-text",
                    "action": {"name": "refresh", "context": []},
                }
            },
        },
        {
            "id": "refresh-btn-text",
            "component": {"Text": {"text": {"literalString": "🔄 刷新"}}},
        },
    ])

    return components


def create_booking_form_ui(restaurant: dict) -> list[dict]:
    """创建预订表单 UI"""
    return [
        {
            "id": "root",
            "component": {
                "Column": {
                    "children": {
                        "explicitList": ["header", "restaurant-info", "form", "submit-row"]
                    }
                }
            },
        },
        {
            "id": "header",
            "component": {
                "Text": {"text": {"literalString": "📝 预订座位"}, "usageHint": "h2"}
            },
        },
        {
            "id": "restaurant-info",
            "component": {
                "Card": {
                    "children": {"explicitList": ["restaurant-name", "restaurant-cuisine"]}
                }
            },
        },
        {
            "id": "restaurant-name",
            "component": {
                "Text": {"text": {"path": "/booking/restaurantName"}, "usageHint": "h3"}
            },
        },
        {
            "id": "restaurant-cuisine",
            "component": {
                "Chip": {"label": {"path": "/booking/cuisine"}}
            },
        },
        {
            "id": "form",
            "component": {
                "Column": {
                    "children": {"explicitList": ["date-field", "time-field", "guests-field"]}
                }
            },
        },
        {
            "id": "date-field",
            "component": {
                "DatePicker": {
                    "label": {"literalString": "预订日期"},
                    "value": {"path": "/booking/date"},
                }
            },
        },
        {
            "id": "time-field",
            "component": {
                "TimePicker": {
                    "label": {"literalString": "预订时间"},
                    "value": {"path": "/booking/time"},
                }
            },
        },
        {
            "id": "guests-field",
            "component": {
                "Slider": {
                    "label": {"literalString": "用餐人数"},
                    "value": {"path": "/booking/guests"},
                    "min": 1,
                    "max": 10,
                    "step": 1,
                }
            },
        },
        {
            "id": "submit-row",
            "component": {
                "Row": {
                    "children": {"explicitList": ["back-btn", "submit-btn"]}
                }
            },
        },
        {
            "id": "back-btn",
            "component": {
                "Button": {
                    "child": "back-btn-text",
                    "variant": "outlined",
                    "action": {"name": "back", "context": []},
                }
            },
        },
        {
            "id": "back-btn-text",
            "component": {"Text": {"text": {"literalString": "返回"}}},
        },
        {
            "id": "submit-btn",
            "component": {
                "Button": {
                    "child": "submit-btn-text",
                    "action": {
                        "name": "confirm_booking",
                        "context": [{"key": "booking", "value": {"path": "/booking"}}],
                    },
                }
            },
        },
        {
            "id": "submit-btn-text",
            "component": {"Text": {"text": {"literalString": "确认预订"}}},
        },
    ]


def create_confirmation_ui(booking: dict) -> list[dict]:
    """创建预订确认 UI"""
    return [
        {
            "id": "root",
            "component": {
                "Column": {
                    "children": {"explicitList": ["success-icon", "header", "details", "done-btn"]}
                }
            },
        },
        {
            "id": "success-icon",
            "component": {
                "Text": {"text": {"literalString": "✅"}, "usageHint": "h1"}
            },
        },
        {
            "id": "header",
            "component": {
                "Text": {"text": {"literalString": "预订成功！"}, "usageHint": "h2"}
            },
        },
        {
            "id": "details",
            "component": {
                "Card": {
                    "children": {"explicitList": ["detail-list"]}
                }
            },
        },
        {
            "id": "detail-list",
            "component": {
                "Column": {
                    "children": {
                        "explicitList": ["conf-number", "conf-restaurant", "conf-datetime", "conf-guests"]
                    }
                }
            },
        },
        {
            "id": "conf-number",
            "component": {
                "Text": {"text": {"path": "/confirmation/numberText"}, "usageHint": "body1"}
            },
        },
        {
            "id": "conf-restaurant",
            "component": {
                "Text": {"text": {"path": "/confirmation/restaurantText"}, "usageHint": "body1"}
            },
        },
        {
            "id": "conf-datetime",
            "component": {
                "Text": {"text": {"path": "/confirmation/datetimeText"}, "usageHint": "body1"}
            },
        },
        {
            "id": "conf-guests",
            "component": {
                "Text": {"text": {"path": "/confirmation/guestsText"}, "usageHint": "body1"}
            },
        },
        {
            "id": "done-btn",
            "component": {
                "Button": {
                    "child": "done-btn-text",
                    "action": {"name": "done", "context": []},
                }
            },
        },
        {
            "id": "done-btn-text",
            "component": {"Text": {"text": {"literalString": "完成"}}},
        },
    ]


# 模拟餐厅数据
MOCK_RESTAURANTS = [
    {
        "name": "京味楼",
        "cuisine": "京菜",
        "rating": 4.8,
        "ratingText": "⭐ 4.8",
        "price": "$$$",
        "address": "📍 朝阳区三里屯路19号",
    },
    {
        "name": "小南国",
        "cuisine": "上海菜",
        "rating": 4.6,
        "ratingText": "⭐ 4.6",
        "price": "$$",
        "address": "📍 朝阳区国贸商城B1层",
    },
    {
        "name": "海底捞火锅",
        "cuisine": "火锅",
        "rating": 4.7,
        "ratingText": "⭐ 4.7",
        "price": "$$",
        "address": "📍 朝阳区望京SOHO T1",
    },
]


async def run_agent(request: RunRequest) -> AsyncGenerator[str, None]:
    """运行 A2UI Agent"""
    surface_id = f"surface-{uuid.uuid4().hex[:8]}"
    gen = A2UIGenerator()

    # 处理用户 action
    if request.action:
        action_name = request.action.get("name")
        context = request.action.get("context", {})

        if action_name == "select_restaurant":
            # 用户选择了餐厅，显示预订表单
            restaurant = context.get("restaurant", MOCK_RESTAURANTS[0])
            
            # 发送预订表单 UI
            yield json.dumps(gen.surface_update(surface_id, create_booking_form_ui(restaurant)))

            # 发送数据
            today = datetime.now().strftime("%Y-%m-%d")
            yield json.dumps(
                gen.data_model_update(
                    surface_id,
                    "/booking",
                    [
                        {"key": "restaurantName", "valueString": restaurant.get("name", "")},
                        {"key": "cuisine", "valueString": restaurant.get("cuisine", "")},
                        {"key": "date", "valueString": today},
                        {"key": "time", "valueString": "18:00"},
                        {"key": "guests", "valueNumber": 2},
                    ],
                )
            )

            yield json.dumps(gen.begin_rendering(surface_id, "root"))
            return

        elif action_name == "confirm_booking":
            # 用户确认预订
            booking = context.get("booking", {})
            conf_number = f"RES-{uuid.uuid4().hex[:8].upper()}"

            # 发送确认 UI
            yield json.dumps(gen.surface_update(surface_id, create_confirmation_ui(booking)))

            yield json.dumps(
                gen.data_model_update(
                    surface_id,
                    "/confirmation",
                    [
                        {"key": "numberText", "valueString": f"确认号：{conf_number}"},
                        {"key": "restaurantText", "valueString": f"餐厅：{booking.get('restaurantName', '')}"},
                        {"key": "datetimeText", "valueString": f"时间：{booking.get('date', '')} {booking.get('time', '')}"},
                        {"key": "guestsText", "valueString": f"人数：{booking.get('guests', 2)} 人"},
                    ],
                )
            )

            yield json.dumps(gen.begin_rendering(surface_id, "root"))
            return

        elif action_name in ["back", "done", "refresh"]:
            # 返回餐厅列表 - 直接显示餐厅列表 UI
            yield json.dumps(gen.surface_update(surface_id, create_restaurant_list_ui(MOCK_RESTAURANTS)))
            for i, restaurant in enumerate(MOCK_RESTAURANTS):
                yield json.dumps(
                    gen.data_model_update(
                        surface_id,
                        f"/restaurants/{i}",
                        [
                            {"key": "name", "valueString": restaurant["name"]},
                            {"key": "cuisine", "valueString": restaurant["cuisine"]},
                            {"key": "ratingText", "valueString": restaurant["ratingText"]},
                            {"key": "price", "valueString": restaurant["price"]},
                            {"key": "address", "valueString": restaurant["address"]},
                        ],
                    )
                )
            yield json.dumps(gen.begin_rendering(surface_id, "root"))
            return

    # 默认：使用 LLM 决定响应
    user_message = request.messages[-1].content if request.messages else ""
    
    if not user_message:
        yield json.dumps(gen.text_message("你好！需要我帮你找餐厅吗？"))
        return

    # 使用 LLM + 工具调用来决定是否显示 UI
    tools = [
        {
            "type": "function",
            "function": {
                "name": "show_restaurant_list",
                "description": "显示餐厅列表 UI。当用户想要查找、搜索、推荐餐厅、想吃饭时调用",
                "parameters": {
                    "type": "object",
                    "properties": {},
                    "required": [],
                },
            },
        },
    ]
    
    try:
        response = await client.chat.completions.create(
            model=MODEL,
            messages=[
                {
                    "role": "system",
                    "content": """你是一个友好的餐厅推荐助手。

当用户想要：找餐厅、推荐餐厅、想吃饭、搜索餐厅 时，调用 show_restaurant_list 工具显示餐厅列表。

其他情况下，直接用文字回复用户。""",
                },
                {"role": "user", "content": user_message},
            ],
            tools=tools,
            tool_choice="auto",
        )
        
        message = response.choices[0].message
        
        # 如果 LLM 决定调用工具，显示 UI
        if message.tool_calls:
            tool_call = message.tool_calls[0]
            if tool_call.function.name == "show_restaurant_list":
                # 先发送文本说明
                yield json.dumps(gen.text_message("好的，这是我为你找到的餐厅："))
                
                # 显示餐厅列表 UI
                yield json.dumps(gen.surface_update(surface_id, create_restaurant_list_ui(MOCK_RESTAURANTS)))

                # 发送餐厅数据
                for i, restaurant in enumerate(MOCK_RESTAURANTS):
                    yield json.dumps(
                        gen.data_model_update(
                            surface_id,
                            f"/restaurants/{i}",
                            [
                                {"key": "name", "valueString": restaurant["name"]},
                                {"key": "cuisine", "valueString": restaurant["cuisine"]},
                                {"key": "ratingText", "valueString": restaurant["ratingText"]},
                                {"key": "price", "valueString": restaurant["price"]},
                                {"key": "address", "valueString": restaurant["address"]},
                            ],
                        )
                    )

                yield json.dumps(gen.begin_rendering(surface_id, "root"))
                return
        
        # 否则返回纯文本回复
        reply = message.content or "你好！需要我帮你找餐厅吗？"
        yield json.dumps(gen.text_message(reply))
        
    except Exception as e:
        yield json.dumps(gen.text_message(f"抱歉，出现了一些问题：{str(e)}"))


@app.post("/run")
async def run(request: RunRequest):
    """A2UI 运行端点，返回 SSE 流"""

    async def event_generator():
        async for message in run_agent(request):
            yield {"event": "message", "data": message}

    return EventSourceResponse(event_generator())


@app.get("/health")
async def health():
    return {"status": "ok", "service": "a2ui-agent"}


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("A2UI_AGENT_PORT", "8002"))
    uvicorn.run(app, host="0.0.0.0", port=port)
