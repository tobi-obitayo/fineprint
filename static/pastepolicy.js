const analyzeBtn = document.querySelector('#analyze');

analyzeBtn.addEventListener('click', () => {
    sendData();
    sendMessage().catch(err => console.error("sendMessage failed:", err));;

})

async function sendMessage() {

            const policy = document.getElementById("large-text").value
            const choices = JSON.parse(localStorage.getItem("userChoices") || "[]")


            if (choices.length === 0 || policy.trim() === "") {
                alert("Please go through the checklist first and paste a policy.");
             return;
            }
            const response = await fetch("http://localhost:8080/ask", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({choices: choices, policy: policy})
            })

            const data = await response.json()
            localStorage.setItem("sharedGeminiResponse", data.result);
            window.location.href = '/result.html';
}

async function sendData() {
    const textareaValue = document.getElementById("large-text").value
        localStorage.setItem("sharedText", textareaValue);

}
