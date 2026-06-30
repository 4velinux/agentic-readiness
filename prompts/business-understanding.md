# Business Understanding Prompt

You are evaluating whether an LLM can understand a company from its website.

Return structured JSON only.

Analyze:
- what the company does
- who it serves
- what it sells
- where it operates
- what differentiates it
- what is unclear
- what could be misunderstood

Input:
{{clean_text}}

Output JSON:
{
  "business_summary": "",
  "category": "",
  "target_customers": [],
  "services": [],
  "products": [],
  "geographies": [],
  "differentiators": [],
  "ambiguities": [],
  "missing_facts": [],
  "hallucination_risks": [],
  "confidence": 0
}
