import httpx
import json
import os
import re
from typing import List, Dict
from dotenv import load_dotenv

load_dotenv()

class OllamaService:
    def __init__(self):
        # host.docker.internal is the standard way to access the host from a container on Windows/Mac
        self.base_url = os.getenv("OLLAMA_BASE_URL", "http://host.docker.internal:11434")
        self.model = os.getenv("OLLAMA_MODEL", "qwen3.5:2b")

    async def _generate(self, prompt: str) -> str:
        async with httpx.AsyncClient(timeout=120.0) as client:
            try:
                response = await client.post(
                    f"{self.base_url}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": prompt,
                        "stream": False,
                        "options": {
                            "temperature": 0.1
                        }
                    }
                )
                response.raise_for_status()
                return response.json().get("response", "")
            except Exception as e:
                print(f"Ollama API Error: {e}")
                raise

    def _parse_json(self, content: str):
        content = content.strip()
        # Remove markdown code blocks if present
        content = re.sub(r'```json\s*(.*?)\s*```', r'\1', content, flags=re.DOTALL)
        content = re.sub(r'```\s*(.*?)\s*```', r'\1', content, flags=re.DOTALL)
        try:
            return json.loads(content)
        except json.JSONDecodeError:
            # Try to find something that looks like a JSON array or object
            match = re.search(r'(\[.*\]|\{.*\})', content, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group(1))
                except:
                    pass
            raise

    async def extract_claims(self, text: str) -> List[str]:
        prompt = f"""
        Extract atomic factual claims from the following text.
        Requirements:
        - Split compound statements.
        - Extract only factual claims.
        - Ignore opinions, speculation, and conversational filler.
        
        Return the result as a JSON array of strings.
        Example output: ["Claim 1", "Claim 2"]
        
        Text:
        {text}
        """
        try:
            content = await self._generate(prompt)
            return self._parse_json(content)
        except Exception as e:
            print(f"Error extracting claims with Ollama: {e}")
            return []

    async def generate_search_queries(self, claim: str) -> List[str]:
        prompt = f"""
        For the following factual claim, generate 3 search queries:
        1. A primary query
        2. An alternate query
        3. A verification query
        
        Claim: {claim}
        
        Return the result as a JSON array of exactly 3 strings.
        """
        try:
            content = await self._generate(prompt)
            return self._parse_json(content)
        except Exception:
            return [claim]

    async def verify_claim(self, claim: str, evidence: List[str]) -> Dict:
        evidence_text = "\n\n".join(evidence)
        prompt = f"""
        Verify the following claim using the provided evidence.
        
        Claim: {claim}
        
        Evidence:
        {evidence_text}
        
        Return a JSON object with:
        - verdict: "accurate", "hallucinated", or "unverifiable"
        - confidence: "high", "medium", or "low"
        - reason: Short explanation
        - supporting_sources: List of relevant source URLs if any
        
        Example:
        {{
            "verdict": "accurate",
            "confidence": "high",
            "reason": "The evidence confirms that...",
            "supporting_sources": ["https://example.com"]
        }}
        """
        try:
            content = await self._generate(prompt)
            return self._parse_json(content)
        except Exception:
            return {
                "verdict": "unverifiable",
                "confidence": "low",
                "reason": "Failed to verify claim with Ollama",
                "supporting_sources": []
            }

    async def score_relevance(self, claim: str, text_chunk: str) -> float:
        prompt = f"On a scale of 0 to 1, how relevant is this text to the claim '{claim}'? Return ONLY the number.\n\nText: {text_chunk}"
        try:
            content = await self._generate(prompt)
            # Find first float-looking number
            match = re.search(r"(\d+\.\d+|\d+)", content)
            if match:
                return float(match.group(1))
            return 0.5
        except Exception:
            return 0.5
