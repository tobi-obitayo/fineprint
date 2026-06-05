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

// ── Overlay / preferences ─────────────────────────────────────

continueBtn.addEventListener('click', () => {
    const checked = [...document.querySelectorAll('input[name="todo"]:checked')];
    if (checked.length === 0) {
        alert('Select at least one preference before continuing.');
        return;
    }
    userChoices = checked.map(cb => cb.value);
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
            body: JSON.stringify({ choices: userChoices, policy })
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

function showResults(violations) {
    const policy = policyInput.value;

    // Build highlighted policy
    highlightedPolicy.innerHTML = buildHighlightedPolicy(policy, violations);

    // Clicking a highlight spotlights the matching card; clicking it again unpins
    highlightedPolicy.querySelectorAll('mark[data-idx]').forEach(mark => {
        mark.addEventListener('click', () => {
            const card = document.getElementById(`vc-${mark.dataset.idx}`);
            if (!card) return;
            if (card.classList.contains('focused')) {
                unfocusAll();
            } else {
                focusCard(card);
                card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    });

    // Badge
    const count = violations.length;
    violationBadge.textContent = count === 0
        ? 'No violations found'
        : `${count} violation${count !== 1 ? 's' : ''} found`;

    // Render cards
    geminiOutput.innerHTML = count === 0
        ? '<p class="no-violations">No violations found matching your selected requirements.</p>'
        : violations.map((v, i) => `
            <div class="violation-card" id="vc-${i}">
                <p class="violation-reason">${escapeHtml(v.explanation)}</p>
                <span class="violation-label">${escapeHtml(v.label)}</span>
                ${buildClause(v.quote)}
            </div>
        `).join('');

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

// Short quotes show flat; long quotes collapse behind a 9-word preview
function buildClause(quote) {
    if (quote.length <= 140) {
        return `<blockquote class="violation-quote">${escapeHtml(quote)}</blockquote>`;
    }
    const preview = quote.trim().split(/\s+/).slice(0, 9).join(' ') + '…';
    return `<details class="violation-clause">
        <summary>${escapeHtml(preview)}</summary>
        <blockquote class="violation-quote">${escapeHtml(quote)}</blockquote>
    </details>`;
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

    document.querySelectorAll('input[name="todo"]').forEach(cb => {
        cb.checked = cb.defaultChecked;
    });

    highlightView.classList.add('hidden');
    textareaView.classList.remove('hidden');
    resultsView.classList.add('hidden');
    resultsPlaceholder.classList.remove('hidden');

    app.classList.add('hidden');
    overlay.classList.remove('hidden');
});
