import os
import json
import logging
import requests
from urllib.parse import quote_plus, urlparse
from bs4 import BeautifulSoup
from flask import Flask, request, jsonify, render_template
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
logging.basicConfig(level=logging.INFO)

GOOGLE_API_KEY = os.getenv("GEMINI_API_KEY")
if GOOGLE_API_KEY:
    genai.configure(api_key=GOOGLE_API_KEY)
else:
    app.logger.warning("GEMINI_API_KEY is not set.")

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "").strip()

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")

SCRAPE_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}


def scrape_url(url):
    try:
        response = requests.get(url, headers=SCRAPE_HEADERS, timeout=10)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")

        title = soup.title.string if soup.title else ""
        meta_desc = ""
        desc_tag = soup.find("meta", attrs={"name": "description"})
        if desc_tag and desc_tag.get("content"):
            meta_desc = desc_tag["content"]

        h1s = [h1.get_text(strip=True) for h1 in soup.find_all("h1")]
        h2s = [h2.get_text(strip=True) for h2 in soup.find_all("h2")]

        paragraphs = [p.get_text(strip=True) for p in soup.find_all("p") if len(p.get_text(strip=True)) > 20]
        main_text = " ".join(paragraphs)[:3000]

        return {
            "title": title,
            "description": meta_desc,
            "h1": h1s[:3],
            "h2": h2s[:5],
            "text": main_text
        }
    except Exception as e:
        app.logger.error(f"Error scraping {url}: {str(e)}")
        return {"error": str(e)}


def scrape_google_results(query, num_results=10):
    results = []
    try:
        search_url = f"https://www.google.com/search?q={quote_plus(query)}&num={num_results}"
        response = requests.get(search_url, headers=SCRAPE_HEADERS, timeout=10)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")

        for g in soup.select("div.g, div[data-sokoban-container]"):
            title_el = g.select_one("h3")
            link_el = g.select_one("a[href]")
            snippet_el = g.select_one("div[data-sncf], div.VwiC3b, span.aCOpRe")

            if title_el and link_el:
                href = link_el.get("href", "")
                if href.startswith("/url?q="):
                    href = href.split("/url?q=")[1].split("&")[0]
                results.append({
                    "title": title_el.get_text(strip=True),
                    "url": href,
                    "snippet": snippet_el.get_text(strip=True) if snippet_el else ""
                })
            if len(results) >= num_results:
                break
    except Exception as e:
        app.logger.error(f"Error scraping Google: {str(e)}")
    return results


def call_gemini_json(prompt, max_tokens=8192):
    model = genai.GenerativeModel("gemini-2.5-flash", generation_config={
        "response_mime_type": "application/json",
        "max_output_tokens": max_tokens
    })
    response = model.generate_content(prompt)
    raw_text = response.text.strip()
    if raw_text.startswith("```json"):
        raw_text = raw_text[7:]
    elif raw_text.startswith("```"):
        raw_text = raw_text[3:]
    if raw_text.endswith("```"):
        raw_text = raw_text[:-3]
    return json.loads(raw_text)


@app.route("/")
def index():
    return render_template("index.html", supabase_url=SUPABASE_URL, supabase_anon_key=SUPABASE_ANON_KEY)


@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html", supabase_url=SUPABASE_URL, supabase_anon_key=SUPABASE_ANON_KEY)


