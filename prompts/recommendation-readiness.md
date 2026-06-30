# Recommendation Readiness Prompt

You are simulating whether an AI assistant would recommend this company for relevant customer queries.

Return structured JSON only.

Input:
Business summary:
{{business_summary}}

Extracted website facts:
{{facts_json}}

Output JSON:
{
  "would_recommend": "yes|maybe|no",
  "confidence": 0,
  "best_fit_queries": [],
  "reasons_to_recommend": [],
  "reasons_not_to_recommend": [],
  "missing_evidence": [],
  "likely_ai_summary": "",
  "recommendation_blockers": [],
  "priority_fixes": []
}
