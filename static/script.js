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

    // Progress bar elements
    const progressSection = document.getElementById("progress-section");
    const progressBar = document.getElementById("progress-bar");
    const progressLabel = document.getElementById("progress-label");
    const progressPercent = document.getElementById("progress-percent");
    const progressDetail = document.getElementById("progress-detail");

    // Competitor elements
    const competitorSection = document.getElementById("competitor-section");
    const competitorList = document.getElementById("competitor-list");
    const competitorQuery = document.getElementById("competitor-query");
    const competitorLoading = document.getElementById("competitor-loading");

    let globalCsvData = [];
    let lastGeneratedData = null; // for PDF export

    // ── Dark/Light Mode ──
    function applyTheme(theme) {
        document.documentElement.setAttribute("data-theme", theme);
        localStorage.setItem("theme", theme);
        const icon = themeToggle.querySelector("i");
        icon.className = theme === "light" ? "ph ph-sun" : "ph ph-moon";
    }

    const savedTheme = localStorage.getItem("theme") || "dark";
    applyTheme(savedTheme);

    themeToggle.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "dark" ? "light" : "dark");
    });

    // Load history on page load
    renderHistory();

    // ── Progress helpers ──
    function showProgress(current, total, detail) {
        progressSection.classList.remove("hidden");
        const pct = Math.round((current / total) * 100);
        progressBar.style.width = pct + "%";
        progressLabel.textContent = `Processing ${current} of ${total} URLs`;
        progressPercent.textContent = pct + "%";
        progressDetail.textContent = detail || "Analyzing content and crafting optimal titles...";
    }

    function hideProgress() {
        progressSection.classList.add("hidden");
        progressBar.style.width = "0%";
    }

    // ── Form submit ──
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const rawUrls = input.value;
        const urls = rawUrls.split("\n").map(u => u.trim()).filter(u => u);
        if (urls.length === 0) return;

        const toneValue = document.getElementById("tone-select").value;
        const languageValue = document.getElementById("language-select").value;

        // Reset UI
        errorMsg.classList.add("hidden");
        resultsSection.classList.add("hidden");
        competitorSection.classList.add("hidden");
        btn.disabled = true;

        document.getElementById("seo-list").innerHTML = "";
        document.getElementById("aeo-list").innerHTML = "";
        document.getElementById("geo-list").innerHTML = "";
        document.getElementById("pseo-list").innerHTML = "";

        globalCsvData = [["URL", "Category", "Title", "Meta Description", "CTR Score", "Emotional Score", "Keyword Score"]];
        lastGeneratedData = { urls: [], tone: toneValue, language: languageValue, entries: [] };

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

                if (!response.ok) {
                    throw new Error(data.error || `Error processing ${url}`);
                }

                appendToList("seo-list", data.seo_titles, url, "SEO");
                appendToList("aeo-list", data.aeo_titles, url, "AEO");
                appendToList("geo-list", data.geo_titles, url, "GEO");
                appendToList("pseo-list", data.pseo_titles, url, "Programmatic SEO");
                hasSuccess = true;

                lastGeneratedData.urls.push(url);
                lastGeneratedData.entries.push({ url, data });

                saveToHistory(url, toneValue, languageValue, data);

            } catch (err) {
                const ul = document.getElementById("seo-list");
                const li = document.createElement("li");
                li.className = "title-item";
                li.innerHTML = `
                    <div class="source-url" title="${url}">${escapeHtml(url)}</div>
                    <div class="title-text" style="color:#ef4444;">Failed to generate titles</div>
                    <div class="desc-text">${escapeHtml(err.message)}</div>
                `;
                ul.appendChild(li);
                hasSuccess = true;
            }

            showProgress(i + 1, urls.length, i + 1 === urls.length ? "Done!" : `Completed ${i + 1} of ${urls.length}...`);
        }

        // Hide progress after a short delay
        setTimeout(hideProgress, 1500);

        if (hasSuccess) {
            resultsSection.classList.remove("hidden");
        }
        btn.disabled = false;
        btn.innerHTML = `<span class="btn-text">Generate Titles & Meta Descriptions</span><i class="ph ph-magic-wand"></i>`;

        renderHistory();

        // Fetch competitor analysis for the first URL
        if (urls.length > 0) {
            fetchCompetitors(urls[0]);
        }
    });

    // ── Competitor Analysis ──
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

            if (data.error) {
                competitorList.innerHTML = `<p style="color:#ef4444;">${escapeHtml(data.error)}</p>`;
                return;
            }

            competitorQuery.textContent = `Search query: "${data.query}"`;

            if (!data.competitors || data.competitors.length === 0) {
                competitorList.innerHTML = `<p style="color:var(--text-secondary);">No competitor results found. Google may have blocked the request.</p>`;
                return;
            }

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
                    <button class="copy-btn competitor-copy" title="Copy title">
                        <i class="ph ph-copy"></i>
                    </button>
                `;

                item.querySelector(".competitor-copy").addEventListener("click", () => {
                    navigator.clipboard.writeText(comp.title).then(() => {
                        const icon = item.querySelector(".competitor-copy i");
                        icon.className = "ph ph-check";
                        icon.style.color = "#4ade80";
                        setTimeout(() => { icon.className = "ph ph-copy"; icon.style.color = ""; }, 1500);
                    });
                });

                competitorList.appendChild(item);
            });
        } catch (err) {
            competitorLoading.classList.add("hidden");
            competitorList.innerHTML = `<p style="color:#ef4444;">Failed to fetch competitors.</p>`;
        }
    }

    // ── Append titles to list ──
    function appendToList(listId, items, url, categoryName) {
        const ul = document.getElementById(listId);

        if (!items || !Array.isArray(items)) return;

        items.forEach(item => {
            const li = document.createElement("li");
            li.className = "title-item";

            let titleText = typeof item === "string" ? item : (item.title || "No Title");
            let descText = typeof item === "string" ? "Missing Meta Description" : (item.description || "No Description");
            let ctrScore = item.ctr_score || 0;
            let emotionalScore = item.emotional_score || 0;
            let keywordScore = item.keyword_score || 0;

            const safeTitle = titleText.replace(/"/g, '""');
            const safeDesc = descText.replace(/"/g, '""');
            globalCsvData.push([url, categoryName, `"${safeTitle}"`, `"${safeDesc}"`, ctrScore, emotionalScore, keywordScore]);

            const titleCount = titleText.length;
            const descCount = descText.length;

            li.innerHTML = `
                <div class="source-url" title="${url}">${escapeHtml(url)}</div>
                <div class="title-text">${escapeHtml(titleText)}</div>
                <div class="desc-text">${escapeHtml(descText)}</div>
                <div class="score-row">
                    <div class="score-pill score-ctr" title="Click-through rate potential">
                        <i class="ph ph-cursor-click"></i> CTR ${ctrScore}
                        <div class="score-bar-bg"><div class="score-bar-fill" style="width:${ctrScore}%;background:${scoreColor(ctrScore)}"></div></div>
                    </div>
                    <div class="score-pill score-emotional" title="Emotional appeal">
                        <i class="ph ph-heart"></i> Emotion ${emotionalScore}
                        <div class="score-bar-bg"><div class="score-bar-fill" style="width:${emotionalScore}%;background:${scoreColor(emotionalScore)}"></div></div>
                    </div>
                    <div class="score-pill score-keyword" title="Keyword optimization">
                        <i class="ph ph-key"></i> Keyword ${keywordScore}
                        <div class="score-bar-bg"><div class="score-bar-fill" style="width:${keywordScore}%;background:${scoreColor(keywordScore)}"></div></div>
                    </div>
                </div>
                <div class="title-actions">
                    <div class="char-counts">
                        <span title="Title Length">T: ${titleCount}</span> |
                        <span title="Description Length" class="${descCount > 155 ? "over-limit" : ""}">D: ${descCount}/155</span>
                    </div>
                    <button class="copy-btn" title="Copy to clipboard">
                        <i class="ph ph-copy"></i>
                        <span>Copy All</span>
                    </button>
                </div>
            `;

            const copyBtn = li.querySelector(".copy-btn");
            copyBtn.addEventListener("click", () => {
                const textToCopy = `Title: ${titleText}\nDescription: ${descText}`;
                navigator.clipboard.writeText(textToCopy).then(() => {
                    const icon = copyBtn.querySelector("i");
                    const text = copyBtn.querySelector("span");
                    icon.className = "ph ph-check";
                    icon.style.color = "#4ade80";
                    text.textContent = "Copied!";
                    text.style.color = "#4ade80";
                    setTimeout(() => {
                        icon.className = "ph ph-copy";
                        icon.style.color = "";
                        text.textContent = "Copy All";
                        text.style.color = "";
                    }, 2000);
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

    // ── History ──
    function getHistory() {
        try { return JSON.parse(localStorage.getItem("seo_title_history") || "[]"); } catch { return []; }
    }

    function saveToHistory(url, tone, language, data) {
        const history = getHistory();
        const totalTitles = (data.seo_titles?.length || 0) + (data.aeo_titles?.length || 0) +
            (data.geo_titles?.length || 0) + (data.pseo_titles?.length || 0);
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
            const timeStr = date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) +
                " at " + date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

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
                document.getElementById("seo-list").innerHTML = "";
                document.getElementById("aeo-list").innerHTML = "";
                document.getElementById("geo-list").innerHTML = "";
                document.getElementById("pseo-list").innerHTML = "";
                globalCsvData = [["URL", "Category", "Title", "Meta Description", "CTR Score", "Emotional Score", "Keyword Score"]];
                lastGeneratedData = { urls: [entry.url], tone: entry.tone, language: entry.language, entries: [{ url: entry.url, data: d }] };

                appendToList("seo-list", d.seo_titles, entry.url, "SEO");
                appendToList("aeo-list", d.aeo_titles, entry.url, "AEO");
                appendToList("geo-list", d.geo_titles, entry.url, "GEO");
                appendToList("pseo-list", d.pseo_titles, entry.url, "Programmatic SEO");

                resultsSection.classList.remove("hidden");
                resultsSection.scrollIntoView({ behavior: "smooth" });
            });

            item.querySelector(".history-delete-btn").addEventListener("click", () => {
                const h = getHistory();
                h.splice(index, 1);
                localStorage.setItem("seo_title_history", JSON.stringify(h));
                renderHistory();
            });

            historyList.appendChild(item);
        });
    }

    clearHistoryBtn.addEventListener("click", () => {
        localStorage.removeItem("seo_title_history");
        renderHistory();
    });

    // ── CSV Export ──
    downloadCsvBtn.addEventListener("click", () => {
        let csvContent = "";
        globalCsvData.forEach(row => { csvContent += row.join(",") + "\n"; });
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", "seo_titles_export.csv");
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    // ── PDF Export ──
    downloadPdfBtn.addEventListener("click", () => {
        if (!lastGeneratedData || lastGeneratedData.entries.length === 0) return;

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

        const pageW = doc.internal.pageSize.getWidth();

        // Header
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

            const categories = [
                { name: "SEO Titles", items: data.seo_titles, color: [129, 140, 248] },
                { name: "AEO Titles", items: data.aeo_titles, color: [192, 132, 252] },
                { name: "GEO Titles", items: data.geo_titles, color: [244, 114, 182] },
                { name: "Programmatic SEO", items: data.pseo_titles, color: [56, 189, 248] }
            ];

            categories.forEach(cat => {
                if (!cat.items || cat.items.length === 0) return;

                const tableData = cat.items.map((item, idx) => {
                    const t = typeof item === "string" ? item : (item.title || "");
                    const d = typeof item === "string" ? "" : (item.description || "");
                    const ctr = item.ctr_score || "-";
                    const emo = item.emotional_score || "-";
                    const kw = item.keyword_score || "-";
                    return [idx + 1, t, d, ctr, emo, kw];
                });

                doc.autoTable({
                    startY: yPos,
                    head: [[{ content: cat.name, colSpan: 6, styles: { fillColor: cat.color, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 10 } }],
                        ["#", "Title", "Description", "CTR", "Emotion", "Keyword"]],
                    body: tableData,
                    theme: "grid",
                    styles: { fontSize: 7.5, cellPadding: 2, textColor: [60, 60, 60] },
                    headStyles: { fillColor: [40, 40, 55], textColor: [200, 200, 220], fontSize: 7.5 },
                    columnStyles: {
                        0: { cellWidth: 8 },
                        1: { cellWidth: 70 },
                        2: { cellWidth: 120 },
                        3: { cellWidth: 16, halign: "center" },
                        4: { cellWidth: 18, halign: "center" },
                        5: { cellWidth: 18, halign: "center" }
                    },
                    margin: { left: 14, right: 14 }
                });

                yPos = doc.lastAutoTable.finalY + 6;

                if (yPos > doc.internal.pageSize.getHeight() - 20) {
                    doc.addPage();
                    yPos = 14;
                }
            });

            yPos += 4;
        });

        doc.save("seo_titles_report.pdf");
    });

    // ── Util ──
    function escapeHtml(unsafe) {
        return unsafe.toString()
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});
