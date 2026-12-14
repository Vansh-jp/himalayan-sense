"""Thread-safe WebSocket connection manager for live risk map streaming."""

import asyncio
import logging
from typing import Any, Dict, List, Optional
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class RiskWebSocketManager:
    """Manages active WebSocket subscribers for live risk map updates."""

    def __init__(self) -> None:
        self._connections: List[WebSocket] = []
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    def set_event_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    @property
    def active_count(self) -> int:
        return len(self._connections)

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.append(websocket)
        try:
            self._loop = asyncio.get_running_loop()
        except RuntimeError:
            pass
        logger.info(f"WebSocket connected. Active clients: {len(self._connections)}")

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self._connections:
            self._connections.remove(websocket)
            logger.info(f"WebSocket disconnected. Active clients: {len(self._connections)}")

    async def broadcast_json(self, payload: Dict[str, Any]) -> None:
        if not self._connections:
            return
        stale: List[WebSocket] = []
        for ws in list(self._connections):
            try:
                await ws.send_json(payload)
            except Exception as exc:
                logger.debug(f"Removing stale WebSocket client: {exc}")
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)

    def broadcast_sync(self, payload: Dict[str, Any]) -> None:
        """Schedule a JSON broadcast from synchronous FastAPI routes or worker threads."""
        if not self._connections:
            return
        try:
            running_loop = asyncio.get_running_loop()
            running_loop.create_task(self.broadcast_json(payload))
            return
        except RuntimeError:
            pass

        if self._loop and self._loop.is_running():
            try:
                asyncio.run_coroutine_threadsafe(self.broadcast_json(payload), self._loop)
            except Exception as exc:
                logger.debug(f"Could not dispatch WS broadcast on loop: {exc}")


ws_manager = RiskWebSocketManager()
