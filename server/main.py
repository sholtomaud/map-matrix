from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse
import httpx
import os

app = FastAPI(title="Matrix Studio AI Backend")

# Detect the host gateway so we can reach services on the Mac from any container runtime.
# Priority: LLM_BASE_URL env var → auto-detected gateway → localhost fallback
def resolve_host_gateway() -> str:
    try:
        with open('/proc/net/route', 'r') as f:
            for line in f.readlines()[1:]:
                cols = line.strip().split()
                if len(cols) > 2 and cols[1] == '00000000' and cols[2] != '00000000':
                    hex_gw = cols[2]
                    # Gateway is little-endian 32-bit hex — e.g. 0102A8C0 → 192.168.2.1
                    octets = [
                        int(hex_gw[6:8], 16),
                        int(hex_gw[4:6], 16),
                        int(hex_gw[2:4], 16),
                        int(hex_gw[0:2], 16)
                    ]
                    return f"http://{'.'.join(map(str, octets))}"
    except Exception:
        pass
    return "http://localhost"

# Allow Studio UI to communicate with this backend (dev mode)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration for the host llama-server
LLAMA_SERVER_URL = os.getenv("LLAMA_SERVER_URL", f"{resolve_host_gateway()}:8080")

# --- AI API ENDPOINTS ---

@app.get("/api/ai/health")
async def health_check():
    """Checks the connection to the host llama-server."""
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get(f"{LLAMA_SERVER_URL}/health")
            if resp.status_code == 200:
                return {"status": "connected", "details": resp.json()}
            else:
                return {"status": "error", "message": f"Server returned {resp.status_code}"}
    except Exception as e:
        return {"status": "offline", "error": str(e)}

@app.post("/api/ai/decompose")
async def decompose(request: Request):
    """Proxy for conceptual decomposition via llama-server."""
    data = await request.json()
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                f"{LLAMA_SERVER_URL}/v1/chat/completions",
                json=data
            )
            return resp.json()
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Llama-server unreachable: {str(e)}")

@app.post("/api/ai/chat")
async def chat(request: Request):
    """Proxy for chat conversations via llama-server."""
    data = await request.json()
    try:
        if data.get("stream"):
            async def stream_generator():
                async with httpx.AsyncClient(timeout=600.0) as client:
                    async with client.stream("POST", f"{LLAMA_SERVER_URL}/v1/chat/completions", json=data) as response:
                        async for chunk in response.aiter_bytes():
                            yield chunk
            return StreamingResponse(stream_generator(), media_type="text/event-stream")
        else:
            async with httpx.AsyncClient(timeout=600.0) as client:
                resp = await client.post(
                    f"{LLAMA_SERVER_URL}/v1/chat/completions",
                    json=data
                )
                return resp.json()
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Llama-server unreachable: {str(e)}")

# --- STATIC FILE SERVING (Vite dist) ---

# 1. Mount the assets folder (for CSS, JS, etc.)
if os.path.exists("dist/assets"):
    app.mount("/assets", StaticFiles(directory="dist/assets"), name="assets")

# 2. Catch-all for SPA routing to serve index.html
@app.get("/{rest_of_path:path}")
async def serve_spa(rest_of_path: str):
    # Skip if it looks like an API call
    if rest_of_path.startswith("api/"):
        raise HTTPException(status_code=404)
        
    # Serve index.html if it exists, else return 404
    index_path = "dist/index.html"
    if os.path.exists(index_path):
        return FileResponse(index_path)
    
    return {"message": "Matrix Studio is loading. Please ensure the frontend is built."}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
