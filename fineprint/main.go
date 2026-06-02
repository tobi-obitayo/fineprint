package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
)

type RequestBody struct {
	Choices []string `json:"choices"`
    Policy  string   `json:"policy"`
}

// One message inside a Gemini request
// { "parts": [...] }
type Content struct {
	Parts []Part `json:"parts"`
}

// The text inside a message
// { "text": "the user's message" }
type Part struct {
	Text string `json:"text"`
}

// The full thing YOUR server sends to GEMINI
// { "contents": [...] }
type GeminiRequest struct {
	Contents []Content `json:"contents"`
}

// The text inside Gemini's response
type ResponsePart struct {
	Text string `json:"text"`
}

// The content block inside each candidate
type ResponseContent struct {
	Parts []ResponsePart `json:"parts"`
}

// One candidate answer from Gemini
type Candidate struct {
	Content ResponseContent `json:"content"`
}

// The full response GEMINI sends back to YOUR server
// { "candidates": [...] }
type GeminiResponse struct {
	Candidates []Candidate `json:"candidates"`
}

func main() {
	fs := http.FileServer(http.Dir("static"))
	http.Handle("/", fs)

	fmt.Println("Serving files from:", "static")
	fmt.Println("Server at http://localhost:8080")
	http.HandleFunc("/ask", handleRequest)
	http.ListenAndServe(":8080", nil)
	// http.HandleFunc("/", HelloServer)
	// http.ListenAndServe(":8080", nil)
}

func HelloServer(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintf(w, "Hello, %s!", r.URL.Path[1:])
}

func handleRequest(w http.ResponseWriter, r *http.Request) {
	var body RequestBody

	err := json.NewDecoder(r.Body).Decode(&body)
	if err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}
	defer r.Body.Close()

	fmt.Println("Choices received:", body.Choices)
    fmt.Println("Policy received:", body.Policy)

    result, err := callGemini(body.Choices, body.Policy)

  if err != nil {
    http.Error(w, "Gemini call failed", http.StatusInternalServerError)
    return
  } 
  
  w.Header().Set("Content-Type", "application/json") 
  json.NewEncoder(w).Encode(map[string]string{"result": result})

}

func callGemini(choices []string, policy string) (string, error) {
	prompt := fmt.Sprintf(`
You are a privacy policy analyst.

The user has these privacy requirements. These are things they REQUIRE or things they REFUSE to allow:
- %s

Here is the privacy policy:
%s

Find every part of this policy that violates the user's requirements. A violation means the policy either:
- Allows something the user refuses to allow
- Does NOT provide something the user requires

For each violation output exactly:
❌ "[exact quote from policy]"
VIOLATES: [which user requirement this breaks]
WHY: [one sentence explanation]

Do not summarize. If no violations then optput the defintion of contradictions
`, strings.Join(choices, "\n- "), policy)
	reqBody := GeminiRequest{
		Contents: []Content{
			{Parts: []Part{{Text: prompt}}},
		},
	}
	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	apiKey := os.Getenv("GEMINI_API_KEY")
	url := "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey
	req, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBytes))
	if err != nil {
		return "", err

	}

	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

    var geminiResp GeminiResponse
    if err := json.NewDecoder(resp.Body).Decode(&geminiResp); err != nil {
        return "", fmt.Errorf("failed to decode Gemini response: %w", err)
    }

    return geminiResp.Candidates[0].Content.Parts[0].Text, nil
}
