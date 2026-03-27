import os
import json
import logging
import requests
from bs4 import BeautifulSoup
from flask import Flask, request, jsonify, render_template
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

# Configure logging
logging.basicConfig(level=logging.INFO)

# Load Gemini API Key
GOOGLE_API_KEY = os.getenv("GEMINI_API_KEY")
if GOOGLE_API_KEY:
    genai.configure(api_key=GOOGLE_API_KEY)
else:
    app.logger.warning("GEMINI_API_KEY is not set. Generating titles will fail.")

def scrape_url(url):
    """Fetches and extracts key content from the URL for the LLM."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
    }
    try:
        response = requests.get(url, headers=headers, timeout=10)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
        
        # Extract metadata
        title = soup.title.string if soup.title else ""
        meta_desc = ""
        desc_tag = soup.find("meta", attrs={"name": "description"})
        if desc_tag and desc_tag.get("content"):
            meta_desc = desc_tag["content"]
            
        # Extract headers
        h1s = [h1.get_text(strip=True) for h1 in soup.find_all("h1")]
        h2s = [h2.get_text(strip=True) for h2 in soup.find_all("h2")]
        
        # Extract paragraph text (limit to roughly 3000 chars to save tokens)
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

@app.route("/")
def index():
    return render_template("index.html")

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

    # Construct the Prompt
    language_instruction = f"IMPORTANT: ALL titles and meta descriptions MUST be written in {language}." if language != "English" else ""

    prompt = f"""
    You are an expert SEO specialist and copywriter. Analyze the following webpage content extracted from the URL ({url}):

    Current Title: {scraped_data['title']}
    Meta Description: {scraped_data['description']}
    H1 Tags: {', '.join(scraped_data['h1'])}
    H2 Tags: {', '.join(scraped_data['h2'])}
    Content Snippet: {scraped_data['text']}

    Tone of Voice Constraint: Ensure ALL generated titles and meta descriptions strictly adhere to the following tone: {tone}.
    {language_instruction}

    Based on this content, generate exactly 15 high-impact titles AND matching highly converting meta descriptions (strictly under 155 characters) designed specifically for each of the following categories:
    1. SEO (Search Engine Optimization): Traditional keyword-rich, click-worthy titles for Google Search (under 60 chars).
    2. AEO (Answer Engine Optimization): Question-based titles optimized for voice search and featured snippets (e.g., "What is...", "How to...").
    3. GEO (Generative Engine Optimization): Titles designed to be cited by AI Overviews like ChatGPT or Google SGE (authoritative, comprehensive, summary-focused).
    4. Programmatic SEO (pSEO): Generate actual, fully-written, ready-to-publish titles targeting highly specific long-tail variations related to this topic. Do NOT return templates like [Year] or [Location]; instead, insert highly realistic and diverse modifiers (specific sub-niches, dates, audiences, distinct uses) based on the context.

    Return the response as a valid JSON object strictly matching this format. Your output MUST be an array of objects containing 'title' and 'description' keys. IMPORTANT: You must properly escape any double quotes inside your text strings (e.g., \\") to ensure the JSON is valid.
    {{
        "seo_titles": [
            {{"title": "Title 1", "description": "Meta description 1..."}},
            {{"title": "Title 2", "description": "Meta description 2..."}}
        ],
        "aeo_titles": [ {{"title": "...", "description": "..."}} ],
        "geo_titles": [ {{"title": "...", "description": "..."}} ],
        "pseo_titles": [ {{"title": "...", "description": "..."}} ]
    }}
    IMPORTANT: Ensure every single section has exactly 15 objects.
    """
    
    try:
        model = genai.GenerativeModel("gemini-2.5-flash", generation_config={"response_mime_type": "application/json"})
        response = model.generate_content(prompt)
        
        # Clean potential markdown formatting from the response
        raw_text = response.text.strip()
        if raw_text.startswith("```json"):
            raw_text = raw_text[7:]
        elif raw_text.startswith("```"):
            raw_text = raw_text[3:]
        if raw_text.endswith("```"):
            raw_text = raw_text[:-3]
        
        # Parse output securely
        try:
            titles_json = json.loads(raw_text)
            return jsonify(titles_json)
        except json.JSONDecodeError as json_err:
            app.logger.error(f"JSON Decode Error: {str(json_err)}\nRaw Text: {raw_text}")
            return jsonify({"error": "The AI generated malformed content. Please try clicking generate again!"}), 500
            
    except Exception as e:
        app.logger.error(f"Error calling Gemini: {str(e)}")
        return jsonify({"error": "Failed to communicate with the AI engine."}), 500

if __name__ == "__main__":
    app.run(debug=True, port=5001)
