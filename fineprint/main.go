package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
)

type RequestBody struct {
	Choices []string `json:"choices"`
	Policy  string   `json:"policy"`
}

type Content struct {
	Parts []Part `json:"parts"`
}

type Part struct {
	Text string `json:"text"`
}

type SchemaProp struct {
	Type string `json:"type"`
}

type SchemaItem struct {
	Type       string                `json:"type"`
	Properties map[string]SchemaProp `json:"properties"`
	Required   []string              `json:"required"`
}

type ResponseSchema struct {
	Type  string     `json:"type"`
	Items SchemaItem `json:"items"`
}

type GenerationConfig struct {
	Temperature      float64        `json:"temperature"`
	ResponseMimeType string         `json:"responseMimeType"`
	ResponseSchema   ResponseSchema `json:"responseSchema"`
}

type GeminiRequest struct {
	Contents         []Content        `json:"contents"`
	GenerationConfig GenerationConfig `json:"generationConfig"`
}

type ResponsePart struct {
	Text string `json:"text"`
}

type ResponseContent struct {
	Parts []ResponsePart `json:"parts"`
}

type Candidate struct {
	Content ResponseContent `json:"content"`
}

type GeminiResponse struct {
	Candidates []Candidate `json:"candidates"`
}

type Violation struct {
	Principle   string `json:"principle"`
	Headline    string `json:"headline"`
	Explanation string `json:"explanation"`
	Quote       string `json:"quote"`
}

func main() {
	fs := http.FileServer(http.Dir("static"))
	http.Handle("/", fs)
	fmt.Println("Server at http://localhost:8080")
	http.HandleFunc("/ask", handleRequest)
	http.ListenAndServe(":8080", nil)
}

func handleRequest(w http.ResponseWriter, r *http.Request) {
	var body RequestBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}
	defer r.Body.Close()

	violations, err := callGemini(body.Choices, body.Policy)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"violations": violations})
}

func callGemini(choices []string, policy string) ([]Violation, error) {
	prompt := fmt.Sprintf(`You are a privacy policy auditor helping everyday people understand their rights. Your sole task is to identify clauses in the policy that directly violate the user's stated requirements.

User requirements:
- %s

Policy to audit:
%s

Instructions:
- Examine each clause only against the requirements listed above.
- A violation exists when a clause explicitly permits something the person refuses, or explicitly withholds a right they require.
- Do NOT describe, summarize, or explain the policy in general.
- Do NOT infer violations that are not directly and explicitly stated in the policy text.
- For the "principle" field: copy the exact requirement text from the user's requirements list above that this clause violates.
- For the "headline" field: one sentence stating the real-world consequence in plain English, from the person's perspective. Focus on what this means in practice, not the legal finding. No jargon. Example: "This company can share your listening history with advertisers without asking you first."
- For the "explanation" field: one follow-up sentence answering "so what does that mean for me?" in plain language. Example: "That means third parties can build a profile of your habits and target you with ads, even outside this app."
- For the "quote" field: copy the exact clause from the policy verbatim. Do not alter, shorten, or paraphrase it.
- If no violations are found, return an empty array.`, strings.Join(choices, "\n- "), policy)

	reqBody := GeminiRequest{
		Contents: []Content{
			{Parts: []Part{{Text: prompt}}},
		},
		GenerationConfig: GenerationConfig{
			Temperature:      0,
			ResponseMimeType: "application/json",
			ResponseSchema: ResponseSchema{
				Type: "ARRAY",
				Items: SchemaItem{
					Type: "OBJECT",
					Properties: map[string]SchemaProp{
						"principle":   {Type: "STRING"},
						"headline":    {Type: "STRING"},
						"explanation": {Type: "STRING"},
						"quote":       {Type: "STRING"},
					},
					Required: []string{"principle", "headline", "explanation", "quote"},
				},
			},
		},
	}

	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		return nil, err
	}

	apiKey := os.Getenv("GEMINI_API_KEY")
	url := "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey
	req, err := http.NewRequest("POST", url, bytes.NewBuffer(jsonBytes))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		errBody, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("Gemini API returned %d: %s", resp.StatusCode, string(errBody))
	}

	var geminiResp GeminiResponse
	if err := json.NewDecoder(resp.Body).Decode(&geminiResp); err != nil {
		return nil, fmt.Errorf("failed to decode Gemini response: %w", err)
	}

	if len(geminiResp.Candidates) == 0 || len(geminiResp.Candidates[0].Content.Parts) == 0 {
		return nil, fmt.Errorf("Gemini returned no candidates")
	}

	rawJSON := geminiResp.Candidates[0].Content.Parts[0].Text
	var violations []Violation
	if err := json.Unmarshal([]byte(rawJSON), &violations); err != nil {
		return nil, fmt.Errorf("failed to parse violation JSON: %w", err)
	}

	return violations, nil
}
