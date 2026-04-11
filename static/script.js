document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("url-form");
    const input = document.getElementById("urls-input");
    const btn = document.getElementById("generate-btn");
    const errorMsg = document.getElementById("error-message");
    const resultsSection = document.getElementById("results-section");
    const downloadCsvBtn = document.getElementById("download-csv-btn");
    const downloadPdfBtn = document.getElementById("download-pdf-btn");
    const historySection = document.getElementById("history-section");
    const historyList = document.getElementById("history-list");
    const clearHistoryBtn = document.getElementById("clear-history-btn");
    const themeToggle = document.getElementById("theme-toggle");
    const progressSection = document.getElementById("progress-section");
    const progressBar = document.getElementById("progress-bar");
    const progressLabel = document.getElementById("progress-label");
    const progressPercent = document.getElementById("progress-percent");
    const progressDetail = document.getElementById("progress-detail");
    const competitorSection = document.getElementById("competitor-section");
    const competitorList = document.getElementById("competitor-list");
    const competitorQuery = document.getElementById("competitor-query");
    const competitorLoading = document.getElementById("competitor-loading");
    const gapSection = document.getElementById("gap-section");

    const articlesSection = document.getElementById("articles-section");
    const articlesGrid = document.getElementById("articles-grid");
    const articlesTopic = document.getElementById("articles-topic");
    const copyAllArticlesBtn = document.getElementById("copy-all-articles-btn");

    let globalCsvData = [];
    let lastGeneratedData = null;
    let lastCompetitorData = null;
    let currentMode = "titles";
    let lastArticlesData = null;

    // ── Supabase Init ──
    const sbUrl = document.querySelector('meta[name="supabase-url"]')?.content;
    const sbKey = document.querySelector('meta[name="supabase-anon-key"]')?.content;
    let supabase = null;
    let currentUser = null;

    if (sbUrl && sbKey && sbUrl !== "" && sbKey !== "") {
        supabase = window.supabase.createClient(sbUrl, sbKey);
        initAuth();
    } else {
        document.getElementById("auth-logged-out")?.classList.add("hidden");
        document.getElementById("auth-logged-in")?.classList.add("hidden");
    }

    async function initAuth() {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
            currentUser = session.user;
            showLoggedIn();
        } else {
            showLoggedOut();
        }

        supabase.auth.onAuthStateChange((event, session) => {
            if (session) {
                currentUser = session.user;
                showLoggedIn();
            } else {
                currentUser = null;
                showLoggedOut();
            }
        });
    }

    function showLoggedIn() {
        document.getElementById("auth-logged-out")?.classList.add("hidden");
        document.getElementById("auth-logged-in")?.classList.remove("hidden");
    }

    function showLoggedOut() {
        document.getElementById("auth-logged-out")?.classList.remove("hidden");
        document.getElementById("auth-logged-in")?.classList.add("hidden");
    }

    // ── Auth Modal ──
    const authModal = document.getElementById("auth-modal");
    const authForm = document.getElementById("auth-form");
    const authEmail = document.getElementById("auth-email");
    const authPassword = document.getElementById("auth-password");
    const authError = document.getElementById("auth-error");
    const modalTitle = document.getElementById("modal-title");
    const authSubmitText = document.getElementById("auth-submit-text");
    const modalSwitchText = document.getElementById("modal-switch-text");
    const modalSwitchLink = document.getElementById("modal-switch-link");
    let authMode = "login";

    document.getElementById("login-btn")?.addEventListener("click", () => {
        authMode = "login";
        modalTitle.textContent = "Log In";
        authSubmitText.textContent = "Log In";
        modalSwitchText.textContent = "Don't have an account?";
        modalSwitchLink.textContent = "Sign Up";
        authError.classList.add("hidden");
        authModal.classList.remove("hidden");
    });

    document.getElementById("signup-btn")?.addEventListener("click", () => {
        authMode = "signup";
        modalTitle.textContent = "Sign Up";
        authSubmitText.textContent = "Create Account";
        modalSwitchText.textContent = "Already have an account?";
        modalSwitchLink.textContent = "Log In";
        authError.classList.add("hidden");
        authModal.classList.remove("hidden");
    });

    document.getElementById("modal-close")?.addEventListener("click", () => authModal.classList.add("hidden"));
    authModal?.addEventListener("click", (e) => { if (e.target === authModal) authModal.classList.add("hidden"); });

    modalSwitchLink?.addEventListener("click", (e) => {
        e.preventDefault();
        authMode = authMode === "login" ? "signup" : "login";
        modalTitle.textContent = authMode === "login" ? "Log In" : "Sign Up";
        authSubmitText.textContent = authMode === "login" ? "Log In" : "Create Account";
        modalSwitchText.textContent = authMode === "login" ? "Don't have an account?" : "Already have an account?";
        modalSwitchLink.textContent = authMode === "login" ? "Sign Up" : "Log In";
        authError.classList.add("hidden");
    });

    authForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        authError.classList.add("hidden");
        const email = authEmail.value;
        const password = authPassword.value;

        try {
            let result;
            if (authMode === "signup") {
                result = await supabase.auth.signUp({ email, password });
            } else {
                result = await supabase.auth.signInWithPassword({ email, password });
            }

            if (result.error) throw result.error;

            authModal.classList.add("hidden");
            authForm.reset();

            if (authMode === "signup") {
                alert("Account created! Check your email to confirm, then log in.");
            }
        } catch (err) {
            authError.textContent = err.message || "Authentication failed.";
            authError.classList.remove("hidden");
        }
    });

    document.getElementById("logout-btn")?.addEventListener("click", async () => {
        if (supabase) await supabase.auth.signOut();
    });

    // ── Dark/Light Mode ──
    function applyTheme(theme) {
        document.documentElement.setAttribute("data-theme", theme);
        localStorage.setItem("theme", theme);
        const icon = themeToggle.querySelector("i");
        icon.className = theme === "light" ? "ph ph-sun" : "ph ph-moon";
    }
    applyTheme(localStorage.getItem("theme") || "dark");
    themeToggle.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "dark" ? "light" : "dark");
    });

    // ── Mode Toggle ──
    const modeToggle = document.querySelector(".mode-toggle");
    const modeBtns = document.querySelectorAll(".mode-btn");
    const inputIcon = document.getElementById("input-mode-icon");
    const toneWrapper = document.getElementById("tone-wrapper");

    modeBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            const mode = btn.dataset.mode;
            currentMode = mode;
            modeBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            modeToggle.setAttribute("data-active", mode);

            if (mode === "articles") {
                input.placeholder = "Enter a topic or title for article generation\ne.g. Healthcare Facilities Management Market Trends 2026";
                input.rows = 2;
                inputIcon.className = "ph ph-article input-icon";
                toneWrapper.style.display = "none";
                document.querySelector("#generate-btn .btn-text").textContent = "Generate 4 SEO Articles";
            } else {
                input.placeholder = "Enter URLs (one per line)\nhttps://example.com/page1\nhttps://example.com/page2";
                input.rows = 3;
                inputIcon.className = "ph ph-link input-icon";
                toneWrapper.style.display = "";
                document.querySelector("#generate-btn .btn-text").textContent = "Generate Titles & Meta Descriptions";
            }
        });
    });

    renderHistory();

    // ── Progress ──
    function showProgress(current, total, detail) {
        progressSection.classList.remove("hidden");
        const pct = Math.round((current / total) * 100);
        progressBar.style.width = pct + "%";
        progressLabel.textContent = `Processing ${current} of ${total} URLs`;
        progressPercent.textContent = pct + "%";
        progressDetail.textContent = detail || "Analyzing content and crafting optimal titles...";
    }
    function hideProgress() { progressSection.classList.add("hidden"); progressBar.style.width = "0%"; }

    // ── Form Submit ──
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        if (currentMode === "articles") {
            return handleArticleGeneration();
        }

        const rawUrls = input.value;
        const urls = rawUrls.split("\n").map(u => u.trim()).filter(u => u);
        if (urls.length === 0) return;

        const toneValue = document.getElementById("tone-select").value;
        const languageValue = document.getElementById("language-select").value;

        errorMsg.classList.add("hidden");
        resultsSection.classList.add("hidden");
        articlesSection.classList.add("hidden");
        competitorSection.classList.add("hidden");
        gapSection.classList.add("hidden");
        btn.disabled = true;

        ["seo-list", "aeo-list", "geo-list", "pseo-list"].forEach(id => document.getElementById(id).innerHTML = "");

        globalCsvData = [["URL", "Category", "Title", "Meta Description", "CTR Score", "Emotional", "Keyword", "Predicted CTR", "Intent", "Freshness"]];
        lastGeneratedData = { urls: [], tone: toneValue, language: languageValue, entries: [] };
        lastCompetitorData = null;

        let hasSuccess = false;
        showProgress(0, urls.length, "Starting...");

        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];
            showProgress(i, urls.length, `Scraping and generating titles for ${url}...`);
            btn.innerHTML = `<i class="ph ph-spinner-gap ph-spin"></i> <span class="btn-text">Processing ${i + 1} of ${urls.length}...</span>`;

            try {
                const response = await fetch("/api/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url, tone: toneValue, language: languageValue })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || `Error processing ${url}`);

                appendToList("seo-list", data.seo_titles, url, "SEO");
                appendToList("aeo-list", data.aeo_titles, url, "AEO");
                appendToList("geo-list", data.geo_titles, url, "GEO");
                appendToList("pseo-list", data.pseo_titles, url, "Programmatic SEO");
                hasSuccess = true;

                lastGeneratedData.urls.push(url);
                lastGeneratedData.entries.push({ url, data });

                saveToHistory(url, toneValue, languageValue, data);
                saveToSupabase(url, toneValue, languageValue, data);
                saveTitleSnapshot(url, data._page_meta);

            } catch (err) {
                const ul = document.getElementById("seo-list");
                const li = document.createElement("li");
                li.className = "title-item";
                li.innerHTML = `<div class="source-url" title="${url}">${escapeHtml(url)}</div><div class="title-text" style="color:#ef4444;">Failed to generate titles</div><div class="desc-text">${escapeHtml(err.message)}</div>`;
                ul.appendChild(li);
                hasSuccess = true;
            }
            showProgress(i + 1, urls.length, i + 1 === urls.length ? "Done!" : `Completed ${i + 1} of ${urls.length}...`);
        }

        setTimeout(hideProgress, 1500);
        if (hasSuccess) resultsSection.classList.remove("hidden");
        btn.disabled = false;
        btn.innerHTML = `<span class="btn-text">Generate Titles & Meta Descriptions</span><i class="ph ph-magic-wand"></i>`;
        renderHistory();

        if (urls.length > 0) fetchCompetitors(urls[0]);
    });

    // ── Save to Supabase ──
    async function saveToSupabase(url, tone, language, data) {
        if (!supabase || !currentUser) return;
        const totalTitles = (data.seo_titles?.length || 0) + (data.aeo_titles?.length || 0) + (data.geo_titles?.length || 0) + (data.pseo_titles?.length || 0);
        await supabase.from("generations").insert({
            user_id: currentUser.id,
            url, tone, language,
            data: data,
            total_titles: totalTitles
        });
    }

    async function saveTitleSnapshot(url, pageMeta) {
        if (!supabase || !currentUser || !pageMeta) return;
        await supabase.from("title_snapshots").insert({
            user_id: currentUser.id,
            url,
            page_title: pageMeta.current_title || "",
            meta_description: pageMeta.current_description || ""
        });
    }

    // ── Competitor + SERP Gap ──
    async function fetchCompetitors(url) {
        competitorSection.classList.remove("hidden");
        competitorLoading.classList.remove("hidden");
        competitorLoading.style.display = "flex";
        competitorList.innerHTML = "";
        competitorQuery.textContent = "";

        try {
            const response = await fetch("/api/competitors", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ url })
            });
            const data = await response.json();
            competitorLoading.classList.add("hidden");

            if (data.error) { competitorList.innerHTML = `<p style="color:#ef4444;">${escapeHtml(data.error)}</p>`; return; }
            competitorQuery.textContent = `Search query: "${data.query}"`;

            if (!data.competitors || data.competitors.length === 0) {
                competitorList.innerHTML = `<p style="color:var(--text-secondary);">No competitor results found.</p>`;
                return;
            }

            lastCompetitorData = data.competitors;

            data.competitors.forEach((comp, idx) => {
                const item = document.createElement("div");
                item.className = "competitor-item";
                item.innerHTML = `
                    <div class="competitor-rank">${idx + 1}</div>
                    <div class="competitor-content">
                        <div class="competitor-title">${escapeHtml(comp.title)}</div>
                        <div class="competitor-url">${escapeHtml(comp.url)}</div>
                        <div class="competitor-snippet">${escapeHtml(comp.snippet)}</div>
                    </div>
                    <button class="copy-btn competitor-copy" title="Copy title"><i class="ph ph-copy"></i></button>
                `;
                item.querySelector(".competitor-copy").addEventListener("click", () => {
                    navigator.clipboard.writeText(comp.title).then(() => {
                        const icon = item.querySelector(".competitor-copy i");
                        icon.className = "ph ph-check"; icon.style.color = "#4ade80";
                        setTimeout(() => { icon.className = "ph ph-copy"; icon.style.color = ""; }, 1500);
                    });
                });
                competitorList.appendChild(item);
            });

            // Auto-trigger SERP gap analysis
            if (lastGeneratedData && lastGeneratedData.entries.length > 0) {
                fetchSerpGap(url);
            }
        } catch (err) {
            competitorLoading.classList.add("hidden");
            competitorList.innerHTML = `<p style="color:#ef4444;">Failed to fetch competitors.</p>`;
        }
    }

    async function fetchSerpGap(url) {
        if (!lastCompetitorData || !lastGeneratedData) return;

        gapSection.classList.remove("hidden");
        const gapLoading = document.getElementById("gap-loading");
        const gapResults = document.getElementById("gap-results");
        const gapScoreBar = document.getElementById("gap-score-bar");
        gapLoading.classList.remove("hidden");
        gapLoading.style.display = "flex";
        gapResults.innerHTML = "";
        gapScoreBar.classList.add("hidden");

        const entry = lastGeneratedData.entries.find(e => e.url === url) || lastGeneratedData.entries[0];
        const genTitles = (entry.data.seo_titles || []).slice(0, 5).map(t => t.title || t);
        const compTitles = lastCompetitorData.map(c => c.title);

        try {
            const response = await fetch("/api/serp-gap", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    generated_titles: genTitles,
                    competitor_titles: compTitles,
                    current_title: entry.data._page_meta?.current_title || ""
                })
            });
            const data = await response.json();
            gapLoading.classList.add("hidden");

            if (data.error) { gapResults.innerHTML = `<p style="color:#ef4444;">${escapeHtml(data.error)}</p>`; return; }

            // Score bar
            const score = data.overall_gap_score || 0;
            gapScoreBar.classList.remove("hidden");
            document.getElementById("gap-score-fill").style.width = score + "%";
            document.getElementById("gap-score-fill").style.background = score >= 70 ? "#22c55e" : score >= 40 ? "#eab308" : "#ef4444";
            document.getElementById("gap-score-value").textContent = score + "/100";

            let html = '<div class="gap-grid">';

            if (data.missing_keywords?.length) {
                html += `<div class="gap-card"><h3><i class="ph ph-magnifying-glass"></i> Missing Keywords</h3><div class="gap-tags">${data.missing_keywords.map(k => `<span class="gap-tag gap-tag-red">${escapeHtml(k)}</span>`).join("")}</div></div>`;
            }
            if (data.missing_emotional_triggers?.length) {
                html += `<div class="gap-card"><h3><i class="ph ph-heart"></i> Missing Emotional Triggers</h3><div class="gap-tags">${data.missing_emotional_triggers.map(t => `<span class="gap-tag gap-tag-orange">${escapeHtml(t)}</span>`).join("")}</div></div>`;
            }
            if (data.competitor_patterns?.length) {
                html += `<div class="gap-card"><h3><i class="ph ph-chart-bar"></i> Competitor Patterns</h3><ul class="gap-list">${data.competitor_patterns.map(p => `<li>${escapeHtml(p)}</li>`).join("")}</ul></div>`;
            }
            if (data.strengths?.length) {
                html += `<div class="gap-card"><h3><i class="ph ph-check-circle"></i> Your Strengths</h3><ul class="gap-list gap-list-green">${data.strengths.map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ul></div>`;
            }
            if (data.recommendations?.length) {
                html += `<div class="gap-card gap-card-full"><h3><i class="ph ph-lightbulb"></i> Recommendations</h3><ul class="gap-list gap-list-blue">${data.recommendations.map(r => `<li>${escapeHtml(r)}</li>`).join("")}</ul></div>`;
            }

            html += "</div>";
            gapResults.innerHTML = html;
        } catch (err) {
            gapLoading.classList.add("hidden");
            gapResults.innerHTML = `<p style="color:#ef4444;">Failed to analyze SERP gaps.</p>`;
        }
    }

    // ── Append titles ──
    function appendToList(listId, items, url, categoryName) {
        const ul = document.getElementById(listId);
        if (!items || !Array.isArray(items)) return;

        items.forEach(item => {
            const li = document.createElement("li");
            li.className = "title-item";

            const titleText = typeof item === "string" ? item : (item.title || "No Title");
            const descText = typeof item === "string" ? "" : (item.description || "No Description");
            const ctrScore = item.ctr_score || 0;
            const emotionalScore = item.emotional_score || 0;
            const keywordScore = item.keyword_score || 0;
            const predictedCtr = item.predicted_ctr_range || "-";
            const isRecommended = item.recommended || false;
            const intent = item.intent || "informational";
            const freshnessScore = item.freshness_score || 0;
            const freshnessNote = item.freshness_note || "";

            globalCsvData.push([url, categoryName, `"${titleText.replace(/"/g, '""')}"`, `"${descText.replace(/"/g, '""')}"`, ctrScore, emotionalScore, keywordScore, predictedCtr, intent, freshnessScore]);

            const titleCount = titleText.length;
            const descCount = descText.length;

            const intentColors = { informational: "#818cf8", transactional: "#22c55e", commercial: "#eab308", navigational: "#38bdf8" };
            const intentColor = intentColors[intent] || "#818cf8";

            li.innerHTML = `
                ${isRecommended ? '<div class="recommended-badge"><i class="ph ph-trophy"></i> Top Pick</div>' : ""}
                <div class="source-url" title="${url}">${escapeHtml(url)}</div>
                <div class="title-text">${escapeHtml(titleText)}</div>
                <div class="desc-text">${escapeHtml(descText)}</div>
                <div class="meta-tags">
                    <span class="intent-tag" style="border-color:${intentColor};color:${intentColor};" title="Search Intent"><i class="ph ph-compass"></i> ${intent}</span>
                    <span class="meta-tag" title="Predicted CTR on Google Page 1"><i class="ph ph-chart-line-up"></i> CTR: ${escapeHtml(predictedCtr)}</span>
                    <span class="freshness-tag" style="border-color:${scoreColor(freshnessScore)};color:${scoreColor(freshnessScore)};" title="${escapeHtml(freshnessNote)}"><i class="ph ph-leaf"></i> Fresh: ${freshnessScore}</span>
                </div>
                <div class="score-row">
                    <div class="score-pill" title="Click-through rate potential">
                        <i class="ph ph-cursor-click"></i> CTR ${ctrScore}
                        <div class="score-bar-bg"><div class="score-bar-fill" style="width:${ctrScore}%;background:${scoreColor(ctrScore)}"></div></div>
                    </div>
                    <div class="score-pill" title="Emotional appeal">
                        <i class="ph ph-heart"></i> Emotion ${emotionalScore}
                        <div class="score-bar-bg"><div class="score-bar-fill" style="width:${emotionalScore}%;background:${scoreColor(emotionalScore)}"></div></div>
                    </div>
                    <div class="score-pill" title="Keyword optimization">
                        <i class="ph ph-key"></i> Keyword ${keywordScore}
                        <div class="score-bar-bg"><div class="score-bar-fill" style="width:${keywordScore}%;background:${scoreColor(keywordScore)}"></div></div>
                    </div>
                </div>
                <div class="title-actions">
                    <div class="char-counts">
                        <span title="Title Length">T: ${titleCount}</span> |
                        <span title="Description Length" class="${descCount > 155 ? "over-limit" : ""}">D: ${descCount}/155</span>
                    </div>
                    <button class="copy-btn" title="Copy to clipboard"><i class="ph ph-copy"></i><span>Copy All</span></button>
                </div>
            `;

            if (isRecommended) li.classList.add("recommended");

            li.querySelector(".copy-btn").addEventListener("click", () => {
                navigator.clipboard.writeText(`Title: ${titleText}\nDescription: ${descText}`).then(() => {
                    const icon = li.querySelector(".copy-btn i");
                    const text = li.querySelector(".copy-btn span");
                    icon.className = "ph ph-check"; icon.style.color = "#4ade80"; text.textContent = "Copied!"; text.style.color = "#4ade80";
                    setTimeout(() => { icon.className = "ph ph-copy"; icon.style.color = ""; text.textContent = "Copy All"; text.style.color = ""; }, 2000);
                });
            });

            ul.appendChild(li);
        });
    }

    function scoreColor(val) {
        if (val >= 80) return "#22c55e";
        if (val >= 60) return "#eab308";
        if (val >= 40) return "#f97316";
        return "#ef4444";
    }

    // ── History (localStorage) ──
    function getHistory() { try { return JSON.parse(localStorage.getItem("seo_title_history") || "[]"); } catch { return []; } }

    function saveToHistory(url, tone, language, data) {
        const history = getHistory();
        const totalTitles = (data.seo_titles?.length || 0) + (data.aeo_titles?.length || 0) + (data.geo_titles?.length || 0) + (data.pseo_titles?.length || 0);
        history.unshift({ url, tone, language, data, totalTitles, timestamp: new Date().toISOString() });
        if (history.length > 50) history.length = 50;
        localStorage.setItem("seo_title_history", JSON.stringify(history));
    }

    function renderHistory() {
        const history = getHistory();
        if (history.length === 0) { historySection.classList.add("hidden"); return; }
        historySection.classList.remove("hidden");
        historyList.innerHTML = "";

        history.forEach((entry, index) => {
            const date = new Date(entry.timestamp);
            const timeStr = date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) + " at " + date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
            const item = document.createElement("div");
            item.className = "history-item";
            item.innerHTML = `
                <div class="history-item-main">
                    <div class="history-url" title="${escapeHtml(entry.url)}">${escapeHtml(entry.url)}</div>
                    <div class="history-meta">
                        <span><i class="ph ph-clock"></i> ${timeStr}</span>
                        <span><i class="ph ph-faders"></i> ${escapeHtml(entry.tone)}</span>
                        <span><i class="ph ph-translate"></i> ${escapeHtml(entry.language || "English")}</span>
                        <span><i class="ph ph-list-numbers"></i> ${entry.totalTitles} titles</span>
                    </div>
                </div>
                <div class="history-actions">
                    <button class="history-view-btn csv-btn" data-index="${index}"><i class="ph ph-eye"></i> View</button>
                    <button class="history-delete-btn csv-btn" data-index="${index}" style="background:rgba(239,68,68,0.1);color:#ef4444;border-color:rgba(239,68,68,0.2);"><i class="ph ph-trash"></i></button>
                </div>
            `;

            item.querySelector(".history-view-btn").addEventListener("click", () => {
                const d = entry.data;
                ["seo-list", "aeo-list", "geo-list", "pseo-list"].forEach(id => document.getElementById(id).innerHTML = "");
                globalCsvData = [["URL", "Category", "Title", "Meta Description", "CTR Score", "Emotional", "Keyword", "Predicted CTR", "Intent", "Freshness"]];
                lastGeneratedData = { urls: [entry.url], tone: entry.tone, language: entry.language, entries: [{ url: entry.url, data: d }] };
                appendToList("seo-list", d.seo_titles, entry.url, "SEO");
                appendToList("aeo-list", d.aeo_titles, entry.url, "AEO");
                appendToList("geo-list", d.geo_titles, entry.url, "GEO");
                appendToList("pseo-list", d.pseo_titles, entry.url, "Programmatic SEO");
                resultsSection.classList.remove("hidden");
                resultsSection.scrollIntoView({ behavior: "smooth" });
            });

            item.querySelector(".history-delete-btn").addEventListener("click", () => {
                const h = getHistory(); h.splice(index, 1);
                localStorage.setItem("seo_title_history", JSON.stringify(h));
                renderHistory();
            });

            historyList.appendChild(item);
        });
    }

    clearHistoryBtn.addEventListener("click", () => { localStorage.removeItem("seo_title_history"); renderHistory(); });

    // ── CSV Export ──
    downloadCsvBtn.addEventListener("click", () => {
        let csvContent = "";
        globalCsvData.forEach(row => { csvContent += row.join(",") + "\n"; });
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "seo_titles_export.csv";
        link.click();
    });

    // ── PDF Export ──
    downloadPdfBtn.addEventListener("click", () => {
        if (!lastGeneratedData || lastGeneratedData.entries.length === 0) return;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
        const pageW = doc.internal.pageSize.getWidth();

        doc.setFillColor(15, 15, 25);
        doc.rect(0, 0, pageW, 28, "F");
        doc.setTextColor(168, 139, 250);
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.text("Programmatic Title Engine — Report", 14, 18);
        doc.setFontSize(9);
        doc.setTextColor(150, 150, 170);
        doc.text(`Generated: ${new Date().toLocaleString()} | Tone: ${lastGeneratedData.tone} | Language: ${lastGeneratedData.language}`, 14, 25);

        let yPos = 36;

        lastGeneratedData.entries.forEach(entry => {
            const { url, data } = entry;
            doc.setTextColor(130, 140, 248);
            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");
            doc.text(`URL: ${url}`, 14, yPos);
            yPos += 6;

            [
                { name: "SEO Titles", items: data.seo_titles, color: [129, 140, 248] },
                { name: "AEO Titles", items: data.aeo_titles, color: [192, 132, 252] },
                { name: "GEO Titles", items: data.geo_titles, color: [244, 114, 182] },
                { name: "Programmatic SEO", items: data.pseo_titles, color: [56, 189, 248] }
            ].forEach(cat => {
                if (!cat.items || cat.items.length === 0) return;
                const tableData = cat.items.map((item, idx) => [
                    idx + 1,
                    typeof item === "string" ? item : (item.title || ""),
                    typeof item === "string" ? "" : (item.description || ""),
                    item.ctr_score || "-", item.emotional_score || "-", item.keyword_score || "-",
                    item.predicted_ctr_range || "-", item.intent || "-", item.freshness_score || "-"
                ]);

                doc.autoTable({
                    startY: yPos,
                    head: [[{ content: cat.name, colSpan: 9, styles: { fillColor: cat.color, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 10 } }],
                        ["#", "Title", "Description", "CTR", "Emo", "KW", "Est. CTR", "Intent", "Fresh"]],
                    body: tableData,
                    theme: "grid",
                    styles: { fontSize: 6.5, cellPadding: 1.5, textColor: [60, 60, 60] },
                    headStyles: { fillColor: [40, 40, 55], textColor: [200, 200, 220], fontSize: 6.5 },
                    columnStyles: { 0: { cellWidth: 6 }, 1: { cellWidth: 55 }, 2: { cellWidth: 90 }, 3: { cellWidth: 12, halign: "center" }, 4: { cellWidth: 12, halign: "center" }, 5: { cellWidth: 12, halign: "center" }, 6: { cellWidth: 22, halign: "center" }, 7: { cellWidth: 22, halign: "center" }, 8: { cellWidth: 12, halign: "center" } },
                    margin: { left: 14, right: 14 }
                });

                yPos = doc.lastAutoTable.finalY + 5;
                if (yPos > doc.internal.pageSize.getHeight() - 20) { doc.addPage(); yPos = 14; }
            });
            yPos += 4;
        });

        doc.save("seo_titles_report.pdf");
    });

    // ── Article Generation ──
    async function handleArticleGeneration() {
        const topic = input.value.trim();
        if (!topic) return;

        const languageValue = document.getElementById("language-select").value;

        errorMsg.classList.add("hidden");
        resultsSection.classList.add("hidden");
        articlesSection.classList.add("hidden");
        competitorSection.classList.add("hidden");
        gapSection.classList.add("hidden");
        btn.disabled = true;

        showProgress(0, 4, "Getting article angles...");
        btn.innerHTML = '<i class="ph ph-spinner-gap ph-spin"></i> <span class="btn-text">Generating articles...</span>';

        try {
            // Step 1: Get angles
            const anglesResp = await fetch("/api/generate-angles", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ topic })
            });
            const anglesData = await anglesResp.json();
            const angles = anglesData.angles || [];

            // Step 2: Generate articles one by one
            const articles = [];
            for (let i = 0; i < angles.length; i++) {
                showProgress(i, angles.length, `Writing article ${i + 1} of ${angles.length}: ${angles[i].substring(0, 50)}...`);

                try {
                    const resp = await fetch("/api/generate-article", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ topic, angle: angles[i], article_num: i + 1, language: languageValue })
                    });
                    const article = await resp.json();
                    if (resp.ok && !article.error) {
                        articles.push(article);
                        // Show articles as they come in
                        lastArticlesData = { topic, articles };
                        renderArticles(lastArticlesData);
                    }
                } catch (err) {
                    console.error(`Article ${i + 1} failed:`, err);
                }
            }

            showProgress(angles.length, angles.length, "Done!");

            if (articles.length === 0) throw new Error("Failed to generate any articles. Please try again.");

            lastArticlesData = { topic, articles };
            renderArticles(lastArticlesData);
        } catch (err) {
            errorMsg.textContent = err.message;
            errorMsg.classList.remove("hidden");
        }

        setTimeout(hideProgress, 1500);
        btn.disabled = false;
        btn.innerHTML = '<span class="btn-text">Generate 4 SEO Articles</span><i class="ph ph-magic-wand"></i>';
    }

    function renderArticles(data) {
        articlesGrid.innerHTML = "";
        articlesTopic.textContent = `Topic: ${data.topic || ""}`;
        articlesSection.classList.remove("hidden");

        const intentColors = { informational: "#818cf8", transactional: "#22c55e", commercial: "#eab308", navigational: "#38bdf8" };

        (data.articles || []).forEach((article, idx) => {
            const intentColor = intentColors[article.search_intent] || "#818cf8";
            const renderedContent = typeof marked !== "undefined" && marked.parse ? marked.parse(article.content || "") : (article.content || "").replace(/\n/g, "<br>");

            const card = document.createElement("div");
            card.className = "article-card";
            card.innerHTML = `
                <div class="article-card-header">
                    <div class="article-card-number">${idx + 1}</div>
                    <div class="article-card-title">${escapeHtml(article.title || "")}</div>
                </div>
                <div class="article-card-meta">
                    ${(article.target_keywords || []).map(k => `<span class="article-keyword-tag">${escapeHtml(k)}</span>`).join("")}
                    <span class="article-intent-tag" style="border-color:${intentColor};color:${intentColor};">${escapeHtml(article.search_intent || "informational")}</span>
                    <span class="article-word-count"><i class="ph ph-text-align-left"></i> ${article.word_count || "~700"} words</span>
                </div>
                <div class="article-card-body">
                    <div class="article-content">${renderedContent}</div>
                </div>
                <div class="article-card-footer">
                    <div class="eeat-note"><i class="ph ph-seal-check"></i> ${escapeHtml(article.eeat_signals || "")}</div>
                    <div class="article-card-actions">
                        <button class="article-action-btn expand-btn" title="Expand/Collapse"><i class="ph ph-arrows-out-simple"></i> Expand</button>
                        <button class="article-action-btn copy-article-btn" title="Copy article"><i class="ph ph-copy"></i> Copy</button>
                    </div>
                </div>
            `;

            const expandBtn = card.querySelector(".expand-btn");
            expandBtn.addEventListener("click", () => {
                const body = card.querySelector(".article-card-body");
                body.classList.toggle("expanded");
                const isExpanded = body.classList.contains("expanded");
                expandBtn.innerHTML = isExpanded
                    ? '<i class="ph ph-arrows-in-simple"></i> Collapse'
                    : '<i class="ph ph-arrows-out-simple"></i> Expand';
            });

            const copyBtn = card.querySelector(".copy-article-btn");
            copyBtn.addEventListener("click", () => {
                const text = `# ${article.title}\n\n${article.meta_description}\n\nKeywords: ${(article.target_keywords || []).join(", ")}\n\n${article.content}`;
                navigator.clipboard.writeText(text).then(() => {
                    copyBtn.innerHTML = '<i class="ph ph-check"></i> Copied!';
                    copyBtn.style.color = "#22c55e";
                    setTimeout(() => { copyBtn.innerHTML = '<i class="ph ph-copy"></i> Copy'; copyBtn.style.color = ""; }, 2000);
                });
            });

            articlesGrid.appendChild(card);
        });

        articlesSection.scrollIntoView({ behavior: "smooth" });
    }

    // Copy all articles
    copyAllArticlesBtn?.addEventListener("click", () => {
        if (!lastArticlesData || !lastArticlesData.articles) return;
        const allText = lastArticlesData.articles.map((a, i) =>
            `# Article ${i + 1}: ${a.title}\nMeta: ${a.meta_description}\nKeywords: ${(a.target_keywords || []).join(", ")}\n\n${a.content}`
        ).join("\n\n---\n\n");
        navigator.clipboard.writeText(allText).then(() => {
            const span = copyAllArticlesBtn.querySelector("span");
            span.textContent = "Copied!";
            setTimeout(() => { span.textContent = "Copy All"; }, 2000);
        });
    });

    function escapeHtml(unsafe) {
        return unsafe.toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }
});
