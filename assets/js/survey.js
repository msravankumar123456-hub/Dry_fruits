/**
 * Home Page – Customer Survey logic
 * Connects Question 1 and Question 2 securely to Supabase.
 */
(function () {
  const cfg = window.APP_CONFIG;
  const supabase = window.supabaseClient;

  const STORAGE_KEY_SUBMITTED = "dryfruits_survey_submitted_v1";
  const STORAGE_KEY_PENDING_ID = "dryfruits_survey_pending_id_v1";

  // DOM references
  const productGrid = document.getElementById("product-grid");
  const selectionCounter = document.getElementById("selection-counter");
  const form = document.getElementById("survey-form");
  const q1Block = document.getElementById("q1-block");
  const suggestionsInput = document.getElementById("additional-suggestions");
  const charCount = document.getElementById("char-count");
  const submitBtn = document.getElementById("submit-btn");
  const submitBtnText = document.getElementById("submit-btn-text");
  const submitSpinner = document.getElementById("submit-spinner");
  const errorBox = document.getElementById("survey-error");
  const errorText = document.getElementById("survey-error-text");
  const thankYouView = document.getElementById("thank-you-view");
  const thankYouMessage = document.getElementById("thank-you-message");
  const submittedSummary = document.getElementById("submitted-summary");
  const submittedChips = document.getElementById("submitted-chips");
  const submittedSuggestionWrap = document.getElementById("submitted-suggestion-wrap");
  const submittedSuggestionText = document.getElementById("submitted-suggestion-text");
  const newResponseBtn = document.getElementById("new-response-btn");

  let isSubmitting = false;

  // Apply editable business name & year
  function applyBranding() {
    document.querySelectorAll("[data-business-name]").forEach((el) => {
      el.textContent = cfg.businessName;
    });
    document.querySelectorAll("[data-business-tagline]").forEach((el) => {
      el.textContent = cfg.businessTagline;
    });
    document.title = `Customer Survey | ${cfg.businessName}`;
    const yearEl = document.getElementById("current-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  // Generate a UUID for idempotent duplicate-submission protection
  function generateUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    // Fallback UUID v4 generator
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getOrCreatePendingId() {
    try {
      let existing = sessionStorage.getItem(STORAGE_KEY_PENDING_ID);
      if (!existing) {
        existing = generateUuid();
        sessionStorage.setItem(STORAGE_KEY_PENDING_ID, existing);
      }
      return existing;
    } catch {
      return generateUuid();
    }
  }

  function clearPendingId() {
    try {
      sessionStorage.removeItem(STORAGE_KEY_PENDING_ID);
    } catch {
      // ignore storage restrictions
    }
  }

  function saveSubmittedState(products, suggestion) {
    try {
      sessionStorage.setItem(
        STORAGE_KEY_SUBMITTED,
        JSON.stringify({
          products,
          suggestion,
          submittedAt: new Date().toISOString()
        })
      );
    } catch {
      // ignore storage restrictions
    }
  }

  function getSubmittedState() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY_SUBMITTED);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearSubmittedState() {
    try {
      sessionStorage.removeItem(STORAGE_KEY_SUBMITTED);
    } catch {
      // ignore storage restrictions
    }
  }

  function showError(message) {
    errorText.textContent = message;
    errorBox.classList.remove("hidden");
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function hideError() {
    errorBox.classList.add("hidden");
    errorText.textContent = "";
  }

  function setSubmittingState(busy) {
    isSubmitting = busy;
    submitBtn.disabled = busy;
    if (busy) {
      submitBtnText.textContent = "Submitting...";
      submitSpinner.classList.remove("hidden");
    } else {
      submitBtnText.textContent = "Submit Survey";
      submitSpinner.classList.add("hidden");
    }
  }

  function getSelectedProducts() {
    const checked = productGrid.querySelectorAll('input[type="checkbox"]:checked');
    return Array.from(checked).map((input) => input.value);
  }

  function updateSelectionUI() {
    const count = getSelectedProducts().length;
    selectionCounter.textContent = `${count} selected`;
    selectionCounter.classList.toggle("has-selection", count > 0);
    if (count > 0) {
      hideError();
    }
  }

  // Render the 9 product selection cards safely using DOM APIs
  function renderProductCards() {
    const fragment = document.createDocumentFragment();

    cfg.products.forEach((product, index) => {
      const checkboxId = `product-${index}`;
      const label = document.createElement("label");
      label.className = "product-card";
      label.setAttribute("for", checkboxId);

      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = checkboxId;
      input.name = "products";
      input.value = product.id;
      input.className = "product-checkbox";

      const imgWrap = document.createElement("div");
      imgWrap.className = "product-image-wrap";

      const img = document.createElement("img");
      img.src = product.image;
      img.alt = product.alt;
      img.loading = index < 6 ? "eager" : "lazy";

      const checkBadge = document.createElement("span");
      checkBadge.className = "check-badge";
      checkBadge.setAttribute("aria-hidden", "true");
      checkBadge.innerHTML =
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

      imgWrap.appendChild(img);
      imgWrap.appendChild(checkBadge);

      const info = document.createElement("div");
      info.className = "product-info";

      const nameEl = document.createElement("span");
      nameEl.className = "product-name";
      nameEl.textContent = product.name;
      info.appendChild(nameEl);

      if (product.localName) {
        const localEl = document.createElement("span");
        localEl.className = "product-local";
        localEl.textContent = product.localName;
        info.appendChild(localEl);
      }

      label.appendChild(input);
      label.appendChild(imgWrap);
      label.appendChild(info);

      input.addEventListener("change", () => {
        label.classList.toggle("selected", input.checked);
        updateSelectionUI();
      });

      fragment.appendChild(label);
    });

    productGrid.innerHTML = "";
    productGrid.appendChild(fragment);
  }

  function showThankYou(products, suggestion, isReturning) {
    hideError();
    form.classList.add("hidden");
    thankYouView.classList.remove("hidden");

    thankYouMessage.textContent = isReturning
      ? "We already received your survey response from this session. Thank you for helping us create the perfect dry fruits mix!"
      : "Your preferences have been saved safely. We'll use everyone's votes to choose the best 5 to 6 products for our mixed dry fruits pack!";

    if (Array.isArray(products) && products.length > 0) {
      submittedChips.innerHTML = "";
      products.forEach((id) => {
        const meta = cfg.products.find((p) => p.id === id);
        const chip = document.createElement("span");
        chip.className = "chip";
        chip.textContent = meta ? meta.displayLabel : id;
        submittedChips.appendChild(chip);
      });

      if (suggestion && suggestion.trim()) {
        submittedSuggestionWrap.classList.remove("hidden");
        submittedSuggestionText.textContent = suggestion.trim();
      } else {
        submittedSuggestionWrap.classList.add("hidden");
        submittedSuggestionText.textContent = "";
      }

      submittedSummary.classList.remove("hidden");
    } else {
      submittedSummary.classList.add("hidden");
    }

    thankYouView.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetFormForNewSubmission() {
    clearSubmittedState();
    clearPendingId();
    form.reset();
    productGrid.querySelectorAll(".product-card").forEach((card) => {
      card.classList.remove("selected");
    });
    charCount.textContent = "0 / 500";
    updateSelectionUI();
    thankYouView.classList.add("hidden");
    form.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    hideError();

    const selectedProducts = [...new Set(getSelectedProducts())];
    const suggestion = suggestionsInput.value.trim();

    if (selectedProducts.length === 0) {
      showError("Please select at least one dry fruit or seed in Question 1 before submitting.");
      q1Block.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (suggestion.length > 500) {
      showError("Please keep your additional suggestion under 500 characters.");
      suggestionsInput.focus();
      return;
    }

    if (!supabase) {
      showError("Unable to connect to the survey database right now. Please refresh the page and try again.");
      return;
    }

    const clientSubmissionId = getOrCreatePendingId();
    setSubmittingState(true);

    try {
      // Do not call .select() after .insert() because public anon users have INSERT-only permission.
      const { error } = await supabase.from(cfg.surveyTable).insert({
        client_submission_id: clientSubmissionId,
        selected_products: selectedProducts,
        additional_suggestions: suggestion.length > 0 ? suggestion : null
      });

      if (error) {
        // Postgres unique violation (23505) means this exact submission was already saved
        if (error.code === "23505") {
          saveSubmittedState(selectedProducts, suggestion);
          clearPendingId();
          showThankYou(selectedProducts, suggestion, true);
          return;
        }
        throw error;
      }

      saveSubmittedState(selectedProducts, suggestion);
      clearPendingId();
      showThankYou(selectedProducts, suggestion, false);
    } catch (err) {
      console.error("Survey submission failed:", err);
      showError(
        "Sorry, we couldn't save your response right now. Please check your internet connection and try again."
      );
    } finally {
      setSubmittingState(false);
    }
  }

  function init() {
    applyBranding();
    renderProductCards();
    updateSelectionUI();

    suggestionsInput.addEventListener("input", () => {
      const len = suggestionsInput.value.length;
      charCount.textContent = `${len} / 500`;
    });

    form.addEventListener("submit", handleSubmit);
    newResponseBtn.addEventListener("click", resetFormForNewSubmission);

    // If user already submitted during this session, prevent accidental duplicate submit on refresh
    const previous = getSubmittedState();
    if (previous) {
      showThankYou(previous.products, previous.suggestion, true);
    }
  }

  init();
})();
