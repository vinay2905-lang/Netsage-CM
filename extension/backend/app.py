import os
import json
import requests
from bs4 import BeautifulSoup
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import google.generativeai as genai
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Dict, Any
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="DeepSeek Validator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ValidationRequest(BaseModel):
    text: str


class ValidationResponse(BaseModel):
    status: str
    reason: str


# Ensure you set the GEMINI_API_KEY environment variable before running
api_key = os.environ.get("GEMINI_API_KEY", "")
genai.configure(api_key=api_key)
model = genai.GenerativeModel("gemini-2.0-flash")


from duckduckgo_search import DDGS
import time

def search_google_fallback(query: str) -> List[str]:
    """Fallback to a simple Google Search scrape if DDG fails."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36"
    }
    url = f"https://www.google.com/search?q={requests.utils.quote(query)}"
    try:
        response = requests.get(url, headers=headers, timeout=10)
        soup = BeautifulSoup(response.text, "html.parser")
        links = []
        # Google search results are usually in 'a' tags inside 'div.g' or 'div.yuRUbf'
        for a in soup.find_all('a'):
            href = a.get('href')
            if href and href.startswith('http') and 'google.com' not in href:
                links.append(href)
                if len(links) >= 2: break
        return links
    except Exception as e:
        print(f"Google fallback error: {e}")
        return []

def search_duckduckgo(query: str) -> List[str]:
    """Search DuckDuckGo using the library with fallback to Google."""
    # Attempt 1: DDGS
    try:
        with DDGS() as ddgs:
            # Adding a small delay to avoid instant blocking
            time.sleep(1)
            results = list(ddgs.text(query, max_results=3))
            links = [r['href'] for r in results if 'href' in r]
            if links:
                print(f"DDG results for '{query}': {links}")
                return links
    except Exception as e:
        print(f"DDG error for '{query}': {e}")

    # Attempt 2: Google Fallback
    print(f"DDG failed for '{query}', trying Google fallback...")
    return search_google_fallback(query)



def scrape_url(url: str) -> str:
    """Fetch URL and extract clean text using bs4."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
    }
    try:
        response = requests.get(url, headers=headers, timeout=10)
        # Use lxml if available, otherwise html.parser
        soup = BeautifulSoup(response.text, "lxml")
        
        # Remove scripts and styles
        for script in soup(["script", "style", "nav", "footer", "header"]):
            script.extract()
            
        # Try to focus on main content
        paragraphs = soup.find_all('p')
        if paragraphs:
            text = " ".join([p.get_text() for p in paragraphs])
        else:
            text = soup.get_text(separator=" ")
            
        # Clean up whitespace
        lines = (line.strip() for line in text.splitlines())
        chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
        text = " ".join(chunk for chunk in chunks if chunk)
        
        print(f"Scraped {len(text)} chars from {url}")
        # Limit to 3000 characters for better context
        return text[:3000]
    except Exception as e:
        print(f"Scrape error for {url}: {e}")
        return ""


import hashlib

CACHE_FILE = "cache.json"

def get_cache():
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r") as f:
                return json.load(f)
        except:
            return {}
    return {}

def set_cache(key, value):
    cache = get_cache()
    cache[key] = value
    with open(CACHE_FILE, "w") as f:
        json.dump(cache, f, indent=2)

def call_ollama(prompt: str, model_name: str = "qwen2.5:3b") -> str:
    """Call a local Ollama instance."""
    ollama_host = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
    url = f"{ollama_host}/api/generate"
    payload = {
        "model": model_name,
        "prompt": prompt,
        "stream": False
    }
    try:
        response = requests.post(url, json=payload, timeout=60)
        return response.json().get("response", "")
    except Exception as e:
        print(f"Ollama error: {e}")
        return ""

class ValidationRequest(BaseModel):
    text: str
    use_ollama: bool = False
    model_name: str = "qwen2.5:3b"

@app.post("/validate", response_model=ValidationResponse)
def validate_text(req: ValidationRequest):
    # Check Cache first
    text_hash = hashlib.md5(req.text.encode()).hexdigest()
    cache = get_cache()
    if text_hash in cache and not req.use_ollama:
        print("Returning cached result.")
        return ValidationResponse(**cache[text_hash])

    if not api_key and not req.use_ollama:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY not configured on backend.")

    text = req.text
    if not text.strip():
        return ValidationResponse(status="Valid", reason="No text provided.")

    print(f"Starting validation (Ollama={req.use_ollama}) for: {text[:50]}...")

    # Step 1: Extract claims
    extract_prompt = f"""
    Extract 3 main factual claims from the text. Return ONLY a raw JSON list of dicts with 'claim' and 'search_query'.
    Text: {text}
    """
    try:
        if req.use_ollama:
            extract_resp = call_ollama(extract_prompt, req.model_name)
        else:
            response = model.generate_content(extract_prompt)
            extract_resp = response.text
            
        extract_resp = extract_resp.strip()
        if "```" in extract_resp:
            extract_resp = extract_resp.split("```")[1]
            if extract_resp.startswith("json"): extract_resp = extract_resp[4:]
            
        claims_data = json.loads(extract_resp)
    except Exception as e:
        print(f"Error extracting: {e}")
        return ValidationResponse(status="Error", reason="Failed claim extraction.")

    # Step 2 & 3: Search
    web_context = ""
    for item in claims_data[:3]:
        query = item.get("search_query")
        if not query: continue
        urls = search_duckduckgo(query)
        for url in urls[:2]:
            content = scrape_url(url)
            if content: web_context += f"Source: {url}\nContent: {content}\n\n"

    # Step 4: Judge
    judge_prompt = f"""
    Analyze if this AI output is accurate based on context.
    Output: {text}
    Context: {web_context if web_context else 'None (use internal knowledge)'}
    Return ONLY a raw JSON dict with 'status' (Valid, Hallucinated, Mixed) and 'reason'.
    """
    try:
        if req.use_ollama:
            judge_resp = call_ollama(judge_prompt, req.model_name)
        else:
            response = model.generate_content(judge_prompt)
            judge_resp = response.text
            
        judge_resp = judge_resp.strip()
        if "```" in judge_resp:
            judge_resp = judge_resp.split("```")[1]
            if judge_resp.startswith("json"): judge_resp = judge_resp[4:]
            
        final_result = json.loads(judge_resp)
        result = ValidationResponse(
            status=final_result.get("status", "Mixed"),
            reason=final_result.get("reason", "No reason provided.")
        )
        if not req.use_ollama:
            set_cache(text_hash, result.dict())
        return result
    except Exception as e:
        print(f"Error judging: {e}")
        return ValidationResponse(status="Error", reason="Failed evaluation.")
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