@app.route("/api/generate", methods=["POST"])
def generate_titles():
    data = request.json
    url = data.get("url")
    tone = data.get("tone", "Default / Highly Engaging")
    language = data.get("language", "English")

    if not url:
        return jsonify({"error": "URL is required"}), 400
    if not GOOGLE_API_KEY:
        return jsonify({"error": "GEMINI_API_KEY is not configured on the server."}), 500

    scraped_data = scrape_url(url)
    if scraped_data and "error" in scraped_data:
        return jsonify({"error": f"Failed to fetch the URL: {scraped_data['error']}"}), 400
    if not scraped_data:
        return jsonify({"error": f"Failed to fetch or parse the URL: {url}"}), 400

    language_instruction = f"IMPORTANT: ALL titles and meta descriptions MUST be written in {language}." if language != "English" else ""

    prompt = f"""
    You are an expert SEO specialist and copywriter. Analyze the following webpage content extracted from the URL ({url}):

    Current Title: {scraped_data['title']}
    Meta Description: {scraped_data['description']}
    H1 Tags: {', '.join(scraped_data['h1'])}
    H2 Tags: {', '.join(scraped_data['h2'])}
    Content Snippet: {scraped_data['text']}

    Tone of Voice Constraint: {tone}
    {language_instruction}

    Generate exactly 15 titles AND matching meta descriptions (under 155 chars) for each category:
    1. SEO: Keyword-rich, click-worthy titles for Google Search (under 60 chars).
    2. AEO: Question-based titles for voice search and featured snippets.
    3. GEO: Authoritative titles for AI citations (ChatGPT, Google SGE).
    4. pSEO: Specific long-tail titles with realistic modifiers (no templates like [Year]).

    For EVERY title object, include ALL of these fields:
    - "title": the title string
    - "description": meta description string
    - "ctr_score": integer 0-100, predicted click-through rate potential
    - "emotional_score": integer 0-100, emotional appeal strength
    - "keyword_score": integer 0-100, keyword relevance quality
    - "predicted_ctr_range": string like "2.1%-3.5%", realistic predicted CTR range for this title on Google page 1
    - "recommended": boolean, set true for ONLY the single best title in each category (highest overall quality)
    - "intent": one of "informational", "transactional", "navigational", or "commercial"
    - "freshness_score": integer 0-100, how timely/evergreen the title is (100=perfectly evergreen, low=contains dated references or outdated patterns)
    - "freshness_note": brief 5-10 word explanation of the freshness rating

    Return valid JSON:
    {{
        "current_page_title": "{scraped_data['title']}",
        "current_meta_description": "{scraped_data['description']}",
        "seo_titles": [ {{"title":"...","description":"...","ctr_score":0,"emotional_score":0,"keyword_score":0,"predicted_ctr_range":"...","recommended":false,"intent":"...","freshness_score":0,"freshness_note":"..."}} ],
        "aeo_titles": [ ... ],
        "geo_titles": [ ... ],
        "pseo_titles": [ ... ]
    }}
    IMPORTANT: Exactly 15 objects per section. Properly escape double quotes.
    """

    try:
        titles_json = call_gemini_json(prompt)
        # Include scraped page metadata for trend tracking
        titles_json["_page_meta"] = {
            "current_title": scraped_data["title"],
            "current_description": scraped_data["description"],
            "h1": scraped_data["h1"]
        }
        return jsonify(titles_json)
    except json.JSONDecodeError:
        return jsonify({"error": "The AI generated malformed content. Please try again!"}), 500
    except Exception as e:
        app.logger.error(f"Error calling Gemini: {str(e)}")
        return jsonify({"error": "Failed to communicate with the AI engine."}), 500


@app.route("/api/competitors", methods=["POST"])
def competitor_analysis():
    data = request.json
    url = data.get("url")

    if not url:
        return jsonify({"error": "URL is required"}), 400

    scraped_data = scrape_url(url)
    if scraped_data and "error" in scraped_data:
        return jsonify({"error": f"Failed to fetch the URL: {scraped_data['error']}"}), 400

    query_parts = []
    if scraped_data.get("title"):
        query_parts.append(scraped_data["title"])
    if scraped_data.get("h1"):
        query_parts.extend(scraped_data["h1"][:2])

    query = " ".join(query_parts)[:120] if query_parts else url
    competitors = scrape_google_results(query)

    input_domain = urlparse(url).netloc
    competitors = [c for c in competitors if input_domain not in c.get("url", "")]

    return jsonify({
        "query": query,
        "competitors": competitors[:10]
    })


@app.route("/api/serp-gap", methods=["POST"])
def serp_gap_analysis():
    data = request.json
    generated_titles = data.get("generated_titles", [])
    competitor_titles = data.get("competitor_titles", [])
    current_title = data.get("current_title", "")

    if not generated_titles or not competitor_titles:
        return jsonify({"error": "Both generated and competitor titles are required."}), 400

    if not GOOGLE_API_KEY:
        return jsonify({"error": "GEMINI_API_KEY is not configured."}), 500

    prompt = f"""
    You are an expert SEO analyst. Compare these titles and provide a SERP gap analysis.

    CURRENT PAGE TITLE: {current_title}

    YOUR GENERATED TITLES:
    {json.dumps(generated_titles[:10], indent=2)}

    TOP COMPETITOR TITLES (from Google page 1):
    {json.dumps(competitor_titles[:10], indent=2)}

    Analyze and return JSON with:
    {{
        "missing_keywords": ["keyword1", "keyword2", ...],
        "missing_emotional_triggers": ["trigger1", "trigger2", ...],
        "competitor_patterns": ["pattern description 1", "pattern description 2", ...],
        "strengths": ["what your titles do well vs competitors"],
        "recommendations": ["actionable recommendation 1", "actionable recommendation 2", ...],
        "overall_gap_score": 0-100 (100 = no gaps, perfectly competitive)
    }}

    Be specific. Reference actual keywords and patterns from the titles above.
    Return 3-6 items per array.
    """

    try:
        result = call_gemini_json(prompt)
        return jsonify(result)
    except Exception as e:
        app.logger.error(f"SERP gap error: {str(e)}")
        return jsonify({"error": "Failed to analyze SERP gaps."}), 500


