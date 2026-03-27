document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("url-form");
    const input = document.getElementById("urls-input");
    const btn = document.getElementById("generate-btn");
    const errorMsg = document.getElementById("error-message");
    const loadingState = document.getElementById("loading-state");
    const resultsSection = document.getElementById("results-section");
    const downloadCsvBtn = document.getElementById("download-csv-btn");
    const historySection = document.getElementById("history-section");
    const historyList = document.getElementById("history-list");
    const clearHistoryBtn = document.getElementById("clear-history-btn");

    let globalCsvData = [];

    // Load history on page load
    renderHistory();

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
        loadingState.classList.remove("hidden");
        btn.disabled = true;

        document.getElementById("seo-list").innerHTML = "";
        document.getElementById("aeo-list").innerHTML = "";
        document.getElementById("geo-list").innerHTML = "";
        document.getElementById("pseo-list").innerHTML = "";

        globalCsvData = [ ["URL", "Category", "Title", "Meta Description"] ];

        let hasSuccess = false;

        for(let i=0; i<urls.length; i++) {
            const url = urls[i];
            btn.innerHTML = `<i class="ph ph-spinner-gap ph-spin"></i> <span class="btn-text">Processing ${i+1} of ${urls.length} URLs...</span>`;

            try {
                const response = await fetch("/api/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url: url, tone: toneValue, language: languageValue })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || `Error processing ${url}`);
                }

                // Append and store for CSV
                appendToList("seo-list", data.seo_titles, url, "SEO");
                appendToList("aeo-list", data.aeo_titles, url, "AEO");
                appendToList("geo-list", data.geo_titles, url, "GEO");
                appendToList("pseo-list", data.pseo_titles, url, "Programmatic SEO");
                hasSuccess = true;

                // Save to history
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
        }

        // Show results
        loadingState.classList.add("hidden");
        if (hasSuccess) {
            resultsSection.classList.remove("hidden");
        }
        btn.disabled = false;
        btn.innerHTML = `<span class="btn-text">Generate Titles & Meta Descriptions</span><i class="ph ph-magic-wand"></i>`;

        // Refresh history display
        renderHistory();
    });

    function appendToList(listId, items, url, categoryName) {
        const ul = document.getElementById(listId);

        if (!items || !Array.isArray(items)) {
            return;
        }

        items.forEach(item => {
            const li = document.createElement("li");
            li.className = "title-item";

            let titleText = typeof item === 'string' ? item : (item.title || "No Title");
            let descText = typeof item === 'string' ? "Missing Meta Description" : (item.description || "No Description");

            const safeTitle = titleText.replace(/"/g, '""');
            const safeDesc = descText.replace(/"/g, '""');
            globalCsvData.push([url, categoryName, `"${safeTitle}"`, `"${safeDesc}"`]);

            const titleCount = titleText.length;
            const descCount = descText.length;

            li.innerHTML = `
                <div class="source-url" title="${url}">${escapeHtml(url)}</div>
                <div class="title-text">${escapeHtml(titleText)}</div>
                <div class="desc-text">${escapeHtml(descText)}</div>
                <div class="title-actions">
                    <div class="char-counts">
                        <span title="Title Length">T: ${titleCount}</span> |
                        <span title="Description Length" class="${descCount > 155 ? 'over-limit' : ''}">D: ${descCount}/155</span>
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

    // History functions
    function getHistory() {
        try {
            return JSON.parse(localStorage.getItem("seo_title_history") || "[]");
        } catch {
            return [];
        }
    }

    function saveToHistory(url, tone, language, data) {
        const history = getHistory();
        const totalTitles = (data.seo_titles?.length || 0) + (data.aeo_titles?.length || 0) +
                            (data.geo_titles?.length || 0) + (data.pseo_titles?.length || 0);
        history.unshift({
            url,
            tone,
            language,
            data,
            totalTitles,
            timestamp: new Date().toISOString()
        });
        // Keep last 50 entries
        if (history.length > 50) history.length = 50;
        localStorage.setItem("seo_title_history", JSON.stringify(history));
    }

    function renderHistory() {
        const history = getHistory();
        if (history.length === 0) {
            historySection.classList.add("hidden");
            return;
        }

        historySection.classList.remove("hidden");
        historyList.innerHTML = "";

        history.forEach((entry, index) => {
            const date = new Date(entry.timestamp);
            const timeStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) +
                            " at " + date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

            const item = document.createElement("div");
            item.className = "history-item";
            item.innerHTML = `
                <div class="history-item-main">
                    <div class="history-url" title="${escapeHtml(entry.url)}">${escapeHtml(entry.url)}</div>
                    <div class="history-meta">
                        <span><i class="ph ph-clock"></i> ${timeStr}</span>
                        <span><i class="ph ph-faders"></i> ${escapeHtml(entry.tone)}</span>
                        <span><i class="ph ph-translate"></i> ${escapeHtml(entry.language || 'English')}</span>
                        <span><i class="ph ph-list-numbers"></i> ${entry.totalTitles} titles</span>
                    </div>
                </div>
                <div class="history-actions">
                    <button class="history-view-btn csv-btn" data-index="${index}">
                        <i class="ph ph-eye"></i> View
                    </button>
                    <button class="history-delete-btn csv-btn" data-index="${index}" style="background: rgba(239, 68, 68, 0.1); color: #ef4444; border-color: rgba(239, 68, 68, 0.2);">
                        <i class="ph ph-trash"></i>
                    </button>
                </div>
            `;

            // View button - reload results
            item.querySelector(".history-view-btn").addEventListener("click", () => {
                const d = entry.data;
                document.getElementById("seo-list").innerHTML = "";
                document.getElementById("aeo-list").innerHTML = "";
                document.getElementById("geo-list").innerHTML = "";
                document.getElementById("pseo-list").innerHTML = "";
                globalCsvData = [ ["URL", "Category", "Title", "Meta Description"] ];

                appendToList("seo-list", d.seo_titles, entry.url, "SEO");
                appendToList("aeo-list", d.aeo_titles, entry.url, "AEO");
                appendToList("geo-list", d.geo_titles, entry.url, "GEO");
                appendToList("pseo-list", d.pseo_titles, entry.url, "Programmatic SEO");

                resultsSection.classList.remove("hidden");
                resultsSection.scrollIntoView({ behavior: "smooth" });
            });

            // Delete button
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

    downloadCsvBtn.addEventListener("click", () => {
        let csvContent = "";
        globalCsvData.forEach(row => {
            csvContent += row.join(",") + "\n";
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", "seo_titles_export.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    function escapeHtml(unsafe) {
        return unsafe.toString()
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    }
});
