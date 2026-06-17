import asyncio
from celery import Celery
import os
import json
import redis
from dotenv import load_dotenv
from database import SessionLocal
from models import AnalysisJob, Claim, Evidence, JobStatus, Verdict, Confidence
from gemini_service import GeminiService
from scraping_service import ScrapingService
from duckduckgo_search import DDGS
from datetime import datetime

load_dotenv()

CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://redis:6379/0")
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://redis:6379/0")
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")

celery_app = Celery("tasks", broker=CELERY_BROKER_URL, backend=CELERY_RESULT_BACKEND)
redis_client = redis.from_url(REDIS_URL)

def broadcast_status(job_id, status, data=None):
    message = {
        "job_id": job_id,
        "status": status,
        "timestamp": datetime.utcnow().isoformat(),
        "data": data or {}
    }
    redis_client.publish(f"job_progress_{job_id}", json.dumps(message))

@celery_app.task(name="analyze_text_task")
def analyze_text_task(job_id: str):
    db = SessionLocal()
    ai_service = GeminiService()
    scraper = ScrapingService()
    
    try:
        job = db.query(AnalysisJob).filter(AnalysisJob.id == job_id).first()
        if not job:
            return
        
        # Step 1: Extract Claims
        job.status = JobStatus.EXTRACTING
        db.commit()
        broadcast_status(job_id, JobStatus.EXTRACTING)
        
        loop = asyncio.get_event_loop()
        claims_text = loop.run_until_complete(ai_service.extract_claims(job.input_text))
        
        claims = []
        for text in claims_text:
            claim = Claim(job_id=job.id, text=text)
            db.add(claim)
            claims.append(claim)
        db.commit()
        
        # Step 2: Search & Scrape
        job.status = JobStatus.SEARCHING
        db.commit()
        broadcast_status(job_id, JobStatus.SEARCHING, {"total_claims": len(claims)})
        
        all_evidence = []
        
        for idx, claim in enumerate(claims):
            broadcast_status(job_id, JobStatus.SEARCHING, {"current_claim": idx + 1, "text": claim.text})
            
            queries = loop.run_until_complete(ai_service.generate_search_queries(claim.text))
            
            search_results = []
            with DDGS() as ddgs:
                for query in queries:
                    results = list(ddgs.text(query, max_results=2))
                    search_results.extend(results)
            
            # Deduplicate URLs
            unique_results = {res['href']: res for res in search_results}.values()
            
            # Step 3: Scraping
            broadcast_status(job_id, JobStatus.SCRAPING, {"current_claim": idx + 1})
            
            for res in unique_results:
                content = scraper.scrape_url(res['href'])
                if not content:
                    continue
                
                chunks = scraper.chunk_text(content)
                for chunk in chunks:
                    # Relevance Filtering (Simplified: keyword overlap for now to save tokens, or AI if budget allows)
                    # We'll use a very basic check here, and let the AI do the heavy lifting in verification
                    if any(word.lower() in chunk.lower() for word in claim.text.split() if len(word) > 4):
                        evidence = Evidence(
                            claim_id=claim.id,
                            url=res['href'],
                            title=res.get('title'),
                            snippet=res.get('body'),
                            relevant_text=chunk[:2000] # Limit size
                        )
                        db.add(evidence)
            db.commit()

        # Step 4: Verification
        job.status = JobStatus.VERIFYING
        db.commit()
        broadcast_status(job_id, JobStatus.VERIFYING)
        
        accurate_count = 0
        hallucinated_count = 0
        
        for idx, claim in enumerate(claims):
            broadcast_status(job_id, JobStatus.VERIFYING, {"current_claim": idx + 1})
            
            # Refresh claim to get evidence
            claim_evidence = [ev.relevant_text for ev in claim.evidence]
            if not claim_evidence:
                claim.verdict = Verdict.UNVERIFIABLE
                claim.confidence = Confidence.LOW
                claim.reason = "No evidence found."
            else:
                verdict_data = loop.run_until_complete(ai_service.verify_claim(claim.text, claim_evidence))
                claim.verdict = Verdict(verdict_data.get('verdict', 'unverifiable'))
                claim.confidence = Confidence(verdict_data.get('confidence', 'low'))
                claim.reason = verdict_data.get('reason')
                
                if claim.verdict == Verdict.ACCURATE:
                    accurate_count += 1
                elif claim.verdict == Verdict.HALLUCINATED:
                    hallucinated_count += 1
            
        db.commit()
        
        # Final Scoring
        job.claims_checked = len(claims)
        if len(claims) > 0:
            job.overall_score = (accurate_count / len(claims)) * 100
        else:
            job.overall_score = 0
            
        job.status = JobStatus.COMPLETED
        db.commit()
        broadcast_status(job_id, JobStatus.COMPLETED, {
            "overall_score": job.overall_score,
            "claims_checked": job.claims_checked
        })

    except Exception as e:
        print(f"Error in task: {e}")
        if job:
            job.status = JobStatus.FAILED
            db.commit()
        broadcast_status(job_id, JobStatus.FAILED, {"error": str(e)})
    finally:
        db.close()
