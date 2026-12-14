"""Risk Assessment REST & Real-Time WebSocket API."""

from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Query,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.crud.crud_risk import get_risk_history
from app.schemas.risk import (
    BatchRiskJobResponse,
    BatchRiskJobStatus,
    RiskAssessmentOut,
    RiskMapResponse,
    RiskRecalculateResponse,
)
from app.services.risk_service import (
    build_risk_map_features,
    recalculate_all_zones_risk,
)
from app.services.ws_manager import ws_manager
from app.workers.tasks import dispatch_batch_risk_job, get_task_status

router = APIRouter(prefix="/risk", tags=["Risk Assessment"])


@router.get("/map", response_model=RiskMapResponse)
def get_risk_map_data(db: Session = Depends(get_db)):
    """Geospatial risk feed combining Stage-1 AHP (0.40) + Stage-2 ML Ensemble (0.60)."""
    features = build_risk_map_features(db)
    return RiskMapResponse(
        count=len(features),
        timestamp=datetime.now(timezone.utc),
        features=features,
    )


@router.get("/history", response_model=List[RiskAssessmentOut])
def get_historical_risk_assessments(
    zone_id: Optional[UUID] = Query(None),
    from_date: Optional[datetime] = Query(None, alias="from"),
    to_date: Optional[datetime] = Query(None, alias="to"),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return get_risk_history(db, zone_id=zone_id, from_date=from_date, to_date=to_date, limit=limit)


@router.post("/recalculate", response_model=RiskRecalculateResponse)
def recalculate_risk_assessments(db: Session = Depends(get_db)):
    """Synchronously evaluate hybrid AHP + ML risk for all zones and broadcast WebSocket update."""
    result = recalculate_all_zones_risk(db)
    return RiskRecalculateResponse(
        status=result["status"],
        zones_evaluated=result["zones_evaluated"],
        assessments_created=result["assessments_created"],
        alerts_generated=result["alerts_generated"],
        timestamp=result["timestamp"],
    )


@router.post("/batch-evaluate", response_model=BatchRiskJobResponse, status_code=status.HTTP_202_ACCEPTED)
def trigger_async_batch_evaluation(background_tasks: BackgroundTasks):
    """Queue heavy ML batch prediction across all zones via Celery/Redis or background worker."""
    job = dispatch_batch_risk_job(background_tasks)
    return BatchRiskJobResponse(**job)


@router.get("/tasks/{task_id}", response_model=BatchRiskJobStatus)
def read_batch_task_status(task_id: str):
    """Check status and result of an asynchronous batch risk evaluation task."""
    info = get_task_status(task_id)
    if not info:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return BatchRiskJobStatus(**info)


@router.websocket("/ws")
async def risk_map_websocket(websocket: WebSocket, db: Session = Depends(get_db)):
    """Stream live risk map snapshots and updates over WebSocket."""
    await ws_manager.connect(websocket)
    try:
        features = build_risk_map_features(db)

        await websocket.send_json(
            {
                "event": "risk_map_snapshot",
                "count": len(features),
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "features": [f.model_dump(mode="json") for f in features],
            }
        )

        while True:
            msg = await websocket.receive_text()
            if msg.strip().lower() == "ping":
                await websocket.send_json({"event": "pong", "timestamp": datetime.now(timezone.utc).isoformat()})
            elif msg.strip().lower() == "refresh":
                db.expire_all()
                features = build_risk_map_features(db)
                await websocket.send_json(
                    {
                        "event": "risk_map_snapshot",
                        "count": len(features),
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "features": [f.model_dump(mode="json") for f in features],
                    }
                )
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)