@app.route("/api/generate-article", methods=["POST"])
def generate_single_article():
    """Generate a single article - called multiple times from frontend."""
    data = request.json
    topic = data.get("topic", "").strip()
    angle = data.get("angle", "").strip()
    article_num = data.get("article_num", 1)
    language = data.get("language", "English")

    if not topic:
        return jsonify({"error": "A topic is required."}), 400
    if not ANTHROPIC_API_KEY:
        return jsonify({"error": "ANTHROPIC_API_KEY is not configured on the server."}), 500

    language_instruction = f"Write the article in {language}." if language != "English" else ""

    prompt = f"""Write one high-quality, Google-rankable article.

Topic: {topic}
Angle: {angle}
{language_instruction}

Requirements: 600-800 words, informative, optimized for SEO/AEO/GEO/E-E-A-T.

FORMATTING RULES:
- Do NOT use any markdown. No ##, ###, **, *, or any markdown syntax.
- Use plain text only.
- Separate sections with a blank line.
- Use section titles as plain text on their own line (no special formatting).
- Use simple dashes (-) for lists.

TITLE RULES:
- The title must be highly engaging, click-worthy, and emotionally compelling.
- Use power words, numbers, or curiosity hooks.
- Examples of good titles: "Why 73% of Companies Are Switching to X", "The Hidden Truth About X Nobody Talks About", "X Is Changing Forever — Here's What You Need to Know"

Return ONLY valid JSON:
{{
    "title": "Engaging click-worthy title under 60 chars",
    "meta_description": "under 155 chars",
    "target_keywords": ["kw1", "kw2", "kw3"],
    "search_intent": "informational",
    "content": "Full article in plain text, no markdown",
    "word_count": 700,
    "eeat_signals": "Brief E-E-A-T note"
}}"""

    try:
        api_response = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": ANTHROPIC_API_KEY,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json={
                "model": "claude-haiku-4-5-20251001",
                "max_tokens": 4096,
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=30,
        )
        api_response.raise_for_status()
        resp_data = api_response.json()
        raw_text = resp_data["content"][0]["text"].strip()
        if raw_text.startswith("```json"):
            raw_text = raw_text[7:]
        elif raw_text.startswith("```"):
            raw_text = raw_text[3:]
        if raw_text.endswith("```"):
            raw_text = raw_text[:-3]
        result = json.loads(raw_text.strip())
        return jsonify(result)
    except json.JSONDecodeError as e:
        app.logger.error(f"JSON decode error for article {article_num}: {str(e)}")
        return jsonify({"error": "Malformed AI response. Retry."}), 500
    except Exception as e:
        app.logger.error(f"Error generating article {article_num}: {str(e)}")
        return jsonify({"error": f"Failed: {str(e)}"}), 500


@app.route("/api/generate-angles", methods=["POST"])
def generate_angles():
    """Generate article angles for a topic."""
    data = request.json
    topic = data.get("topic", "").strip()

    if not topic:
        return jsonify({"error": "A topic is required."}), 400
    if not GOOGLE_API_KEY:
        return jsonify({"error": "GEMINI_API_KEY is not configured."}), 500

    prompt = f"""Suggest 4 unique article angles for: {topic}
Each angle should be a specific, different subtopic that makes a standalone article.
Return JSON: {{"angles": ["angle 1", "angle 2", "angle 3", "angle 4"]}}"""

    try:
        result = call_gemini_json(prompt)
        return jsonify(result)
    except Exception as e:
        # Fallback angles
        return jsonify({"angles": [
            f"Complete overview and fundamentals of {topic}",
            f"Key trends and market developments in {topic}",
            f"Best practices and strategies for {topic}",
            f"Future outlook and predictions for {topic}",
        ]})


if __name__ == "__main__":
    app.run(debug=True, port=5001)
