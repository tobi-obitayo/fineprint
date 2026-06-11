lucide.createIcons();

// ── State ────────────────────────────────────────────────────
let userChoices = [];

// ── Element refs ──────────────────────────────────────────────
const overlay            = document.getElementById('overlay');
const app                = document.getElementById('app');
const continueBtn        = document.getElementById('continue-btn');
const analyzeBtn         = document.getElementById('analyze-btn');
const resetBtn           = document.getElementById('reset-btn');
const settingsBtn        = document.getElementById('settings-btn');
const policyInput        = document.getElementById('policy-input');
const textareaView       = document.getElementById('textarea-view');
const highlightView      = document.getElementById('highlight-view');
const resultsPlaceholder = document.getElementById('results-placeholder');
const resultsView        = document.getElementById('results-view');
const highlightedPolicy  = document.getElementById('highlighted-policy');
const geminiOutput       = document.getElementById('gemini-output');
const violationBadge     = document.getElementById('violation-badge');
const progressBar        = document.getElementById('progress-bar');

// ── Progress bar ──────────────────────────────────────────────

function startProgress() {
    progressBar.className = '';
    progressBar.getBoundingClientRect();
    progressBar.className = 'loading';
}

function finishProgress() {
    progressBar.className = 'done';
    setTimeout(() => { progressBar.className = 'fade'; }, 300);
    setTimeout(() => { progressBar.className = ''; }, 900);
}

// ── Spotlight helpers ─────────────────────────────────────────

function focusCard(card) {
    geminiOutput.querySelectorAll('.violation-card.focused').forEach(c => c.classList.remove('focused'));
    card.classList.add('focused');
    geminiOutput.classList.add('has-focus');
}

function unfocusAll() {
    geminiOutput.querySelectorAll('.violation-card.focused').forEach(c => c.classList.remove('focused'));
    geminiOutput.classList.remove('has-focus');
}

function focusHighlight(idx) {
    highlightedPolicy.querySelectorAll('mark').forEach(m => m.classList.remove('active'));
    highlightedPolicy.querySelectorAll(`mark[data-idx="${idx}"]`).forEach(m => m.classList.add('active'));
}

function clearHighlightFocus() {
    highlightedPolicy.querySelectorAll('mark').forEach(m => m.classList.remove('active'));
}

// ── Overlay / preferences ─────────────────────────────────────

function updateContinueBtn() {
    const anyChecked = document.querySelectorAll('input[name="todo"]:checked').length > 0;
    continueBtn.disabled = !anyChecked;
}

document.querySelectorAll('input[name="todo"]').forEach(cb => {
    cb.addEventListener('change', updateContinueBtn);
});

continueBtn.addEventListener('click', () => {
    const checked = [...document.querySelectorAll('input[name="todo"]:checked')];
    userChoices = checked.map(cb => ({ value: cb.value, label: cb.labels[0].textContent.trim() }));
    overlay.classList.add('hidden');
    app.classList.remove('hidden');
});

settingsBtn.addEventListener('click', () => {
    overlay.classList.remove('hidden');
});

// ── Analyze ───────────────────────────────────────────────────

