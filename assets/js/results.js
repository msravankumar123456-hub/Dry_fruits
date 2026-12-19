/**
 * Results Page – Private Admin Dashboard
 * Enforces Supabase Auth login, relies on Postgres RLS for data protection,
 * aggregates all 9 product votes and groups Question 2 suggestions cleanly.
 */
(function () {
  const cfg = window.APP_CONFIG;
  const supabase = window.supabaseClient;

  // DOM references
  const authChecking = document.getElementById("auth-checking");
  const loginView = document.getElementById("login-view");
  const loginForm = document.getElementById("login-form");
  const emailInput = document.getElementById("admin-email");
  const passwordInput = document.getElementById("admin-password");
  const loginBtn = document.getElementById("login-btn");
  const loginBtnText = document.getElementById("login-btn-text");
  const loginSpinner = document.getElementById("login-spinner");
  const loginError = document.getElementById("login-error");
  const loginErrorText = document.getElementById("login-error-text");

  const unauthorizedView = document.getElementById("unauthorized-view");
  const unauthorizedText = document.getElementById("unauthorized-text");
  const unauthSignoutBtn = document.getElementById("unauth-signout-btn");

  const dashboardView = document.getElementById("dashboard-view");
  const dashboardError = document.getElementById("dashboard-error");
  const dashboardErrorText = document.getElementById("dashboard-error-text");
  const dashboardLoading = document.getElementById("dashboard-loading");
  const emptyState = document.getElementById("empty-state");
  const dashboardContent = document.getElementById("dashboard-content");
  const lastUpdated = document.getElementById("last-updated");

  const refreshBtn = document.getElementById("refresh-btn");
  const exportCsvBtn = document.getElementById("export-csv-btn");
  const signoutBtn = document.getElementById("signout-btn");

  // KPI elements
  const kpiTotal = document.getElementById("kpi-total");
  const kpiTotalMeta = document.getElementById("kpi-total-meta");
  const kpiMost = document.getElementById("kpi-most");
  const kpiMostMeta = document.getElementById("kpi-most-meta");
  const kpiLeast = document.getElementById("kpi-least");
  const kpiLeastMeta = document.getElementById("kpi-least-meta");
  const kpiTopSuggestion = document.getElementById("kpi-top-suggestion");
  const kpiTopSuggestionMeta = document.getElementById("kpi-top-suggestion-meta");

  // Analysis & suggestions elements
  const popularityList = document.getElementById("popularity-list");
  const suggestionsCountBadge = document.getElementById("suggestions-count-badge");
  const suggestionsTableWrap = document.getElementById("suggestions-table-wrap");
  const suggestionsTbody = document.getElementById("suggestions-tbody");
  const suggestionsTableEmpty = document.getElementById("suggestions-table-empty");
  const suggestionsChartWrap = document.getElementById("suggestions-chart-wrap");
  const suggestionsChartEmpty = document.getElementById("suggestions-chart-empty");
  const suggestionsChartBadge = document.getElementById("suggestions-chart-badge");

  let productsChartInstance = null;
  let suggestionsChartInstance = null;
  let currentRows = [];

  // Apply editable branding
  function applyBranding() {
    document.querySelectorAll("[data-business-name]").forEach((el) => {
      el.textContent = cfg.businessName;
    });
    document.querySelectorAll("[data-business-tagline]").forEach((el) => {
      el.textContent = cfg.businessTagline;
    });
    document.title = `Results Dashboard | ${cfg.businessName}`;
    const yearEl = document.getElementById("current-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  function isAdminUser(user) {
    return Boolean(
      user &&
        user.is_anonymous !== true &&
        user.app_metadata &&
        user.app_metadata.role === "admin"
    );
  }

  function showOnlySection(section) {
    authChecking.classList.add("hidden");
    loginView.classList.add("hidden");
    unauthorizedView.classList.add("hidden");
    dashboardView.classList.add("hidden");
    if (section) section.classList.remove("hidden");
  }

  function showLoginError(msg) {
    loginErrorText.textContent = msg;
    loginError.classList.remove("hidden");
  }

  function hideLoginError() {
    loginError.classList.add("hidden");
    loginErrorText.textContent = "";
  }

  function showDashboardError(msg) {
    dashboardErrorText.textContent = msg;
    dashboardError.classList.remove("hidden");
  }

  function hideDashboardError() {
    dashboardError.classList.add("hidden");
    dashboardErrorText.textContent = "";
  }

  function setLoginBusy(busy) {
    loginBtn.disabled = busy;
    loginBtnText.textContent = busy ? "Signing in..." : "Sign In to Dashboard";
    loginSpinner.classList.toggle("hidden", !busy);
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) return "0%";
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
  }

  function toTitleCase(text) {
    return text
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }

  /**
   * Canonical synonym map to group common dry fruit & seed spellings together cleanly.
   */
  const SUGGESTION_SYNONYMS = {
    blueberry: "Dried Blueberries",
    blueberries: "Dried Blueberries",
    "dried blueberry": "Dried Blueberries",
    "dried blueberries": "Dried Blueberries",
    "dry blueberry": "Dried Blueberries",
    "dry blueberries": "Dried Blueberries",
    cranberry: "Dried Cranberries",
    cranberries: "Dried Cranberries",
    "dried cranberry": "Dried Cranberries",
    "dried cranberries": "Dried Cranberries",
    "dry cranberry": "Dried Cranberries",
    "dry cranberries": "Dried Cranberries",
    apricot: "Apricots",
    apricots: "Apricots",
    "dried apricot": "Apricots",
    "dried apricots": "Apricots",
    "dry apricot": "Apricots",
    "dry apricots": "Apricots",
    khumani: "Apricots",
    mulberry: "Mulberries",
    mulberries: "Mulberries",
    "dried mulberry": "Mulberries",
    "dried mulberries": "Mulberries",
    shahtoot: "Mulberries",
    makhana: "Makhana (Fox Nuts)",
    "fox nut": "Makhana (Fox Nuts)",
    "fox nuts": "Makhana (Fox Nuts)",
    "lotus seed": "Makhana (Fox Nuts)",
    "lotus seeds": "Makhana (Fox Nuts)",
    "chia seed": "Chia Seeds",
    "chia seeds": "Chia Seeds",
    chia: "Chia Seeds",
    "flax seed": "Flax Seeds",
    "flax seeds": "Flax Seeds",
    flaxseed: "Flax Seeds",
    flaxseeds: "Flax Seeds",
    alsi: "Flax Seeds",
    "sesame seed": "Sesame Seeds",
    "sesame seeds": "Sesame Seeds",
    sesame: "Sesame Seeds",
    til: "Sesame Seeds",
    "hemp seed": "Hemp Seeds",
    "hemp seeds": "Hemp Seeds",
    "watermelon seed": "Watermelon Seeds",
    "watermelon seeds": "Watermelon Seeds",
    "melon seed": "Melon Seeds",
    "melon seeds": "Melon Seeds",
    magaz: "Melon Seeds",
    pecan: "Pecans",
    pecans: "Pecans",
    "pecan nut": "Pecans",
    "pecan nuts": "Pecans",
    hazelnut: "Hazelnuts",
    hazelnuts: "Hazelnuts",
    "hazel nut": "Hazelnuts",
    "hazel nuts": "Hazelnuts",
    macadamia: "Macadamia Nuts",
    "macadamia nut": "Macadamia Nuts",
    "macadamia nuts": "Macadamia Nuts",
    "brazil nut": "Brazil Nuts",
    "brazil nuts": "Brazil Nuts",
    "pine nut": "Pine Nuts",
    "pine nuts": "Pine Nuts",
    chilgoza: "Pine Nuts",
    charoli: "Charoli (Chironji)",
    chironji: "Charoli (Chironji)",
    "black raisin": "Black Raisins",
    "black raisins": "Black Raisins",
    munakka: "Black Raisins",
    peanut: "Peanuts",
    peanuts: "Peanuts",
    "dried mango": "Dried Mango",
    "dry mango": "Dried Mango",
    mango: "Dried Mango",
    "dried kiwi": "Dried Kiwi",
    "dry kiwi": "Dried Kiwi",
    kiwi: "Dried Kiwi",
    "dried cherry": "Dried Cherries",
    "dried cherries": "Dried Cherries",
    cherry: "Dried Cherries",
    cherries: "Dried Cherries",
    "dried strawberry": "Dried Strawberries",
    "dried strawberries": "Dried Strawberries",
    strawberry: "Dried Strawberries",
    strawberries: "Dried Strawberries",
    "dried pineapple": "Dried Pineapple",
    "dry pineapple": "Dried Pineapple",
    pineapple: "Dried Pineapple",
    "goji berry": "Goji Berries",
    "goji berries": "Goji Berries",
    "dried coconut": "Coconut Flakes",
    "coconut flakes": "Coconut Flakes",
    coconut: "Coconut Flakes",
    prune: "Prunes",
    prunes: "Prunes",
    "dried plum": "Prunes",
    "dried plums": "Prunes",
    "dry plum": "Prunes",
    "dry plums": "Prunes"
  };

  function normalizeSuggestionToken(raw) {
    const cleaned = raw
      .replace(/\s+/g, " ")
      .replace(/^[\s.,;:!?•\-–—"'()]+|[\s.,;:!?•\-–—"'()]+$/g, "")
      .trim();

    if (!cleaned || cleaned.length < 2) return null;

    const lower = cleaned.toLowerCase().replace(/\s+/g, " ");
    if (SUGGESTION_SYNONYMS[lower]) {
      return {
        key: SUGGESTION_SYNONYMS[lower].toLowerCase(),
        display: SUGGESTION_SYNONYMS[lower],
        raw: cleaned
      };
    }

    // Simple fallback: strip leading "dried "/"dry " only for matching if pluralized,
    // and fold basic English plural endings ("-ies" -> "-y", trailing "-s")
    const stemWords = lower
      .replace(/^(dried|dry)\s+/, "")
      .split(" ")
      .map((w) => {
        if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
        if (w.length > 3 && w.endsWith("es") && /(s|sh|ch|x|z)es$/.test(w)) return w.slice(0, -2);
        if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
        return w;
      })
      .join(" ");

    return {
      key: stemWords || lower,
      display: toTitleCase(lower),
      raw: cleaned
    };
  }

  function parseSuggestions(text) {
    if (!text || typeof text !== "string") return [];
    return text
      .split(/[,;\n/|&]+|\band\b/gi)
      .map((part) => normalizeSuggestionToken(part))
      .filter(Boolean);
  }

  function analyzeResponses(rows) {
    const total = rows.length;
    const productMap = new Map();

    cfg.products.forEach((p) => {
      productMap.set(p.id, {
        ...p,
        count: 0,
        percentage: 0
      });
    });

    const suggestionGroups = new Map();

    rows.forEach((row) => {
      // Count Question 1 selections (deduplicated per response)
      const uniqueProducts = new Set(Array.isArray(row.selected_products) ? row.selected_products : []);
      uniqueProducts.forEach((prodId) => {
        const entry = productMap.get(prodId);
        if (entry) entry.count += 1;
      });

      // Count Question 2 suggestions (grouped, deduplicated per respondent)
      const tokens = parseSuggestions(row.additional_suggestions);
      const seenKeysForRow = new Set();

      tokens.forEach((tok) => {
        if (seenKeysForRow.has(tok.key)) return;
        seenKeysForRow.add(tok.key);

        if (!suggestionGroups.has(tok.key)) {
          suggestionGroups.set(tok.key, {
            key: tok.key,
            display: tok.display,
            count: 0,
            percentage: 0,
            variants: new Set()
          });
        }

        const group = suggestionGroups.get(tok.key);
        group.count += 1;
        group.variants.add(tok.raw);
      });
    });

    const productStats = Array.from(productMap.values()).map((item) => ({
      ...item,
      percentage: total > 0 ? (item.count / total) * 100 : 0
    }));

    // Sort highest popularity to lowest; break ties alphabetically
    productStats.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const suggestionStats = Array.from(suggestionGroups.values())
      .map((g) => ({
        name: g.display,
        count: g.count,
        percentage: total > 0 ? (g.count / total) * 100 : 0,
        variants: Array.from(g.variants)
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    // Handle ties cleanly for most/least preferred
    const maxCount = productStats.length > 0 ? productStats[0].count : 0;
    const minCount = productStats.length > 0 ? productStats[productStats.length - 1].count : 0;
    const mostPreferred = productStats.filter((p) => p.count === maxCount);
    const leastPreferred = productStats.filter((p) => p.count === minCount);

    return {
      total,
      productStats,
      suggestionStats,
      mostPreferred,
      leastPreferred
    };
  }

  function renderSummary(stats) {
    kpiTotal.textContent = String(stats.total);
    kpiTotalMeta.textContent =
      stats.total === 1 ? "1 customer response" : `${stats.total} customer responses`;

    if (stats.mostPreferred.length > 0) {
      const names = stats.mostPreferred.map((p) => p.name);
      const top = stats.mostPreferred[0];
      kpiMost.textContent = names.length <= 2 ? names.join(" & ") : `${names[0]} (+${names.length - 1} tied)`;
      kpiMostMeta.textContent = `${top.count} votes (${formatPercent(top.percentage)})`;
    } else {
      kpiMost.textContent = "—";
      kpiMostMeta.textContent = "No votes yet";
    }

    if (stats.leastPreferred.length > 0) {
      const names = stats.leastPreferred.map((p) => p.name);
      const low = stats.leastPreferred[0];
      kpiLeast.textContent = names.length <= 2 ? names.join(" & ") : `${names[0]} (+${names.length - 1} tied)`;
      kpiLeastMeta.textContent = `${low.count} ${low.count === 1 ? "vote" : "votes"} (${formatPercent(low.percentage)})`;
    } else {
      kpiLeast.textContent = "—";
      kpiLeastMeta.textContent = "No votes yet";
    }

    if (stats.suggestionStats.length > 0) {
      const topCount = stats.suggestionStats[0].count;
      const topItems = stats.suggestionStats.filter((s) => s.count === topCount);
      kpiTopSuggestion.textContent =
        topItems.length === 1
          ? topItems[0].name
          : `${topItems[0].name} (+${topItems.length - 1} tied)`;
      kpiTopSuggestionMeta.textContent = `${topCount} ${topCount === 1 ? "suggestion" : "suggestions"} (${formatPercent(topItems[0].percentage)})`;
    } else {
      kpiTopSuggestion.textContent = "None yet";
      kpiTopSuggestionMeta.textContent = "No Question 2 entries";
    }
  }

  function renderPopularityList(stats) {
    popularityList.innerHTML = "";
    const fragment = document.createDocumentFragment();

    stats.productStats.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = idx < 6 ? "popularity-row top-pick" : "popularity-row";

      const rank = document.createElement("div");
      rank.className = "rank-num";
      rank.textContent = String(idx + 1);

      const prod = document.createElement("div");
      prod.className = "popularity-product";

      const thumb = document.createElement("img");
      thumb.className = "popularity-thumb";
      thumb.src = item.image;
      thumb.alt = item.name;
      thumb.loading = "lazy";

      const nameEl = document.createElement("span");
      nameEl.className = "popularity-name";
      nameEl.textContent = item.name;

      prod.appendChild(thumb);
      prod.appendChild(nameEl);

      const track = document.createElement("div");
      track.className = "progress-track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-valuenow", String(Math.round(item.percentage)));
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-label", `${item.name} popularity`);

      const fill = document.createElement("div");
      fill.className = "progress-fill";
      fill.style.width = `${Math.min(100, Math.max(0, item.percentage))}%`;
      track.appendChild(fill);

      const statsEl = document.createElement("div");
      statsEl.className = "popularity-stats";

      const pctEl = document.createElement("span");
      pctEl.className = "popularity-pct";
      pctEl.textContent = formatPercent(item.percentage);

      const countEl = document.createElement("span");
      countEl.className = "popularity-count";
      countEl.textContent = `${item.count} of ${stats.total}`;

      statsEl.appendChild(pctEl);
      statsEl.appendChild(countEl);

      row.appendChild(rank);
      row.appendChild(prod);
      row.appendChild(track);
      row.appendChild(statsEl);

      fragment.appendChild(row);
    });

    popularityList.appendChild(fragment);
  }

  function renderSuggestionsTable(stats) {
    const items = stats.suggestionStats;
    suggestionsCountBadge.textContent = items.length === 1 ? "1 item" : `${items.length} items`;

    if (items.length === 0) {
      suggestionsTableWrap.classList.add("hidden");
      suggestionsTableEmpty.classList.remove("hidden");
      return;
    }

    suggestionsTableEmpty.classList.add("hidden");
    suggestionsTableWrap.classList.remove("hidden");
    suggestionsTbody.innerHTML = "";

    const fragment = document.createDocumentFragment();
    items.forEach((item) => {
      const tr = document.createElement("tr");

      const tdName = document.createElement("td");
      const strong = document.createElement("strong");
      strong.textContent = item.name;
      tdName.appendChild(strong);

      if (item.variants.length > 1) {
        const alias = document.createElement("span");
        alias.className = "suggestion-aliases";
        alias.textContent = `Grouped from: ${item.variants.join(", ")}`;
        tdName.appendChild(alias);
      }

      const tdCount = document.createElement("td");
      tdCount.className = "num";
      tdCount.textContent =
        item.count === 1 ? "1 suggestion" : `${item.count} suggestions`;

      const tdPct = document.createElement("td");
      tdPct.className = "num";
      tdPct.textContent = formatPercent(item.percentage);

      const tdBar = document.createElement("td");
      tdBar.className = "mini-bar-cell";
      const track = document.createElement("div");
      track.className = "progress-track";
      const fill = document.createElement("div");
      fill.className = "progress-fill";
      fill.style.width = `${Math.min(100, Math.max(0, item.percentage))}%`;
      track.appendChild(fill);
      tdBar.appendChild(track);

      tr.appendChild(tdName);
      tr.appendChild(tdCount);
      tr.appendChild(tdPct);
      tr.appendChild(tdBar);
      fragment.appendChild(tr);
    });

    suggestionsTbody.appendChild(fragment);
  }

  function renderCharts(stats) {
    if (typeof window.Chart !== "function") {
      console.warn("Chart.js failed to load; skipping charts.");
      return;
    }

    const fontFamily = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

    // 1. All 9 Products Popularity Bar Chart
    const prodCanvas = document.getElementById("products-chart");
    if (productsChartInstance) {
      productsChartInstance.destroy();
    }

    const prodLabels = stats.productStats.map((p) => p.name);
    const prodCounts = stats.productStats.map((p) => p.count);
    const prodPcts = stats.productStats.map((p) => p.percentage);
    const prodColors = stats.productStats.map((_, idx) =>
      idx < 6 ? "#234b36" : "#9a6b45"
    );

    productsChartInstance = new window.Chart(prodCanvas, {
      type: "bar",
      data: {
        labels: prodLabels,
        datasets: [
          {
            label: "Customer Votes",
            data: prodCounts,
            backgroundColor: prodColors,
            borderRadius: 8,
            maxBarThickness: 44
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1a3828",
            padding: 10,
            cornerRadius: 8,
            titleFont: { family: fontFamily, weight: "700" },
            bodyFont: { family: fontFamily },
            callbacks: {
              label(ctx) {
                const count = ctx.parsed.y;
                const pct = prodPcts[ctx.dataIndex];
                return ` ${count} ${count === 1 ? "vote" : "votes"} (${formatPercent(pct)})`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: "#4e5a52",
              font: { family: fontFamily, size: 11, weight: "600" },
              maxRotation: 35,
              minRotation: 0
            }
          },
          y: {
            beginAtZero: true,
            suggestedMax: Math.max(5, stats.total),
            ticks: {
              precision: 0,
              color: "#707c74",
              font: { family: fontFamily, size: 11 }
            },
            grid: {
              color: "#ece7df"
            }
          }
        }
      }
    });

    // 2. Additional Product Suggestions Horizontal Bar Chart
    if (suggestionsChartInstance) {
      suggestionsChartInstance.destroy();
      suggestionsChartInstance = null;
    }

    const topSuggestions = stats.suggestionStats.slice(0, 8);
    if (topSuggestions.length === 0) {
      suggestionsChartWrap.classList.add("hidden");
      suggestionsChartEmpty.classList.remove("hidden");
      suggestionsChartBadge.textContent = "0 items";
      return;
    }

    suggestionsChartEmpty.classList.add("hidden");
    suggestionsChartWrap.classList.remove("hidden");
    suggestionsChartBadge.textContent =
      stats.suggestionStats.length > 8
        ? `Top 8 of ${stats.suggestionStats.length}`
        : `${topSuggestions.length} ${topSuggestions.length === 1 ? "item" : "items"}`;

    const sugCanvas = document.getElementById("suggestions-chart");
    suggestionsChartInstance = new window.Chart(sugCanvas, {
      type: "bar",
      data: {
        labels: topSuggestions.map((s) => s.name),
        datasets: [
          {
            label: "Suggestions",
            data: topSuggestions.map((s) => s.count),
            backgroundColor: "#6e472b",
            borderRadius: 7,
            maxBarThickness: 32
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#55351f",
            padding: 10,
            cornerRadius: 8,
            titleFont: { family: fontFamily, weight: "700" },
            bodyFont: { family: fontFamily },
            callbacks: {
              label(ctx) {
                const item = topSuggestions[ctx.dataIndex];
                return ` ${item.count} ${item.count === 1 ? "suggestion" : "suggestions"} (${formatPercent(item.percentage)})`;
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: {
              precision: 0,
              color: "#707c74",
              font: { family: fontFamily, size: 11 }
            },
            grid: {
              color: "#ece7df"
            }
          },
          y: {
            grid: { display: false },
            ticks: {
              color: "#4e5a52",
              font: { family: fontFamily, size: 12, weight: "600" }
            }
          }
        }
      }
    });
  }

  // Safely escape a cell for CSV and neutralize formula injection
  function csvCell(value) {
    let str = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      str = `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportCsv() {
    if (!currentRows.length) return;

    const header = [
      "Response ID",
      "Submitted At",
      "Selected Products",
      "Additional Suggestions"
    ];
    const lines = [header.map(csvCell).join(",")];

    currentRows.forEach((row) => {
      const selected = Array.isArray(row.selected_products)
        ? row.selected_products.join("; ")
        : "";
      lines.push(
        [
          row.id,
          row.submitted_at,
          selected,
          row.additional_suggestions || ""
        ]
          .map(csvCell)
          .join(",")
      );
    });

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `dry-fruits-survey-results-${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function loadResults() {
    if (!supabase) {
      showDashboardError("Supabase client is not initialized. Check assets/js/config.js.");
      return;
    }

    hideDashboardError();
    refreshBtn.disabled = true;
    dashboardLoading.classList.remove("hidden");
    emptyState.classList.add("hidden");
    dashboardContent.classList.add("hidden");

    try {
      const { data, error } = await supabase
        .from(cfg.surveyTable)
        .select("id, selected_products, additional_suggestions, submitted_at")
        .order("submitted_at", { ascending: false });

      if (error) throw error;

      currentRows = Array.isArray(data) ? data : [];
      exportCsvBtn.disabled = currentRows.length === 0;

      const timeStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
      lastUpdated.textContent = `Last updated: ${timeStr}`;

      if (currentRows.length === 0) {
        emptyState.classList.remove("hidden");
        return;
      }

      const stats = analyzeResponses(currentRows);
      renderSummary(stats);
      renderPopularityList(stats);
      renderSuggestionsTable(stats);
      dashboardContent.classList.remove("hidden");
      renderCharts(stats);
    } catch (err) {
      console.error("Failed to fetch survey results:", err);
      showDashboardError(
        "Unable to load survey results from Supabase. Please verify your admin permissions and try refreshing."
      );
    } finally {
      dashboardLoading.classList.add("hidden");
      refreshBtn.disabled = false;
    }
  }

  async function handleSession(session) {
    if (!session || !session.user) {
      currentRows = [];
      exportCsvBtn.disabled = true;
      showOnlySection(loginView);
      return;
    }

    if (!isAdminUser(session.user)) {
      currentRows = [];
      exportCsvBtn.disabled = true;
      unauthorizedText.textContent = `Signed in as ${session.user.email || "user"}, but this account does not have administrator access to view private survey results.`;
      showOnlySection(unauthorizedView);
      return;
    }

    showOnlySection(dashboardView);
    await loadResults();
  }

  async function handleLogin(event) {
    event.preventDefault();
    hideLoginError();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showLoginError("Please enter both your email address and password.");
      return;
    }

    if (!supabase) {
      showLoginError("Unable to connect to Supabase right now. Please refresh the page.");
      return;
    }

    setLoginBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        showLoginError(error.message || "Invalid email or password.");
        return;
      }

      passwordInput.value = "";
      await handleSession(data.session);
    } catch (err) {
      console.error("Admin login failed:", err);
      showLoginError("Login failed. Please check your connection and try again.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    if (productsChartInstance) {
      productsChartInstance.destroy();
      productsChartInstance = null;
    }
    if (suggestionsChartInstance) {
      suggestionsChartInstance.destroy();
      suggestionsChartInstance = null;
    }
    currentRows = [];
    exportCsvBtn.disabled = true;
    showOnlySection(loginView);
  }

  async function init() {
    applyBranding();

    loginForm.addEventListener("submit", handleLogin);
    refreshBtn.addEventListener("click", loadResults);
    exportCsvBtn.addEventListener("click", exportCsv);
    signoutBtn.addEventListener("click", handleSignOut);
    unauthSignoutBtn.addEventListener("click", handleSignOut);

    if (!supabase) {
      showOnlySection(loginView);
      showLoginError("Supabase failed to initialize. Please refresh the page.");
      return;
    }

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      await handleSession(data.session);
    } catch (err) {
      console.error("Session check error:", err);
      showOnlySection(loginView);
    }
  }

  init();
})();
