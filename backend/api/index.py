import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.main import app
from app.database import connect_db, get_db

# Ensure MongoDB connects even on serverless cold starts
@app.middleware("http")
async def ensure_db_connected(request, call_next):
    if get_db() is None:
        await connect_db()
    return await call_next(request)