analyzeBtn.addEventListener('click', async () => {
    const policy = policyInput.value.trim();
    if (!policy) {
        alert('Paste a privacy policy first.');
        return;
    }

    analyzeBtn.disabled = true;
    analyzeBtn.textContent = 'Analyzing...';
    startProgress();

    try {
        const response = await fetch('/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ choices: userChoices.map(c => c.value), policy })
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Server returned ${response.status}: ${errText}`);
        }

        const data = await response.json();
        finishProgress();
        showResults(data.violations);
    } catch (err) {
        finishProgress();
        console.error(err);
        if (err instanceof TypeError) {
            alert('Cannot reach the server. Make sure the Go server is running on localhost:8080.');
        } else {
            alert(`Analysis failed — ${err.message}`);
        }
    } finally {
        analyzeBtn.disabled = false;
        analyzeBtn.textContent = 'Analyze Policy';
    }
});

// ── Show results ──────────────────────────────────────────────

const BADGE_PALETTE = [
    { bg: '#EBF1FF', text: '#2255CC' },
    { bg: '#FFF0EB', text: '#C4440A' },
    { bg: '#EDFAF3', text: '#1A7A45' },
    { bg: '#FDF3FF', text: '#7A22CC' },
    { bg: '#FFF8E1', text: '#A05C00' },
    { bg: '#E8F8FF', text: '#0A6A99' },
    { bg: '#FFF0F6', text: '#AA1155' },
    { bg: '#F0F0FF', text: '#3333AA' },
];

function badgeColorForPrinciple(principle) {
    let hash = 0;
    for (let i = 0; i < principle.length; i++) hash = (hash * 31 + principle.charCodeAt(i)) | 0;
    return BADGE_PALETTE[Math.abs(hash) % BADGE_PALETTE.length];
}

function principleToShortLabel(principle) {
    // Find the matching checkbox label from userChoices
    const match = userChoices.find(c => c.value === principle);
    if (match) return match.label;
    // Fallback: use the principle value truncated
    return principle.length > 40 ? principle.slice(0, 37) + '…' : principle;
}

function showResults(violations) {
    const policy = policyInput.value;

    // Build highlighted policy
    highlightedPolicy.innerHTML = buildHighlightedPolicy(policy, violations);

    // Clicking a highlight spotlights the matching card
    highlightedPolicy.querySelectorAll('mark[data-idx]').forEach(mark => {
        mark.addEventListener('click', () => {
            const card = document.getElementById(`vc-${mark.dataset.idx}`);
            if (!card) return;
            if (card.classList.contains('focused')) {
                unfocusAll();
                clearHighlightFocus();
            } else {
                focusCard(card);
                focusHighlight(mark.dataset.idx);
                card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    });

    // Badge
    const count = violations.length;
    violationBadge.textContent = count === 0
        ? 'No violations found'
        : `${count} violation${count !== 1 ? 's' : ''} found`;

    // Render 3-layer cards
    geminiOutput.innerHTML = count === 0
        ? '<p class="no-violations">No violations found matching your selected requirements.</p>'
        : violations.map((v, i) => {
            const label = principleToShortLabel(v.principle);
            const color = badgeColorForPrinciple(v.principle);
            return `
            <div class="violation-card" id="vc-${i}" data-idx="${i}">
                <span class="violation-badge" style="background:${color.bg};color:${color.text}">${escapeHtml(label)}</span>
                <p class="violation-headline">${escapeHtml(v.headline)}</p>
                <p class="violation-explanation">${escapeHtml(v.explanation)}</p>
                <details class="violation-quote-details">
                    <summary>Show exact quote</summary>
                    <blockquote class="violation-quote">${escapeHtml(v.quote)}</blockquote>
                </details>
            </div>`;
        }).join('');

    // Wire card clicks to spotlight highlight
    geminiOutput.querySelectorAll('.violation-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (e.target.closest('details') || e.target.tagName === 'SUMMARY') return;
            const idx = card.dataset.idx;
            if (card.classList.contains('focused')) {
                unfocusAll();
                clearHighlightFocus();
            } else {
                focusCard(card);
                focusHighlight(idx);
                const mark = highlightedPolicy.querySelector(`mark[data-idx="${idx}"]`);
                if (mark) mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
    });

    // Swap panels
    textareaView.classList.add('hidden');
    highlightView.classList.remove('hidden');
    resultsPlaceholder.classList.add('hidden');
    resultsView.classList.remove('hidden');
}

// ── Helpers ───────────────────────────────────────────────────

function buildHighlightedPolicy(policy, violations) {
    const intervals = [];
    violations.forEach((v, i) => {
        let pos = 0;
        while (true) {
            const idx = policy.indexOf(v.quote, pos);
            if (idx === -1) break;
            intervals.push({ start: idx, end: idx + v.quote.length, index: i });
            pos = idx + 1;
        }
    });
    intervals.sort((a, b) => a.start - b.start);

    let html = '';
    let cursor = 0;
    for (const seg of intervals) {
        if (seg.start < cursor) continue;
        html += escapeHtml(policy.slice(cursor, seg.start));
        html += `<mark data-idx="${seg.index}">${escapeHtml(policy.slice(seg.start, seg.end))}</mark>`;
        cursor = seg.end;
    }
    html += escapeHtml(policy.slice(cursor));
    return html;
}


function escapeHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ── Reset ─────────────────────────────────────────────────────

resetBtn.addEventListener('click', () => {
    policyInput.value = '';
    highlightedPolicy.innerHTML = '';
    geminiOutput.innerHTML = '';
    violationBadge.textContent = '';
    userChoices = [];
    unfocusAll();
    clearHighlightFocus();

    document.querySelectorAll('input[name="todo"]').forEach(cb => {
        cb.checked = false;
    });
    updateContinueBtn();

    highlightView.classList.add('hidden');
    textareaView.classList.remove('hidden');
    resultsView.classList.add('hidden');
    resultsPlaceholder.classList.remove('hidden');

    app.classList.add('hidden');
    overlay.classList.remove('hidden');
});
