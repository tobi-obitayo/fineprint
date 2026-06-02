const resetBtn = document.querySelector('#reset');

resetBtn.addEventListener('click', () => {
    window.location.href = '/index.html';


})

window.onload = function () {
    policyAndGeminiText();
}
async function policyAndGeminiText() {
    // Retrieve the stored text from localStorage
    const savedText = localStorage.getItem("sharedText");

        const geminiText = localStorage.getItem("sharedGeminiResponse");


    let highlighted = savedText;

const pattern = /"([^"]+)"/g;
    const matches = geminiText.matchAll(pattern);

    for (const match of matches) {
      highlighted = highlighted.replace(match[1], `<mark>${match[1]}</mark>`);

}

    // Reference the target display element
    const labelElement = document.getElementById("textLabel");
    if (savedText) {
        // Assign the text value safely using textContent to prevent HTML injection
        labelElement.innerHTML = highlighted;
    } else {
        labelElement.innerHTML = "No text was submitted.";
    }


   

    // Reference the target display element
    const textGeminiElement = document.getElementById("output");

    if (geminiText) {
        // Assign the text value safely using textContent to prevent HTML injection
        textGeminiElement.textContent = geminiText;
    } else {
        textGeminiElement.textContent = "Failed AI Repsonse.";
    }
}
