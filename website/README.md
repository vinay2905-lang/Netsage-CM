# VeriFact: Enterprise-Grade LLM Hallucination Detection

VeriFact is a production-ready platform designed to verify the factual accuracy of AI-generated content. It deconstructs text into atomic claims, searches the live web for evidence, and uses the Gemini API to provide a comprehensive hallucination report.

## Features

- **Atomic Claim Extraction:** Uses Gemini to split complex text into verifiable factual statements.
- **Live Web Verification:** Real-time search and scraping to collect the latest evidence.
- **Gemini-Powered Verdicts:** Advanced reasoning to cross-reference evidence and assign accuracy scores.
- **Premium Real-Time UI:** Next.js 15 dashboard with live pipeline progress (SSE) and interactive results.
- **Scalable Architecture:** FastAPI, Celery, Redis, and PostgreSQL.

## Tech Stack

- **Frontend:** Next.js 15, TypeScript, TailwindCSS, Framer Motion, shadcn/ui (inspired).
- **Backend:** FastAPI (Python), Celery, Redis.
- **AI:** Google Gemini 1.5 Pro.
- **Database:** PostgreSQL.
- **Scraping:** BeautifulSoup4 + DuckDuckGo Search.

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Gemini API Key

### Setup

1. **Clone the repository.**
2. **Configure Environment:**
   - Copy `.env.example` to `.env`.
   - Add your `GEMINI_API_KEY` to the `.env` file.
3. **Launch the platform:**
   ```bash
   docker-compose up --build
   ```
4. **Access the application:**
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:8000`

## Project Structure

```text
hallucination-detector/
├── frontend/             # Next.js 15 application
│   ├── src/app/          # Pages (Landing, Analyzer, Dashboard)
│   ├── src/components/   # UI Components
│   └── src/utils/api.ts  # API Client & SSE logic
├── backend/              # FastAPI application
│   ├── main.py           # API Endpoints & SSE Stream
│   ├── tasks.py          # Celery Verification Pipeline
│   ├── gemini_service.py # Gemini API Integration
│   └── models.py         # SQLAlchemy Database Models
└── docker-compose.yml    # Infrastructure orchestration
```
