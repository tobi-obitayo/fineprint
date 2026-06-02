# FinePrint — AI Privacy Policy Analyzer

FinePrint is a web app that lets you check a privacy policy against your personal privacy requirements. Paste any privacy policy, select what matters to you, and get an AI-powered breakdown of every clause that violates your preferences.

## How It Works

1. **Pick your requirements** — Choose from a checklist (e.g. "I don't want my conversations used to train AI", "I want the ability to opt out").
2. **Paste the policy** — Drop any privacy policy text into the text area.
3. **Get results** — Google Gemini reads the policy and flags every violation with the exact quote, which requirement it breaks, and why.

## Tech Stack

- **Backend:** Go (`net/http`) — serves static files and proxies requests to the Gemini API
- **Frontend:** Vanilla HTML, CSS, JavaScript
- **AI:** Google Gemini 2.5 Flash (`gemini-2.5-flash`)

## Project Structure

```
GO/
├── fineprint/
│   ├── main.go       # Go server + Gemini API integration
│   └── go.mod
└── static/
    ├── index.html    # Step 1: preference checklist
    ├── index.js
    ├── index.css
    ├── pastepolicy.html  # Step 2: paste the policy
    ├── pastepolicy.js
    ├── result.html   # Step 3: violation results
    └── result.js
```

## Setup

### Prerequisites

- [Go](https://golang.org/dl/) 1.21+
- A [Google Gemini API key](https://aistudio.google.com/app/apikey)

### Run Locally

```powershell
# Set your API key
$env:GEMINI_API_KEY = "your_api_key_here"

# Run the server
cd fineprint
go run main.go
```

Then open [http://localhost:8080](http://localhost:8080) in your browser.

## Environment Variables

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Your Google Gemini API key (required) |

> Never commit your API key. Add a `.env` file to `.gitignore` and set the variable in your shell or deployment environment.
