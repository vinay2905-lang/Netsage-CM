import google.generativeai as genai
import os
import json
from typing import List, Dict
from dotenv import load_dotenv

load_dotenv()

class GeminiService:
    def __init__(self):
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise ValueError("GEMINI_API_KEY not found in environment")
        genai.configure(api_key=api_key)
        self.model = genai.GenerativeModel('gemini-2.0-flash')

    async def extract_claims(self, text: str) -> List[str]:
        prompt = f"""
        Extract atomic factual claims from the following text.
        Requirements:
        - Split compound statements.
        - Extract only factual claims.
        - Ignore opinions.
        - Ignore speculation.
        - Ignore conversational filler.
        
        Return the result as a JSON array of strings.
        Example output: ["Claim 1", "Claim 2"]
        
        Text:
        {text}
        """
        response = self.model.generate_content(prompt)
        try:
            # Clean potential markdown code blocks
            content = response.text.strip()
            if content.startswith("```json"):
                content = content[7:-3].strip()
            elif content.startswith("```"):
                content = content[3:-3].strip()
            return json.loads(content)
        except Exception as e:
            print(f"Error parsing Gemini response for claims: {e}")
            return []

    async def generate_search_queries(self, claim: str) -> List[str]:
        prompt = f"""
        For the following factual claim, generate 3 search queries:
        1. A primary query
        2. An alternate query
        3. A verification query
        
        Claim: {claim}
        
        Return the result as a JSON array of 3 strings.
        """
        response = self.model.generate_content(prompt)
        try:
            content = response.text.strip()
            if content.startswith("```json"):
                content = content[7:-3].strip()
            return json.loads(content)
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
            "reason": "...",
            "supporting_sources": ["..."]
        }}
        """
        response = self.model.generate_content(prompt)
        try:
            content = response.text.strip()
            if content.startswith("```json"):
                content = content[7:-3].strip()
            return json.loads(content)
        except Exception:
            return {
                "verdict": "unverifiable",
                "confidence": "low",
                "reason": "Failed to parse verification response",
                "supporting_sources": []
            }

    async def score_relevance(self, claim: str, text_chunk: str) -> float:
        # Simplified relevance scoring using Gemini
        prompt = f"On a scale of 0 to 1, how relevant is this text to the claim '{claim}'? Return ONLY the number.\n\nText: {text_chunk}"
        response = self.model.generate_content(prompt)
        try:
            return float(response.text.strip())
        except Exception:
            return 0.5
