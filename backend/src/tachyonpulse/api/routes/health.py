"""Health endpoints used by local tooling and deployment probes."""

from fastapi import APIRouter

router = APIRouter()


@router.get("/live", summary="Check whether the API process is alive")
def liveness() -> dict[str, str]:
    """Report process liveness without depending on external services."""

    return {"status": "ok", "service": "tachyonpulse-api"}
