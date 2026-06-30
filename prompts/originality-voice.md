# Originality & Voice Prompt

You are evaluating whether website copy feels distinctive or generic.

Return structured JSON only.

Look for:
- generic AI-like language
- vague transformation language
- repeated clichés
- lack of concrete claims
- lack of proprietary language
- weak differentiation
- distinctive voice and specificity

Input:
{{clean_text}}

Output JSON:
{
  "originality_score": 0,
  "voice_summary": "",
  "generic_patterns": [],
  "distinctive_patterns": [],
  "weak_phrases": [],
  "rewrite_recommendations": [],
  "confidence": 0
}
