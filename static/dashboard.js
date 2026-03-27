document.addEventListener("DOMContentLoaded", () => {
    const themeToggle = document.getElementById("theme-toggle");

    // ── Theme ──
    function applyTheme(theme) {
        document.documentElement.setAttribute("data-theme", theme);
        localStorage.setItem("theme", theme);
        themeToggle.querySelector("i").className = theme === "light" ? "ph ph-sun" : "ph ph-moon";
    }
    applyTheme(localStorage.getItem("theme") || "dark");
    themeToggle.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "dark" ? "light" : "dark");
    });

    // ── Supabase ──
    const sbUrl = document.querySelector('meta[name="supabase-url"]')?.content;
    const sbKey = document.querySelector('meta[name="supabase-anon-key"]')?.content;

    if (!sbUrl || !sbKey || sbUrl === "" || sbKey === "") {
        document.getElementById("dash-not-logged-in").classList.remove("hidden");
        return;
    }

    const supabase = window.supabase.createClient(sbUrl, sbKey);

    async function init() {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            document.getElementById("dash-not-logged-in").classList.remove("hidden");
            document.getElementById("stats-row").classList.add("hidden");
            return;
        }

        const userId = session.user.id;

        document.getElementById("logout-btn").addEventListener("click", async () => {
            await supabase.auth.signOut();
            window.location.href = "/";
        });

        // Load generations
        const { data: generations, error: genErr } = await supabase
            .from("generations")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(100);

        // Load title snapshots
        const { data: snapshots, error: snapErr } = await supabase
            .from("title_snapshots")
            .select("*")
            .eq("user_id", userId)
            .order("checked_at", { ascending: false })
            .limit(500);

        // Stats
        const gens = generations || [];
        const snaps = snapshots || [];
        const totalTitles = gens.reduce((sum, g) => sum + (g.total_titles || 0), 0);
        const uniqueUrls = new Set(gens.map(g => g.url)).size;
        const trackedUrls = new Set(snaps.map(s => s.url)).size;

        document.getElementById("stat-generations").textContent = gens.length;
        document.getElementById("stat-titles").textContent = totalTitles;
        document.getElementById("stat-urls").textContent = uniqueUrls;
        document.getElementById("stat-tracked").textContent = trackedUrls;

        // Render generation history
        renderDashHistory(gens);

        // Render trend tracker
        renderTrends(snaps);
    }

    function renderDashHistory(generations) {
        const container = document.getElementById("dash-history-list");
        const empty = document.getElementById("dash-history-empty");

        if (!generations || generations.length === 0) {
            empty.classList.remove("hidden");
            return;
        }

        empty.classList.add("hidden");
        container.innerHTML = "";

        generations.forEach(gen => {
            const date = new Date(gen.created_at);
            const timeStr = date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) +
                " at " + date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

            const item = document.createElement("div");
            item.className = "history-item";
            item.innerHTML = `
                <div class="history-item-main">
                    <div class="history-url" title="${escapeHtml(gen.url)}">${escapeHtml(gen.url)}</div>
                    <div class="history-meta">
                        <span><i class="ph ph-clock"></i> ${timeStr}</span>
                        <span><i class="ph ph-faders"></i> ${escapeHtml(gen.tone || "Default")}</span>
                        <span><i class="ph ph-translate"></i> ${escapeHtml(gen.language || "English")}</span>
                        <span><i class="ph ph-list-numbers"></i> ${gen.total_titles || 0} titles</span>
                    </div>
                </div>
            `;
            container.appendChild(item);
        });
    }

    function renderTrends(snapshots) {
        const container = document.getElementById("trend-list");
        const empty = document.getElementById("trend-empty");

        if (!snapshots || snapshots.length === 0) {
            empty.classList.remove("hidden");
            return;
        }

        empty.classList.add("hidden");

        // Group by URL
        const byUrl = {};
        snapshots.forEach(s => {
            if (!byUrl[s.url]) byUrl[s.url] = [];
            byUrl[s.url].push(s);
        });

        container.innerHTML = "";

        Object.entries(byUrl).forEach(([url, snaps]) => {
            // Sort by date ascending
            snaps.sort((a, b) => new Date(a.checked_at) - new Date(b.checked_at));

            const card = document.createElement("div");
            card.className = "trend-card";

            const titleChanged = snaps.length > 1 && snaps[0].page_title !== snaps[snaps.length - 1].page_title;

            let timelineHtml = "";
            let lastTitle = "";
            snaps.forEach(s => {
                const date = new Date(s.checked_at);
                const dateStr = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
                const changed = lastTitle && lastTitle !== s.page_title;
                timelineHtml += `
                    <div class="trend-entry ${changed ? "trend-changed" : ""}">
                        <div class="trend-date">${dateStr}</div>
                        <div class="trend-title-text">${escapeHtml(s.page_title || "(no title)")}</div>
                        ${changed ? '<span class="trend-change-badge">Changed</span>' : ""}
                    </div>
                `;
                lastTitle = s.page_title;
            });

            card.innerHTML = `
                <div class="trend-url">
                    ${titleChanged ? '<i class="ph ph-warning-circle" style="color:#eab308;"></i>' : '<i class="ph ph-check-circle" style="color:#22c55e;"></i>'}
                    <span>${escapeHtml(url)}</span>
                    <span class="badge" style="font-size:0.65rem;">${snaps.length} checks</span>
                </div>
                <div class="trend-timeline">${timelineHtml}</div>
            `;
            container.appendChild(card);
        });
    }

    function escapeHtml(unsafe) {
        return (unsafe || "").toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }

    init();
});
