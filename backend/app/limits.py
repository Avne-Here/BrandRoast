import time
from collections import OrderedDict, deque

from starlette.responses import JSONResponse


class TrafficLimits:
    """Per-process budgets. The ASGI event loop updates counters before yielding."""
    def __init__(self):
        self.recent = OrderedDict()
        self.active_campaigns = 0

    def allowed(self, key, maximum):
        now = time.monotonic()
        timestamps = self.recent.setdefault(key, deque())
        self.recent.move_to_end(key)
        if len(self.recent) > 8192:
            self.recent.popitem(last=False)
        while timestamps and timestamps[0] <= now - 60:
            timestamps.popleft()
        if len(timestamps) >= maximum:
            return False
        timestamps.append(now)
        return True

    async def dispatch(self, request, call_next):
        path = request.url.path
        if request.method == "OPTIONS":
            return await call_next(request)
        costly = path == "/matches" or path.startswith("/campaigns/")
        mutation = request.method == "POST"
        if not costly and not mutation:
            return await call_next(request)
        peer = request.client.host if request.client else "unknown"
        group = "campaign" if costly else ("events" if path == "/events" else "register")
        if not self.allowed((peer, group), {"campaign": 40, "register": 12, "events": 180}[group]):
            return JSONResponse({"detail": "Request limit reached. Try again in a minute."}, status_code=429,
                                headers={"Retry-After": "60"})
        if costly and self.active_campaigns >= 6:
            return JSONResponse({"detail": "Campaign requests are busy. Try again shortly."}, status_code=429,
                                headers={"Retry-After": "5"})
        if costly:
            self.active_campaigns += 1
        try:
            return await call_next(request)
        finally:
            if costly:
                self.active_campaigns -= 1
