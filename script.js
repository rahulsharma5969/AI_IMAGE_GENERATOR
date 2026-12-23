(() => {
  "use strict";

  // ===========================
  // Constants & Configuration
  // ===========================
  const STORAGE_KEYS = {
    theme: "prism_studio_theme",
    apiKey: "prism_studio_openai_key",
    rememberKey: "prism_studio_remember_key",
    provider: "prism_studio_provider",
    gallery: "prism_studio_gallery",
  };

  const MAX_PERSISTED_IMAGES = 18;
  const OPENAI_IMAGES_URL = "https://api.openai.com/v1/images/generations";
  const POLLINATIONS_BASE_URL = "https://image.pollinations.ai/prompt/";

  const STYLE_MODIFIERS = {
    none: "",
    photorealistic: "ultra-detailed photorealistic photography, natural lighting, shallow depth of field, 35mm lens",
    "digital-art": "polished digital illustration, vibrant colors, crisp brushwork, concept art",
    cinematic: "cinematic film still, dramatic lighting, atmospheric haze, anamorphic depth, rich color grading",
    anime: "high-craft anime illustration, expressive linework, luminous cel shading, detailed background art",
    "3d-render": "stylized 3D render, global illumination, soft shadows, tactile materials, studio lighting",
    watercolor: "hand-painted watercolor illustration, soft pigment washes, textured cold-press paper, organic edges",
    minimalist: "clean minimalist composition, balanced negative space, harmonious muted palette, modern editorial design",
  };

  const SURPRISE_PROMPTS = [
    "A sunlit glass greenhouse floating above misty alpine peaks at dawn, calm architectural photography",
    "A cozy futuristic ramen stall tucked into a rain-slicked alley, warm paper lanterns reflecting on stone",
    "An origami whale gliding slowly through a starry indigo nebula, delicate glowing paper folds",
    "A vintage mechanical observatory inside a hollow redwood tree, brass gears and shafts of golden light",
    "A ceramic teacup filled with a miniature coastal lighthouse and swirling turquoise waves, studio macro shot",
    "An astronaut sketching wildflowers on a quiet pastel-pink alien plateau under two crescent moons",
    "A floating botanical library with spiraling cedar staircases and floating glass terrariums, soft afternoon sun",
    "A sleek electric train crossing a mossy stone viaduct over an emerald fjord during golden hour",
  ];

  const ENHANCEMENT_PHRASES = [
    "balanced composition",
    "rich natural lighting",
    "fine surface detail",
    "high visual clarity",
  ];

  const MODEL_OPTIONS = {
    pollinations: [
      { value: "flux", label: "Flux (Default)" },
      { value: "turbo", label: "Turbo (Fast)" },
    ],
    openai: [
      { value: "dall-e-3", label: "DALL·E 3" },
      { value: "gpt-image-1", label: "GPT Image 1" },
      { value: "dall-e-2", label: "DALL·E 2" },
    ],
    demo: [{ value: "canvas-synth", label: "Local Abstract Synth" }],
  };

  const SIZE_OPTIONS = {
    "dall-e-3": [
      { value: "1024x1024", label: "Square (1024 × 1024)" },
      { value: "1792x1024", label: "Landscape (1792 × 1024)" },
      { value: "1024x1792", label: "Portrait (1024 × 1792)" },
    ],
    "gpt-image-1": [
      { value: "1024x1024", label: "Square (1024 × 1024)" },
      { value: "1536x1024", label: "Landscape (1536 × 1024)" },
      { value: "1024x1536", label: "Portrait (1024 × 1536)" },
    ],
    "dall-e-2": [
      { value: "1024x1024", label: "Large (1024 × 1024)" },
      { value: "512x512", label: "Medium (512 × 512)" },
      { value: "256x256", label: "Small (256 × 256)" },
    ],
    default: [
      { value: "1024x1024", label: "Square (1024 × 1024)" },
      { value: "1344x768", label: "Landscape (16:9)" },
      { value: "768x1344", label: "Portrait (9:16)" },
    ],
  };

  // ===========================
  // Application State
  // ===========================
  const state = {
    apiKey: "",
    rememberKey: true,
    provider: "pollinations",
    selectedStyle: "none",
    gallery: [],
    isGenerating: false,
    lightboxIndex: -1,
  };

  // ===========================
  // DOM References
  // ===========================
  const dom = {
    html: document.documentElement,
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    providerStatusBtn: document.getElementById("providerStatusBtn"),
    providerStatusDot: document.getElementById("providerStatusDot"),
    providerStatusText: document.getElementById("providerStatusText"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),

    form: document.getElementById("generateForm"),
    promptInput: document.getElementById("promptInput"),
    charCount: document.getElementById("charCount"),
    surpriseBtn: document.getElementById("surpriseBtn"),
    enhanceBtn: document.getElementById("enhanceBtn"),
    clearPromptBtn: document.getElementById("clearPromptBtn"),
    styleChips: document.getElementById("styleChips"),

    providerSelect: document.getElementById("providerSelect"),
    modelSelect: document.getElementById("modelSelect"),
    sizeSelect: document.getElementById("sizeSelect"),
    qualityGroup: document.getElementById("qualityGroup"),
    qualitySelect: document.getElementById("qualitySelect"),
    countSelect: document.getElementById("countSelect"),
    generateBtn: document.getElementById("generateBtn"),
    btnLabel: document.querySelector("#generateBtn .btn-label"),

    statusBanner: document.getElementById("statusBanner"),
    statusBannerText: document.getElementById("statusBannerText"),
    dismissBannerBtn: document.getElementById("dismissBannerBtn"),

    galleryCount: document.getElementById("galleryCount"),
    clearGalleryBtn: document.getElementById("clearGalleryBtn"),
    emptyState: document.getElementById("emptyState"),
    samplePrompts: document.getElementById("samplePrompts"),
    galleryGrid: document.getElementById("galleryGrid"),

    settingsModal: document.getElementById("settingsModal"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    toggleKeyVisibility: document.getElementById("toggleKeyVisibility"),
    rememberKeyCheckbox: document.getElementById("rememberKeyCheckbox"),
    removeKeyBtn: document.getElementById("removeKeyBtn"),
    saveSettingsBtn: document.getElementById("saveSettingsBtn"),

    lightboxModal: document.getElementById("lightboxModal"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxMeta: document.getElementById("lightboxMeta"),
    lightboxPrompt: document.getElementById("lightboxPrompt"),
    lightboxPrevBtn: document.getElementById("lightboxPrevBtn"),
    lightboxNextBtn: document.getElementById("lightboxNextBtn"),
    lightboxDownloadBtn: document.getElementById("lightboxDownloadBtn"),
    lightboxCopyBtn: document.getElementById("lightboxCopyBtn"),
    lightboxReuseBtn: document.getElementById("lightboxReuseBtn"),
    lightboxDeleteBtn: document.getElementById("lightboxDeleteBtn"),

    toastContainer: document.getElementById("toastContainer"),
  };

  // ===========================
  // Initialization
  // ===========================
  function init() {
    loadPreferences();
    renderSamplePrompts();
    syncProviderControls();
    updateProviderBadge();
    updateCharCount();
    renderGallery();
    bindEvents();
  }

  function loadPreferences() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    if (savedTheme === "light" || savedTheme === "dark") {
      dom.html.setAttribute("data-theme", savedTheme);
    }

    const remember = localStorage.getItem(STORAGE_KEYS.rememberKey);
    state.rememberKey = remember !== "false";
    dom.rememberKeyCheckbox.checked = state.rememberKey;

    const savedKey = localStorage.getItem(STORAGE_KEYS.apiKey) || "";
    if (savedKey) {
      state.apiKey = savedKey;
      dom.apiKeyInput.value = savedKey;
    }

    const savedProvider = localStorage.getItem(STORAGE_KEYS.provider);
    if (savedProvider && MODEL_OPTIONS[savedProvider]) {
      state.provider = savedProvider;
    } else if (state.apiKey) {
      state.provider = "openai";
    }
    dom.providerSelect.value = state.provider;

    try {
      const rawGallery = localStorage.getItem(STORAGE_KEYS.gallery);
      if (rawGallery) {
        const parsed = JSON.parse(rawGallery);
        if (Array.isArray(parsed)) {
          state.gallery = parsed.filter(
            (item) => item && typeof item.src === "string" && typeof item.prompt === "string"
          );
        }
      }
    } catch {
      state.gallery = [];
    }
  }

  function persistGallery() {
    // Only persist compact URLs or reasonably sized data URLs so localStorage doesn't overflow.
    const candidates = state.gallery.slice(0, MAX_PERSISTED_IMAGES);
    for (let limit = candidates.length; limit >= 0; limit -= 1) {
      try {
        localStorage.setItem(STORAGE_KEYS.gallery, JSON.stringify(candidates.slice(0, limit)));
        return;
      } catch {
        // Storage quota exceeded; retry with fewer items.
      }
    }
  }

  // ===========================
  // Event Binding
  // ===========================
  function bindEvents() {
    dom.themeToggleBtn.addEventListener("click", toggleTheme);

    dom.openSettingsBtn.addEventListener("click", openSettingsModal);
    dom.providerStatusBtn.addEventListener("click", openSettingsModal);
    dom.toggleKeyVisibility.addEventListener("click", toggleApiKeyVisibility);
    dom.saveSettingsBtn.addEventListener("click", saveSettings);
    dom.removeKeyBtn.addEventListener("click", removeSavedApiKey);

    dom.promptInput.addEventListener("input", updateCharCount);
    dom.promptInput.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        dom.form.requestSubmit();
      }
    });

    dom.surpriseBtn.addEventListener("click", insertSurprisePrompt);
    dom.enhanceBtn.addEventListener("click", enhancePrompt);
    dom.clearPromptBtn.addEventListener("click", () => {
      dom.promptInput.value = "";
      updateCharCount();
      dom.promptInput.focus();
    });

    dom.styleChips.addEventListener("click", (event) => {
      const chip = event.target.closest(".chip");
      if (!chip) return;
      state.selectedStyle = chip.dataset.style || "none";
      dom.styleChips.querySelectorAll(".chip").forEach((el) => {
        el.classList.toggle("active", el === chip);
      });
    });

    dom.providerSelect.addEventListener("change", () => {
      state.provider = dom.providerSelect.value;
      localStorage.setItem(STORAGE_KEYS.provider, state.provider);
      syncProviderControls();
      updateProviderBadge();
      hideBanner();
    });

    dom.modelSelect.addEventListener("change", syncModelControls);
    dom.form.addEventListener("submit", handleGenerateSubmit);
    dom.dismissBannerBtn.addEventListener("click", hideBanner);
    dom.clearGalleryBtn.addEventListener("click", handleClearGallery);

    // Close modals via close buttons or backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });

    [dom.settingsModal, dom.lightboxModal].forEach((backdrop) => {
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    // Lightbox actions
    dom.lightboxPrevBtn.addEventListener("click", () => stepLightbox(-1));
    dom.lightboxNextBtn.addEventListener("click", () => stepLightbox(1));
    dom.lightboxDownloadBtn.addEventListener("click", () => {
      const item = state.gallery[state.lightboxIndex];
      if (item) downloadImage(item);
    });
    dom.lightboxCopyBtn.addEventListener("click", () => {
      const item = state.gallery[state.lightboxIndex];
      if (item) copyPrompt(item.prompt);
    });
    dom.lightboxReuseBtn.addEventListener("click", () => {
      const item = state.gallery[state.lightboxIndex];
      if (item) {
        reusePrompt(item.prompt);
        closeModal("lightboxModal");
      }
    });
    dom.lightboxDeleteBtn.addEventListener("click", () => {
      const item = state.gallery[state.lightboxIndex];
      if (!item) return;
      deleteImageById(item.id);
      if (state.gallery.length === 0) {
        closeModal("lightboxModal");
      } else {
        state.lightboxIndex = Math.min(state.lightboxIndex, state.gallery.length - 1);
        updateLightboxView();
      }
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (!dom.lightboxModal.hidden) closeModal("lightboxModal");
        if (!dom.settingsModal.hidden) closeModal("settingsModal");
      } else if (!dom.lightboxModal.hidden) {
        if (event.key === "ArrowLeft") stepLightbox(-1);
        if (event.key === "ArrowRight") stepLightbox(1);
      }
    });
  }

  // ===========================
  // Theme & Settings
  // ===========================
  function toggleTheme() {
    const next = dom.html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    dom.html.setAttribute("data-theme", next);
    localStorage.setItem(STORAGE_KEYS.theme, next);
  }

  function openSettingsModal() {
    dom.apiKeyInput.value = state.apiKey;
    dom.rememberKeyCheckbox.checked = state.rememberKey;
    dom.apiKeyInput.type = "password";
    dom.toggleKeyVisibility.textContent = "Show";
    dom.settingsModal.hidden = false;
    dom.apiKeyInput.focus();
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.hidden = true;
    if (modalId === "lightboxModal") state.lightboxIndex = -1;
  }

  function toggleApiKeyVisibility() {
    const isPassword = dom.apiKeyInput.type === "password";
    dom.apiKeyInput.type = isPassword ? "text" : "password";
    dom.toggleKeyVisibility.textContent = isPassword ? "Hide" : "Show";
  }

  function saveSettings() {
    const trimmedKey = dom.apiKeyInput.value.trim();
    if (trimmedKey && !trimmedKey.startsWith("sk-")) {
      showToast("OpenAI API keys typically start with 'sk-'.", "error");
      return;
    }

    state.apiKey = trimmedKey;
    state.rememberKey = dom.rememberKeyCheckbox.checked;
    localStorage.setItem(STORAGE_KEYS.rememberKey, String(state.rememberKey));

    if (state.rememberKey && state.apiKey) {
      localStorage.setItem(STORAGE_KEYS.apiKey, state.apiKey);
    } else {
      localStorage.removeItem(STORAGE_KEYS.apiKey);
    }

    if (state.apiKey && state.provider !== "openai") {
      state.provider = "openai";
      dom.providerSelect.value = "openai";
      localStorage.setItem(STORAGE_KEYS.provider, "openai");
      syncProviderControls();
    }

    updateProviderBadge();
    hideBanner();
    closeModal("settingsModal");
    showToast(state.apiKey ? "OpenAI API key saved." : "Settings updated.", "success");
  }

  function removeSavedApiKey() {
    state.apiKey = "";
    dom.apiKeyInput.value = "";
    localStorage.removeItem(STORAGE_KEYS.apiKey);
    updateProviderBadge();
    showToast("Saved API key removed.", "success");
  }

  function updateProviderBadge() {
    dom.providerStatusDot.className = "status-dot";
    if (state.provider === "openai") {
      if (state.apiKey) {
        dom.providerStatusDot.classList.add("connected");
        dom.providerStatusText.textContent = "OpenAI Connected";
      } else {
        dom.providerStatusDot.classList.add("missing");
        dom.providerStatusText.textContent = "Add OpenAI Key";
      }
    } else if (state.provider === "demo") {
      dom.providerStatusDot.classList.add("demo");
      dom.providerStatusText.textContent = "Offline Demo";
    } else {
      dom.providerStatusText.textContent = "Free AI Mode";
    }
  }

  // ===========================
  // Control Synchronization
  // ===========================
  function populateSelect(selectEl, options, preferredValue) {
    selectEl.innerHTML = "";
    options.forEach((opt) => {
      const optionEl = document.createElement("option");
      optionEl.value = opt.value;
      optionEl.textContent = opt.label;
      selectEl.appendChild(optionEl);
    });
    if (preferredValue && options.some((o) => o.value === preferredValue)) {
      selectEl.value = preferredValue;
    }
  }

  function syncProviderControls() {
    const models = MODEL_OPTIONS[state.provider] || MODEL_OPTIONS.pollinations;
    populateSelect(dom.modelSelect, models);
    syncModelControls();
  }

  function syncModelControls() {
    const model = dom.modelSelect.value;
    const sizes = SIZE_OPTIONS[model] || SIZE_OPTIONS.default;
    populateSelect(dom.sizeSelect, sizes, dom.sizeSelect.value);

    const supportsQuality = state.provider === "openai" && (model === "dall-e-3" || model === "gpt-image-1");
    dom.qualityGroup.style.opacity = supportsQuality ? "1" : "0.5";
    dom.qualitySelect.disabled = !supportsQuality;

    if (state.provider === "openai" && model === "gpt-image-1") {
      populateSelect(dom.qualitySelect, [
        { value: "medium", label: "Medium" },
        { value: "high", label: "High" },
        { value: "low", label: "Low (Fast)" },
      ]);
    } else {
      populateSelect(dom.qualitySelect, [
        { value: "standard", label: "Standard" },
        { value: "hd", label: "HD" },
      ]);
    }
  }

  // ===========================
  // Prompt Helpers
  // ===========================
  function updateCharCount() {
    dom.charCount.textContent = `${dom.promptInput.value.length} / 1000`;
  }

  function renderSamplePrompts() {
    dom.samplePrompts.innerHTML = "";
    SURPRISE_PROMPTS.slice(0, 4).forEach((text) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sample-btn";
      btn.textContent = text.length > 52 ? `${text.slice(0, 50)}…` : text;
      btn.title = text;
      btn.addEventListener("click", () => {
        dom.promptInput.value = text;
        updateCharCount();
        dom.promptInput.focus();
      });
      dom.samplePrompts.appendChild(btn);
    });
  }

  function insertSurprisePrompt() {
    const current = dom.promptInput.value.trim();
    const pool = SURPRISE_PROMPTS.filter((p) => p !== current);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || SURPRISE_PROMPTS[0];
    dom.promptInput.value = chosen;
    updateCharCount();
    dom.promptInput.focus();
  }

  function enhancePrompt() {
    const raw = dom.promptInput.value.trim();
    if (!raw) {
      insertSurprisePrompt();
      return;
    }

    const lower = raw.toLowerCase();
    const missing = ENHANCEMENT_PHRASES.filter((phrase) => !lower.includes(phrase));
    if (missing.length === 0) {
      showToast("Prompt already includes enhancement details.");
      return;
    }

    const additions = missing.slice(0, 2).join(", ");
    const combined = `${raw.replace(/[.,\s]+$/, "")}, ${additions}`;
    dom.promptInput.value = combined.slice(0, 1000);
    updateCharCount();
    showToast("Added composition & lighting cues.", "success");
  }

  function buildFinalPrompt(basePrompt) {
    const modifier = STYLE_MODIFIERS[state.selectedStyle] || "";
    return modifier ? `${basePrompt}, ${modifier}` : basePrompt;
  }

  // ===========================
  // Generation Flow
  // ===========================
  async function handleGenerateSubmit(event) {
    event.preventDefault();
    if (state.isGenerating) return;

    const basePrompt = dom.promptInput.value.trim();
    if (!basePrompt) {
      showBanner("Please enter a prompt describing the image you want to create.", "error");
      dom.promptInput.focus();
      return;
    }

    if (state.provider === "openai" && !state.apiKey) {
      showBanner("Add your OpenAI API key in API Settings, or switch to Free AI Mode.", "info");
      openSettingsModal();
      return;
    }

    const finalPrompt = buildFinalPrompt(basePrompt);
    const model = dom.modelSelect.value;
    const size = dom.sizeSelect.value;
    const quality = dom.qualitySelect.value;
    const count = Number(dom.countSelect.value) || 1;

    hideBanner();
    setGeneratingState(true, count);
    const placeholders = insertSkeletonCards(count, size);

    try {
      let generatedItems = [];
      if (state.provider === "openai") {
        generatedItems = await generateWithOpenAI({
          prompt: finalPrompt,
          displayPrompt: basePrompt,
          model,
          size,
          quality,
          count,
        });
      } else if (state.provider === "demo") {
        generatedItems = await generateWithDemoCanvas({
          prompt: finalPrompt,
          displayPrompt: basePrompt,
          size,
          count,
        });
      } else {
        generatedItems = await generateWithPollinations({
          prompt: finalPrompt,
          displayPrompt: basePrompt,
          model,
          size,
          count,
        });
      }

      if (generatedItems.length === 0) {
        throw new Error("No images were returned by the provider.");
      }

      state.gallery = [...generatedItems, ...state.gallery];
      persistGallery();
      renderGallery();
      showToast(
        generatedItems.length === 1
          ? "Image generated!"
          : `${generatedItems.length} images generated!`,
        "success"
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to generate image. Please try again.";
      showBanner(message, "error");
      showToast("Generation failed.", "error");
    } finally {
      placeholders.forEach((el) => el.remove());
      setGeneratingState(false);
      updateGalleryMeta();
    }
  }

  function setGeneratingState(active, count = 1) {
    state.isGenerating = active;
    dom.generateBtn.disabled = active;
    dom.generateBtn.classList.toggle("loading", active);
    dom.btnLabel.textContent = active ? `Generating${count > 1 ? ` (${count})` : ""}...` : "Generate";
  }

  function insertSkeletonCards(count, size) {
    dom.emptyState.hidden = true;
    const aspectClass = getAspectClass(size);
    const nodes = [];

    for (let i = 0; i < count; i += 1) {
      const card = document.createElement("article");
      card.className = "skeleton-card";
      card.setAttribute("aria-label", "Generating image");

      const media = document.createElement("div");
      media.className = `skeleton-media image-frame ${aspectClass}`;
      const label = document.createElement("span");
      label.className = "skeleton-label";
      label.textContent = "Rendering…";
      media.appendChild(label);

      const lines = document.createElement("div");
      lines.className = "skeleton-lines";
      lines.innerHTML = '<div class="skeleton-line"></div><div class="skeleton-line short"></div>';

      card.append(media, lines);
      dom.galleryGrid.prepend(card);
      nodes.push(card);
    }
    return nodes;
  }

  // ===========================
  // Provider 1: OpenAI Images API
  // ===========================
  async function generateWithOpenAI({ prompt, displayPrompt, model, size, quality, count }) {
    const requestSingle = async () => {
      const body = {
        model,
        prompt,
        n: 1,
        size,
      };

      if (model === "dall-e-3") {
        body.quality = quality === "hd" ? "hd" : "standard";
        body.response_format = "b64_json";
      } else if (model === "dall-e-2") {
        body.response_format = "b64_json";
      } else if (model === "gpt-image-1") {
        body.quality = ["low", "medium", "high"].includes(quality) ? quality : "medium";
      }

      const response = await fetch(OPENAI_IMAGES_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${state.apiKey}`,
        },
        body: JSON.stringify(body),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const apiMessage = payload?.error?.message || `OpenAI API error (HTTP ${response.status})`;
        if (response.status === 401) {
          throw new Error("Invalid OpenAI API key. Please check your key in API Settings.");
        }
        if (response.status === 429) {
          throw new Error(`OpenAI rate limit or quota reached: ${apiMessage}`);
        }
        throw new Error(apiMessage);
      }

      const first = payload?.data?.[0];
      if (!first) {
        throw new Error("OpenAI returned an empty image payload.");
      }

      const src = first.b64_json
        ? `data:image/png;base64,${first.b64_json}`
        : first.url;

      if (!src) {
        throw new Error("OpenAI response did not include an image URL or base64 data.");
      }

      return createGalleryItem({
        src,
        prompt: first.revised_prompt || displayPrompt,
        provider: "OpenAI",
        model,
        size,
      });
    };

    // DALL-E 3 only accepts n=1 per request, so parallelize cleanly across models.
    const tasks = Array.from({ length: count }, () => requestSingle());
    return Promise.all(tasks);
  }

  // ===========================
  // Provider 2: Pollinations.ai (Free third-party real-time API)
  // ===========================
  async function generateWithPollinations({ prompt, displayPrompt, model, size, count }) {
    const [width, height] = size.split("x").map((n) => Number(n) || 1024);

    const fetchOne = async (idx) => {
      const seed = Math.floor(Math.random() * 1_000_000) + idx * 97;
      const params = new URLSearchParams({
        width: String(width),
        height: String(height),
        model,
        seed: String(seed),
        nologo: "true",
      });
      const url = `${POLLINATIONS_BASE_URL}${encodeURIComponent(prompt)}?${params.toString()}`;

      // Verify image loads with a timeout before adding to gallery
      await preloadImage(url, 45000);

      return createGalleryItem({
        src: url,
        prompt: displayPrompt,
        provider: "Pollinations",
        model,
        size,
      });
    };

    const tasks = Array.from({ length: count }, (_, idx) => fetchOne(idx));
    const results = await Promise.allSettled(tasks);
    const succeeded = results.filter((r) => r.status === "fulfilled").map((r) => r.value);

    if (succeeded.length === 0) {
      throw new Error(
        "Free AI provider could not render right now. Try again, switch to OpenAI API, or use Offline Demo mode."
      );
    }
    return succeeded;
  }

  function preloadImage(url, timeoutMs) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const timer = setTimeout(() => {
        img.src = "";
        reject(new Error("Image generation timed out."));
      }, timeoutMs);

      img.onload = () => {
        clearTimeout(timer);
        resolve();
      };
      img.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Image failed to load from the provider."));
      };
      img.src = url;
    });
  }

  // ===========================
  // Provider 3: Offline Demo Canvas Generator
  // ===========================
  async function generateWithDemoCanvas({ prompt, displayPrompt, size, count }) {
    // Brief delay so loading state feels authentic
    await new Promise((r) => setTimeout(r, 550));
    const [width, height] = size.split("x").map((n) => Number(n) || 1024);

    return Array.from({ length: count }, (_, i) => {
      const dataUrl = renderProceduralArtwork(prompt, width, height, i);
      return createGalleryItem({
        src: dataUrl,
        prompt: displayPrompt,
        provider: "Demo Canvas",
        model: "canvas-synth",
        size,
      });
    });
  }

  function renderProceduralArtwork(seedText, targetWidth, targetHeight, variant) {
    const scale = 0.75;
    const w = Math.max(480, Math.round(targetWidth * scale));
    const h = Math.max(480, Math.round(targetHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    // Deterministic pseudo-random generator from prompt text + variant
    let hash = 2166136261 ^ variant * 2654435761;
    const input = `${seedText}|${variant}|${Date.now() % 10000}`;
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const rand = () => {
      hash += 0x6d2b79f5;
      let t = hash;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const baseHue = Math.floor(rand() * 360);
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, `hsl(${baseHue}, 52%, 14%)`);
    bgGrad.addColorStop(0.5, `hsl(${(baseHue + 38) % 360}, 58%, 22%)`);
    bgGrad.addColorStop(1, `hsl(${(baseHue + 90) % 360}, 48%, 12%)`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft glowing orbs
    for (let i = 0; i < 6; i += 1) {
      const cx = rand() * w;
      const cy = rand() * h;
      const r = (0.18 + rand() * 0.36) * Math.min(w, h);
      const orbHue = (baseHue + Math.floor(rand() * 140) - 30 + 360) % 360;
      const orb = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      orb.addColorStop(0, `hsla(${orbHue}, 82%, 68%, 0.55)`);
      orb.addColorStop(0.5, `hsla(${orbHue}, 75%, 52%, 0.2)`);
      orb.addColorStop(1, "transparent");
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered geometric horizons
    for (let layer = 0; layer < 3; layer += 1) {
      const baseY = h * (0.58 + layer * 0.13);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += Math.max(24, w / 28)) {
        const wave = Math.sin(x * 0.008 + layer * 2.1 + rand() * 0.2) * (h * 0.05);
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = `hsla(${(baseHue + layer * 18) % 360}, 45%, ${22 - layer * 5}%, 0.52)`;
      ctx.fill();
    }

    // Subtle film-grain dots
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = `rgba(255,255,255,${(rand() * 0.06).toFixed(3)})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }

    // Watermark badge indicating offline demo mode
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    const badgeW = 160;
    const badgeH = 30;
    ctx.beginPath();
    ctx.roundRect(18, 18, badgeW, badgeH, 15);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.font = "600 13px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Offline Demo Preview", 18 + badgeW / 2, 18 + badgeH / 2);

    return canvas.toDataURL("image/png");
  }

  function createGalleryItem({ src, prompt, provider, model, size }) {
    return {
      id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      src,
      prompt,
      provider,
      model,
      size,
      createdAt: new Date().toISOString(),
    };
  }

  // ===========================
  // Gallery Rendering
  // ===========================
  function getAspectClass(size) {
    const [w, h] = (size || "1024x1024").split("x").map(Number);
    if (!w || !h || w === h) return "";
    return w > h ? "landscape" : "portrait";
  }

  function renderGallery() {
    dom.galleryGrid.innerHTML = "";
    updateGalleryMeta();

    if (state.gallery.length === 0) {
      dom.emptyState.hidden = false;
      return;
    }

    dom.emptyState.hidden = true;
    const fragment = document.createDocumentFragment();

    state.gallery.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "image-card";

      const frame = document.createElement("div");
      frame.className = `image-frame ${getAspectClass(item.size)}`;
      frame.setAttribute("role", "button");
      frame.setAttribute("tabindex", "0");
      frame.setAttribute("aria-label", `Inspect image: ${item.prompt}`);

      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.prompt;
      img.loading = "lazy";
      frame.appendChild(img);

      frame.addEventListener("click", () => openLightbox(index));
      frame.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openLightbox(index);
        }
      });

      const overlay = document.createElement("div");
      overlay.className = "image-overlay";

      const reuseBtn = createIconOverlayBtn("Reuse prompt", "↻", (e) => {
        e.stopPropagation();
        reusePrompt(item.prompt);
      });
      const copyBtn = createIconOverlayBtn("Copy prompt", "⧉", (e) => {
        e.stopPropagation();
        copyPrompt(item.prompt);
      });
      const delBtn = createIconOverlayBtn("Delete image", "×", (e) => {
        e.stopPropagation();
        deleteImageById(item.id);
      }, "danger");

      overlay.append(reuseBtn, copyBtn, delBtn);
      frame.appendChild(overlay);

      const body = document.createElement("div");
      body.className = "card-body";

      const promptEl = document.createElement("p");
      promptEl.className = "card-prompt";
      promptEl.textContent = item.prompt;
      promptEl.title = item.prompt;

      const footer = document.createElement("div");
      footer.className = "card-footer";

      const badge = document.createElement("span");
      badge.className = "meta-badge";
      badge.textContent = item.model || item.provider || "AI";

      const downloadBtn = document.createElement("button");
      downloadBtn.type = "button";
      downloadBtn.className = "card-download-btn";
      downloadBtn.textContent = "Download";
      downloadBtn.addEventListener("click", () => downloadImage(item));

      footer.append(badge, downloadBtn);
      body.append(promptEl, footer);
      card.append(frame, body);
      fragment.appendChild(card);
    });

    dom.galleryGrid.appendChild(fragment);
  }

  function createIconOverlayBtn(title, glyph, onClick, extraClass = "") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `overlay-btn ${extraClass}`.trim();
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.textContent = glyph;
    btn.addEventListener("click", onClick);
    return btn;
  }

  function updateGalleryMeta() {
    const count = state.gallery.length;
    dom.clearGalleryBtn.hidden = count === 0;
    dom.galleryCount.textContent =
      count === 0
        ? "No images yet — enter a prompt above to start creating."
        : `${count} generated ${count === 1 ? "image" : "images"} saved in this browser.`;
  }

  function deleteImageById(id) {
    state.gallery = state.gallery.filter((item) => item.id !== id);
    persistGallery();
    renderGallery();
    showToast("Image removed from gallery.");
  }

  function handleClearGallery() {
    if (state.gallery.length === 0) return;
    state.gallery = [];
    persistGallery();
    renderGallery();
    showToast("Gallery cleared.");
  }

  // ===========================
  // Lightbox
  // ===========================
  function openLightbox(index) {
    state.lightboxIndex = index;
    updateLightboxView();
    dom.lightboxModal.hidden = false;
  }

  function stepLightbox(delta) {
    if (state.gallery.length <= 1) return;
    const len = state.gallery.length;
    state.lightboxIndex = (state.lightboxIndex + delta + len) % len;
    updateLightboxView();
  }

  function updateLightboxView() {
    const item = state.gallery[state.lightboxIndex];
    if (!item) return;

    dom.lightboxImg.src = item.src;
    dom.lightboxImg.alt = item.prompt;
    dom.lightboxPrompt.textContent = item.prompt;

    dom.lightboxMeta.innerHTML = "";
    [item.provider, item.model, item.size].filter(Boolean).forEach((value) => {
      const chip = document.createElement("span");
      chip.className = "meta-badge";
      chip.textContent = value;
      dom.lightboxMeta.appendChild(chip);
    });

    const multiple = state.gallery.length > 1;
    dom.lightboxPrevBtn.hidden = !multiple;
    dom.lightboxNextBtn.hidden = !multiple;
  }

  // ===========================
  // Download, Copy & Reuse
  // ===========================
  function makeFilename(prompt) {
    const slug = prompt
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    return `prism-${slug || "image"}-${stamp}.png`;
  }

  function triggerAnchorDownload(href, filename) {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  async function downloadImage(item) {
    const filename = makeFilename(item.prompt);

    if (item.src.startsWith("data:")) {
      triggerAnchorDownload(item.src, filename);
      showToast("Download started.", "success");
      return;
    }

    try {
      const response = await fetch(item.src, { mode: "cors" });
      if (!response.ok) throw new Error("Network response was not OK.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      triggerAnchorDownload(objectUrl, filename);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      showToast("Download started.", "success");
    } catch {
      // Fallback if remote host blocks CORS blob downloads
      window.open(item.src, "_blank", "noopener,noreferrer");
      showToast("Opened image in a new tab — right-click to save.");
    }
  }

  async function copyPrompt(prompt) {
    try {
      await navigator.clipboard.writeText(prompt);
      showToast("Prompt copied to clipboard.", "success");
    } catch {
      showToast("Could not access clipboard.", "error");
    }
  }

  function reusePrompt(prompt) {
    dom.promptInput.value = prompt;
    updateCharCount();
    dom.promptInput.scrollIntoView({ behavior: "smooth", block: "center" });
    dom.promptInput.focus();
  }

  // ===========================
  // Feedback Helpers
  // ===========================
  function showBanner(message, type = "info") {
    dom.statusBannerText.textContent = message;
    dom.statusBanner.className = `status-banner ${type}`;
    dom.statusBanner.hidden = false;
  }

  function hideBanner() {
    dom.statusBanner.hidden = true;
  }

  function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 200ms ease";
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  init();
})();
