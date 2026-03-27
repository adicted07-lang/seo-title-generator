document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("url-form");
    const input = document.getElementById("urls-input");
    const btn = document.getElementById("generate-btn");
    const errorMsg = document.getElementById("error-message");
    const loadingState = document.getElementById("loading-state");
    const resultsSection = document.getElementById("results-section");
    const downloadCsvBtn = document.getElementById("download-csv-btn");

    let globalCsvData = [];

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const rawUrls = input.value;
        const urls = rawUrls.split("\n").map(u => u.trim()).filter(u => u);
        if (urls.length === 0) return;

        const toneValue = document.getElementById("tone-select").value;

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
                    body: JSON.stringify({ url: url, tone: toneValue })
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

            } catch (err) {
                // Show inline error for this specific URL inside the SEO column
                const ul = document.getElementById("seo-list");
                const li = document.createElement("li");
                li.className = "title-item";
                li.innerHTML = `
                    <div class="source-url" title="${url}">${escapeHtml(url)}</div>
                    <div class="title-text" style="color:#ef4444;">Failed to generate titles</div>
                    <div class="desc-text">${escapeHtml(err.message)}</div>
                `;
                ul.appendChild(li);
                hasSuccess = true; // Still show results area to see the error
            }
        }
        
        // Show results
        loadingState.classList.add("hidden");
        if (hasSuccess) {
            resultsSection.classList.remove("hidden");
        }
        btn.disabled = false;
        btn.innerHTML = `<span class="btn-text">Generate Titles & Meta Descriptions</span><i class="ph ph-magic-wand"></i>`;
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
            
            // Push to CSV structure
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

            // Copy to clipboard functionality
            const copyBtn = li.querySelector(".copy-btn");
            copyBtn.addEventListener("click", () => {
                const textToCopy = `Title: ${titleText}\nDescription: ${descText}`;
                navigator.clipboard.writeText(textToCopy).then(() => {
                    const icon = copyBtn.querySelector("i");
                    const text = copyBtn.querySelector("span");
                    
                    icon.className = "ph ph-check";
                    icon.style.color = "#4ade80"; // success green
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
