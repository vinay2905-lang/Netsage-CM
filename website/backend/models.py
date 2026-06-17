from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, Enum as SQLEnum
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
import enum
from datetime import datetime
import uuid

Base = declarative_base()

class JobStatus(str, enum.Enum):
    PENDING = "pending"
    EXTRACTING = "extracting"
    SEARCHING = "searching"
    SCRAPING = "scraping"
    VERIFYING = "verifying"
    COMPLETED = "completed"
    FAILED = "failed"

class Verdict(str, enum.Enum):
    ACCURATE = "accurate"
    HALLUCINATED = "hallucinated"
    UNVERIFIABLE = "unverifiable"

class Confidence(str, enum.Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class AnalysisJob(Base):
    __tablename__ = "analysis_jobs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    input_text = Column(Text, nullable=False)
    status = Column(SQLEnum(JobStatus), default=JobStatus.PENDING)
    overall_score = Column(Float, nullable=True)
    claims_checked = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    claims = relationship("Claim", back_populates="job", cascade="all, delete-orphan")

class Claim(Base):
    __tablename__ = "claims"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    job_id = Column(String, ForeignKey("analysis_jobs.id"))
    text = Column(Text, nullable=False)
    verdict = Column(SQLEnum(Verdict), nullable=True)
    confidence = Column(SQLEnum(Confidence), nullable=True)
    reason = Column(Text, nullable=True)

    job = relationship("AnalysisJob", back_populates="claims")
    evidence = relationship("Evidence", back_populates="claim", cascade="all, delete-orphan")

class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    claim_id = Column(String, ForeignKey("claims.id"))
    url = Column(String, nullable=False)
    title = Column(String, nullable=True)
    snippet = Column(Text, nullable=True)
    relevant_text = Column(Text, nullable=True)
    relevance_score = Column(Float, nullable=True)

    claim = relationship("Claim", back_populates="evidence")
