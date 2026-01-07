"""
MCP-UI Agent Server

使用 OpenAI 兼容 API 的 MCP-UI 协议 Agent 服务
在 Tool 响应中返回可交互 UI 资源 (UIResource)
"""

import os
import json
import uuid
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="MCP-UI Agent")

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


class ToolCall(BaseModel):
    name: str
    params: dict


class RunRequest(BaseModel):
    messages: list[ChatMessage] = []
    tool_call: Optional[ToolCall] = None


# 工具定义
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "show_restaurant_list",
            "description": "显示餐厅列表卡片 UI。当用户想要查找、搜索、推荐餐厅时调用",
            "parameters": {
                "type": "object",
                "properties": {
                    "cuisine": {
                        "type": "string",
                        "description": "菜系类型，可选",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "show_booking_form",
            "description": "显示餐厅预订表单 UI",
            "parameters": {
                "type": "object",
                "properties": {
                    "restaurant_name": {
                        "type": "string",
                        "description": "餐厅名称",
                    },
                },
                "required": ["restaurant_name"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "confirm_booking",
            "description": "确认预订并显示结果",
            "parameters": {
                "type": "object",
                "properties": {
                    "restaurant": {"type": "string"},
                    "date": {"type": "string"},
                    "time": {"type": "string"},
                    "guests": {"type": "number"},
                },
                "required": ["restaurant", "date", "time", "guests"],
            },
        },
    },
]

# 模拟餐厅数据
RESTAURANTS = [
    {"name": "京味楼", "cuisine": "京菜", "rating": 4.8, "price": "$$$", "address": "朝阳区三里屯路19号"},
    {"name": "小南国", "cuisine": "上海菜", "rating": 4.6, "price": "$$", "address": "朝阳区国贸商城B1层"},
    {"name": "海底捞火锅", "cuisine": "火锅", "rating": 4.7, "price": "$$", "address": "朝阳区望京SOHO T1"},
]


def create_restaurant_list_html() -> str:
    """创建餐厅列表 HTML UI"""
    restaurant_cards = ""
    for r in RESTAURANTS:
        restaurant_cards += f"""
    <div class="card" onclick="selectRestaurant('{r['name']}')">
      <div class="card-header">
        <span class="name">{r['name']}</span>
        <span class="cuisine">{r['cuisine']}</span>
      </div>
      <div class="info">
        <span>⭐ {r['rating']}</span>
        <span>{r['price']}</span>
      </div>
      <div class="address">📍 {r['address']}</div>
    </div>
"""

    return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * {{ margin: 0; padding: 0; box-sizing: border-box; }}
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 16px; background: #f5f5f5; }}
    h2 {{ color: #1f2937; margin-bottom: 16px; font-size: 1.25rem; }}
    .card {{ background: white; border-radius: 12px; padding: 16px; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); cursor: pointer; transition: all 0.2s; }}
    .card:hover {{ box-shadow: 0 4px 16px rgba(0,0,0,0.12); transform: translateY(-2px); }}
    .card-header {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }}
    .name {{ font-weight: 600; color: #1f2937; font-size: 1.1rem; }}
    .cuisine {{ background: #dbeafe; color: #1d4ed8; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; }}
    .info {{ display: flex; gap: 16px; color: #6b7280; font-size: 0.875rem; margin-bottom: 4px; }}
    .address {{ color: #9ca3af; font-size: 0.75rem; }}
    .btn {{ width: 100%; padding: 12px; background: #10b981; color: white; border: none; border-radius: 8px; font-weight: 500; cursor: pointer; margin-top: 8px; }}
    .btn:hover {{ background: #059669; }}
  </style>
</head>
<body>
  <h2>🍽️ 推荐餐厅</h2>
  {restaurant_cards}
  <button class="btn" onclick="refresh()">🔄 刷新列表</button>
  
  <script>
    function selectRestaurant(name) {{
      window.parent.postMessage({{
        type: 'tool',
        payload: {{
          toolName: 'show_booking_form',
          params: {{ restaurant_name: name }}
        }}
      }}, '*');
    }}
    function refresh() {{
      window.parent.postMessage({{
        type: 'tool',
        payload: {{
          toolName: 'show_restaurant_list',
          params: {{}}
        }}
      }}, '*');
    }}
  </script>
</body>
</html>"""


def create_booking_form_html(restaurant_name: str) -> str:
    """创建预订表单 HTML UI"""
    return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * {{ margin: 0; padding: 0; box-sizing: border-box; }}
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 16px; background: #f5f5f5; }}
    h2 {{ color: #1f2937; margin-bottom: 16px; font-size: 1.25rem; }}
    .restaurant-card {{ background: white; border-radius: 12px; padding: 16px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }}
    .restaurant-name {{ font-weight: 600; color: #1f2937; font-size: 1.1rem; }}
    .form-group {{ margin-bottom: 16px; }}
    label {{ display: block; color: #374151; margin-bottom: 6px; font-size: 0.875rem; font-weight: 500; }}
    input, select {{ width: 100%; padding: 12px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 1rem; }}
    input:focus, select:focus {{ outline: none; border-color: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,0.1); }}
    .btn-row {{ display: flex; gap: 12px; margin-top: 20px; }}
    .btn {{ flex: 1; padding: 12px; border: none; border-radius: 8px; font-weight: 500; cursor: pointer; font-size: 1rem; }}
    .btn-primary {{ background: #10b981; color: white; }}
    .btn-primary:hover {{ background: #059669; }}
    .btn-secondary {{ background: #e5e7eb; color: #374151; }}
    .btn-secondary:hover {{ background: #d1d5db; }}
  </style>
</head>
<body>
  <h2>📝 预订座位</h2>
  <div class="restaurant-card">
    <div class="restaurant-name">{restaurant_name}</div>
  </div>
  
  <div class="form-group">
    <label>预订日期</label>
    <input type="date" id="date" value="">
  </div>
  
  <div class="form-group">
    <label>预订时间</label>
    <select id="time">
      <option value="11:00">11:00</option>
      <option value="11:30">11:30</option>
      <option value="12:00">12:00</option>
      <option value="12:30">12:30</option>
      <option value="17:00">17:00</option>
      <option value="17:30">17:30</option>
      <option value="18:00" selected>18:00</option>
      <option value="18:30">18:30</option>
      <option value="19:00">19:00</option>
      <option value="19:30">19:30</option>
      <option value="20:00">20:00</option>
    </select>
  </div>
  
  <div class="form-group">
    <label>用餐人数</label>
    <select id="guests">
      <option value="1">1 人</option>
      <option value="2" selected>2 人</option>
      <option value="3">3 人</option>
      <option value="4">4 人</option>
      <option value="5">5 人</option>
      <option value="6">6 人</option>
      <option value="8">8 人</option>
      <option value="10">10 人</option>
    </select>
  </div>
  
  <div class="btn-row">
    <button class="btn btn-secondary" onclick="goBack()">返回</button>
    <button class="btn btn-primary" onclick="submitBooking()">确认预订</button>
  </div>
  
  <script>
    // 设置默认日期为今天
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    
    function goBack() {{
      window.parent.postMessage({{
        type: 'tool',
        payload: {{
          toolName: 'show_restaurant_list',
          params: {{}}
        }}
      }}, '*');
    }}
    
    function submitBooking() {{
      const date = document.getElementById('date').value;
      const time = document.getElementById('time').value;
      const guests = parseInt(document.getElementById('guests').value);
      
      window.parent.postMessage({{
        type: 'tool',
        payload: {{
          toolName: 'confirm_booking',
          params: {{
            restaurant: '{restaurant_name}',
            date: date,
            time: time,
            guests: guests
          }}
        }}
      }}, '*');
    }}
  </script>
</body>
</html>"""


def create_confirmation_html(restaurant: str, date: str, time: str, guests: int) -> str:
    """创建预订确认 HTML UI"""
    conf_number = f"RES-{uuid.uuid4().hex[:8].upper()}"
    
    return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * {{ margin: 0; padding: 0; box-sizing: border-box; }}
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 16px; background: #f5f5f5; text-align: center; }}
    .success-icon {{ font-size: 4rem; margin-bottom: 16px; }}
    h2 {{ color: #1f2937; margin-bottom: 20px; }}
    .card {{ background: white; border-radius: 12px; padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); text-align: left; }}
    .detail-row {{ display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #e5e7eb; }}
    .detail-row:last-child {{ border-bottom: none; }}
    .detail-label {{ color: #6b7280; }}
    .detail-value {{ color: #1f2937; font-weight: 500; }}
    .conf-number {{ font-family: monospace; background: #ecfdf5; color: #059669; padding: 8px 16px; border-radius: 8px; display: inline-block; margin-bottom: 16px; font-size: 1.1rem; }}
    .btn {{ width: 100%; padding: 12px; background: #10b981; color: white; border: none; border-radius: 8px; font-weight: 500; cursor: pointer; margin-top: 8px; font-size: 1rem; }}
    .btn:hover {{ background: #059669; }}
  </style>
</head>
<body>
  <div class="success-icon">✅</div>
  <h2>预订成功！</h2>
  <div class="conf-number">{conf_number}</div>
  
  <div class="card">
    <div class="detail-row">
      <span class="detail-label">餐厅</span>
      <span class="detail-value">{restaurant}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">日期</span>
      <span class="detail-value">{date}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">时间</span>
      <span class="detail-value">{time}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">人数</span>
      <span class="detail-value">{guests} 人</span>
    </div>
  </div>
  
  <button class="btn" onclick="done()">完成</button>
  
  <script>
    function done() {{
      window.parent.postMessage({{
        type: 'tool',
        payload: {{
          toolName: 'show_restaurant_list',
          params: {{}}
        }}
      }}, '*');
    }}
  </script>
</body>
</html>"""


def create_ui_resource(tool_name: str, html: str) -> dict:
    """创建 MCP-UI UIResource 响应"""
    return {
        "type": "ui_resource",
        "tool_name": tool_name,
        "resource": {
            "type": "resource",
            "resource": {
                "uri": f"ui://mcp/{tool_name}/{uuid.uuid4().hex[:8]}",
                "mimeType": "text/html",
                "text": html,
            }
        }
    }


def execute_tool(name: str, params: dict) -> dict:
    """执行工具并返回 UI 资源"""
    if name == "show_restaurant_list":
        html = create_restaurant_list_html()
        return create_ui_resource(name, html)
    
    elif name == "show_booking_form":
        restaurant_name = params.get("restaurant_name", "未知餐厅")
        html = create_booking_form_html(restaurant_name)
        return create_ui_resource(name, html)
    
    elif name == "confirm_booking":
        html = create_confirmation_html(
            params.get("restaurant", ""),
            params.get("date", ""),
            params.get("time", ""),
            params.get("guests", 2),
        )
        return create_ui_resource(name, html)
    
    return {"type": "error", "message": f"Unknown tool: {name}"}


@app.post("/run")
async def run(request: RunRequest):
    """MCP-UI 运行端点"""
    
    # 如果是直接的工具调用（来自 UI 交互）
    if request.tool_call:
        return execute_tool(request.tool_call.name, request.tool_call.params)
    
    # 如果是聊天消息，使用 LLM 决定
    if not request.messages:
        return {"type": "error", "message": "No messages provided"}
    
    user_message = request.messages[-1].content
    
    try:
        # 调用 OpenAI API 决定是否需要调用工具
        response = await client.chat.completions.create(
            model=MODEL,
            messages=[
                {
                    "role": "system",
                    "content": """你是一个餐厅推荐助手。你可以：
1. show_restaurant_list - 当用户想看餐厅、找餐厅、推荐餐厅时
2. show_booking_form - 当用户想预订某个餐厅时
3. confirm_booking - 当用户确认预订信息时

根据用户需求选择合适的工具。""",
                },
                {"role": "user", "content": user_message},
            ],
            tools=TOOLS,
            tool_choice="auto",
        )
        
        message = response.choices[0].message
        
        # 如果有工具调用
        if message.tool_calls:
            tool_call = message.tool_calls[0]
            tool_name = tool_call.function.name
            try:
                tool_args = json.loads(tool_call.function.arguments)
            except json.JSONDecodeError:
                tool_args = {}
            
            return execute_tool(tool_name, tool_args)
        
        # 否则返回文本响应
        return {
            "type": "text",
            "content": message.content or "你好！需要我帮你找餐厅吗？",
        }
        
    except Exception as e:
        return {"type": "error", "message": str(e)}


@app.get("/health")
async def health():
    return {"status": "ok", "service": "mcp-ui-agent"}


if __name__ == "__main__":
    import uvicorn
    
    port = int(os.getenv("MCP_UI_AGENT_PORT", "8003"))
    uvicorn.run(app, host="0.0.0.0", port=port)
