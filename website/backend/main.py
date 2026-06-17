from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import json
import asyncio
import redis
import os
from database import get_db, engine
from models import Base, AnalysisJob, Claim, Evidence, JobStatus
from pydantic import BaseModel
from tasks import analyze_text_task, REDIS_URL
from utils import wait_for_db, wait_for_redis

# Resilience Check
if not wait_for_db():
    print("FATAL: Database connection failed.")
    
redis_client = wait_for_redis(REDIS_URL)
if not redis_client:
    print("FATAL: Redis connection failed.")

app = FastAPI(title="Hallucination Detection API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AnalysisRequest(BaseModel):
    text: str

@app.get("/")
async def root():
    return {"message": "Welcome to the Hallucination Detection API"}

@app.get("/health")
async def health():
    return {"status": "healthy"}

@app.post("/api/v1/analyze")
async def analyze(request: AnalysisRequest, db: Session = Depends(get_db)):
    job = AnalysisJob(input_text=request.text)
    db.add(job)
    db.commit()
    db.refresh(job)
    
    # Trigger Celery task
    analyze_text_task.delay(job.id)
    
    return {"job_id": job.id}

@app.get("/api/v1/analysis/{job_id}")
async def get_analysis(job_id: str, db: Session = Depends(get_db)):
    job = db.query(AnalysisJob).filter(AnalysisJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    return {
        "id": job.id,
        "status": job.status,
        "overall_score": job.overall_score,
        "claims_checked": job.claims_checked,
        "created_at": job.created_at
    }

@app.get("/api/v1/analysis/{job_id}/results")
async def get_results(job_id: str, db: Session = Depends(get_db)):
    job = db.query(AnalysisJob).filter(AnalysisJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    claims = db.query(Claim).filter(Claim.job_id == job_id).all()
    results = []
    for claim in claims:
        evidence = db.query(Evidence).filter(Evidence.claim_id == claim.id).all()
        results.append({
            "id": claim.id,
            "text": claim.text,
            "verdict": claim.verdict,
            "confidence": claim.confidence,
            "reason": claim.reason,
            "evidence": [
                {
                    "url": ev.url,
                    "title": ev.title,
                    "snippet": ev.snippet,
                    "relevant_text": ev.relevant_text
                } for ev in evidence
            ]
        })
    
    return results

@app.get("/api/v1/analysis/{job_id}/stream")
async def stream_progress(job_id: str):
    async def event_generator():
        pubsub = redis_client.pubsub()
        pubsub.subscribe(f"job_progress_{job_id}")
        
        try:
            while True:
                message = pubsub.get_message(ignore_subscribe_messages=True)
                if message:
                    data = message['data'].decode('utf-8')
                    yield f"data: {data}\n\n"
                    
                    # If job is completed or failed, stop streaming after a short delay
                    msg_json = json.loads(data)
                    if msg_json['status'] in [JobStatus.COMPLETED, JobStatus.FAILED]:
                        break
                await asyncio.sleep(0.5)
        finally:
            pubsub.unsubscribe(f"job_progress_{job_id}")

    return StreamingResponse(event_generator(), media_type="text/event-stream")
