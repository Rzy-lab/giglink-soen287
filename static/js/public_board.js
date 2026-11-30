// File role: Controls `/` (`index.html`) — loads open listings, filters live in the DOM, renders countdowns, and submits applications.

window.addEventListener("DOMContentLoaded", async () => {
  // Custom state vars: `allListings` (cached array from `/api/listings`), `currentUser` (logged-in user or null).
  let allListings = [];
  const currentUser = await initNav();

  // Custom DOM element vars for the live filter controls and listing grid:
  const searchInput = document.getElementById("filter-search");
  const typeSelect = document.getElementById("filter-type");
  const categorySelect = document.getElementById("filter-category");
  const studentCheckbox = document.getElementById("filter-student");
  const resetBtn = document.getElementById("filter-reset-btn");
  const resultsCount = document.getElementById("results-count");
  const listingsGrid = document.getElementById("listings-grid");

  // Custom DOM element vars for the popup Apply modal panel:
  const applyPanel = document.getElementById("apply-panel");
  const applySummary = document.getElementById("apply-listing-summary");
  const applyForm = document.getElementById("apply-form");
  const applyListingId = document.getElementById("apply-listing-id");
  const applyEmail = document.getElementById("apply-email");
  const applyAvailability = document.getElementById("apply-availability");
  const applyPitch = document.getElementById("apply-pitch");
  const applyCancelBtn = document.getElementById("apply-cancel-btn");

  // Builds the 14-day response countdown `<span>` badge (red <=2d, amber <=5d, green >5d).
  function buildCountdownBadge(daysRemaining) {
    // `daysRemaining` = custom number input; `label` = custom text string.
    if (daysRemaining <= 2) {
      let label = `${daysRemaining} days left to respond!`;
      if (daysRemaining === 1) {
        label = "1 day left to respond!";
      }
      return createEl("span", "badge badge-urgent", label);
    }
    if (daysRemaining <= 5) {
      return createEl("span", "badge badge-warn", `${daysRemaining} days left to respond`);
    }
    return createEl("span", "badge badge-ok", `${daysRemaining} days left to respond`);
  }

  // Opens the Apply modal pre-filled for `listing` (or redirects guests to `/auth`).
  function openApplyModal(listing) {
    if (!currentUser) {
      window.location.href = "/auth";
      return;
    }
    if (currentUser.role !== "seeker") {
      showMessage(
        "board-message",
        "Only job seeker accounts can submit applications. Sign in as a seeker to apply.",
        true
      );
      return;
    }

    showMessage("apply-error", "");
    applyListingId.value = listing.id;
    applySummary.textContent = `${listing.title} · ${listing.employer_name} (${listing.pay})`;
    applyEmail.value = currentUser.email || "";
    applyAvailability.value = "";
    applyPitch.value = "";
    applyPanel.classList.remove("hidden");
    applyAvailability.focus();
  }

  // Hides the Apply modal and clears any previous modal error banner.
  function closeApplyModal() {
    applyPanel.classList.add("hidden");
    showMessage("apply-error", "");
  }

  // Dynamic Client-Side Feature: filters `allListings` in memory and rebuilds `#listings-grid` with zero page reload.
  function renderListings() {
    // Custom filter vars read from current form control `.value` / `.checked` states:
    const query = searchInput.value.trim().toLowerCase();
    const selectedType = typeSelect.value;
    const selectedCategory = categorySelect.value;
    const studentOnly = studentCheckbox.checked;

    // `filtered` = custom array; `.filter((item) => ...)` = JS array method keeping items that return `true`.
    const filtered = allListings.filter((item) => {
      if (selectedType && item.listing_type !== selectedType) {
        return false;
      }
      if (selectedCategory && item.category !== selectedCategory) {
        return false;
      }
      if (studentOnly && !item.student_friendly) {
        return false;
      }
      if (query) {
        // Custom var `haystack`: combined searchable text joined with `.join(" ")`.
        const haystack = [
          item.title,
          item.description,
          item.employer_name,
          item.location,
          item.category,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });

    resultsCount.textContent = `Showing ${filtered.length} of ${allListings.length} verified open listing(s)`;
    // `.replaceChildren()` = built-in browser DOM command clearing all old child cards safely.
    listingsGrid.replaceChildren();

    if (filtered.length === 0) {
      listingsGrid.appendChild(
        createEl(
          "div",
          "empty-state",
          "No open listings match your current filters. Try clearing or adjusting your search."
        )
      );
      return;
    }

    // Loop over each `listing` object (`listing` = placeholder loop var) and build an `<article>` card:
    filtered.forEach((listing) => {
      // Custom DOM node vars: `card`, `badges`, `typeClass`, `typeLabel`, `footer`, `signInBtn`.
      const card = createEl("article", "listing-card");

      const badges = createEl("div", "badge-row");
      let typeClass = "badge badge-job";
      let typeLabel = listing.category;
      if (listing.listing_type === "gig") {
        typeClass = "badge badge-gig";
        typeLabel = "Gig Bounty";
      }
      badges.appendChild(createEl("span", typeClass, typeLabel));

      if (listing.is_partner) {
        badges.appendChild(createEl("span", "badge badge-partner", "Concordia Partner"));
      }
      if (listing.student_friendly) {
        badges.appendChild(createEl("span", "badge badge-student", "Student-Friendly"));
      }
      badges.appendChild(buildCountdownBadge(listing.days_remaining));
      card.appendChild(badges);

      card.appendChild(createEl("h2", "card-title", listing.title));
      card.appendChild(
        createEl("p", "card-meta", `${listing.employer_name} · ${listing.location}`)
      );
      card.appendChild(createEl("p", "card-desc", listing.description));

      const footer = createEl("div", "card-footer");
      footer.appendChild(createEl("span", "pay-tag", listing.pay));

      if (!currentUser) {
        const signInBtn = createEl("a", "btn btn-outline btn-sm", "Sign In to Apply");
        signInBtn.setAttribute("href", "/auth");
        footer.appendChild(signInBtn);
      } else if (currentUser.role === "seeker") {
        footer.appendChild(
          createButton("Apply Now", "btn btn-primary btn-sm", () => openApplyModal(listing))
        );
      } else {
        footer.appendChild(createEl("span", "muted-text", "Employer View"));
      }

      card.appendChild(footer);
      listingsGrid.appendChild(card);
    });
  }

  // Fetches open listings from `GET /api/listings` and triggers `renderListings()`.
  async function loadOpenListings() {
    try {
      const data = await apiRequest("/api/listings");
      allListings = data.listings || [];
      renderListings();
    } catch (err) {
      resultsCount.textContent = "Unable to load listings.";
      showMessage("board-message", err.message, true);
    }
  }

  // Wire live filter listeners (`"input"` fires on every keystroke; `"change"` fires on dropdown/checkbox updates):
  searchInput.addEventListener("input", renderListings);
  typeSelect.addEventListener("change", renderListings);
  categorySelect.addEventListener("change", renderListings);
  studentCheckbox.addEventListener("change", renderListings);

  resetBtn.addEventListener("click", () => {
    searchInput.value = "";
    typeSelect.value = "";
    categorySelect.value = "";
    studentCheckbox.checked = false;
    renderListings();
  });

  applyCancelBtn.addEventListener("click", closeApplyModal);
  applyPanel.addEventListener("click", (event) => {
    if (event.target === applyPanel) {
      closeApplyModal();
    }
  });

  // Handles submitting a new application (`POST /api/applications`) from the modal form.
  applyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("apply-error", "");

    // Custom vars: `email`, `availability`, `pitch`, and `validationError` (from `api.js` helper).
    const email = applyEmail.value.trim();
    const availability = applyAvailability.value.trim();
    const pitch = applyPitch.value.trim();

    const validationError = validateApplication(email, availability, pitch);
    if (validationError) {
      showMessage("apply-error", validationError, true);
      return;
    }

    try {
      await apiRequest("/api/applications", {
        method: "POST",
        body: {
          listing_id: applyListingId.value,
          contact_email: email,
          availability: availability,
          pitch: pitch,
        },
      });
      closeApplyModal();
      showMessage(
        "board-message",
        "Application submitted! Track the employer's response in My Dashboard.",
        false
      );
      await loadOpenListings();
    } catch (err) {
      showMessage("apply-error", err.message, true);
    }
  });

  await loadOpenListings();
});
