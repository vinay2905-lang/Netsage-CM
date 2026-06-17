# AI Hallucination Detector

This project provides a Chrome/Brave extension that adds a "Verify claims" button to **DeepSeek, ChatGPT, and Gemini** messages. It identifies factual claims, searches the web for verification, and uses a Judge Model (Gemini) to detect hallucinations.

## Features

- **Multi-Platform Support**: Works on `chat.deepseek.com`, `chatgpt.com`, and `gemini.google.com`.
- **Intelligent Fallback**: If web search fails or is blocked, the Judge Model evaluates claims based on its extensive internal knowledge.
- **Visual Feedback**: Buttons turn Green (Accurate), Red (Hallucinated), or Blue (Mixed) with detailed tooltip explanations.
- **Ollama Support**: Use local models for unlimited, private validation.

## Configuration

You can customize the backend behavior using environment variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `GEMINI_API_KEY` | Your Google Gemini API Key | Required for cloud mode |
| `OLLAMA_HOST` | The URL of your Ollama server | `http://localhost:11434` |

## 1. Setting up the Backend

1. Navigate to the `backend` directory.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Set your Gemini API Key as an environment variable (the backend uses `gemini-2.5-flash` to evaluate claims and extract search queries):
   ```bash
   export GEMINI_API_KEY="your_api_key_here"
   ```
4. Run the FastAPI server:
   ```bash
   python app.py
   # Or using uvicorn:
   # uvicorn app:app --host 0.0.0.0 --port 8000
   ```

## 2. Setting up the Extension

1. Open Chrome or Brave and go to `chrome://extensions/` (or `brave://extensions/`).
2. Enable **Developer mode** in the top right corner.
3. Click **Load unpacked**.
4. Select the `extension` folder in this repository.
5. The extension is now active. Go to `chat.deepseek.com`, and you should see a "Validate output" button next to the AI's responses!

## How it works

1. The Extension sends the message text to the local Backend.
2. The Backend uses the Gemini API to extract key factual claims and corresponding search queries.
3. Python `requests` and `BeautifulSoup` search DuckDuckGo Lite and scrape the text from the resulting URLs.
4. The Backend asks the Gemini Judge Model to compare the scraped facts with the original DeepSeek output.
5. A verdict (`Valid`, `Hallucinated`, `Mixed`) is returned and the UI is updated visually, including a tooltip with a detailed explanation.
