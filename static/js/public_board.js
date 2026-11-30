window.addEventListener("DOMContentLoaded", async () => {
  let allListings = [];
  let currentUser = await initNav();

  const searchInput = document.getElementById("filter-search");
  const typeSelect = document.getElementById("filter-type");
  const categorySelect = document.getElementById("filter-category");
  const studentCheckbox = document.getElementById("filter-student");
  const resetBtn = document.getElementById("filter-reset-btn");
  const resultsCount = document.getElementById("results-count");
  const listingsGrid = document.getElementById("listings-grid");

  const applyPanel = document.getElementById("apply-panel");
  const applySummary = document.getElementById("apply-listing-summary");
  const applyForm = document.getElementById("apply-form");
  const applyListingId = document.getElementById("apply-listing-id");
  const applyEmail = document.getElementById("apply-email");
  const applyAvailability = document.getElementById("apply-availability");
  const applyPitch = document.getElementById("apply-pitch");
  const applyCancelBtn = document.getElementById("apply-cancel-btn");

  function buildCountdownBadge(daysRemaining) {
    if (daysRemaining <= 2) {
      const label =
        daysRemaining === 1
          ? "1 day left to respond!"
          : `${daysRemaining} days left to respond!`;
      return createEl("span", "badge badge-urgent", label);
    }
    if (daysRemaining <= 5) {
      return createEl("span", "badge badge-warn", `${daysRemaining} days left to respond`);
    }
    return createEl("span", "badge badge-ok", `${daysRemaining} days left to respond`);
  }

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

  function closeApplyModal() {
    applyPanel.classList.add("hidden");
    showMessage("apply-error", "");
  }

  function renderListings() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedType = typeSelect.value;
    const selectedCategory = categorySelect.value;
    const studentOnly = studentCheckbox.checked;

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
    listingsGrid.replaceChildren();

    if (filtered.length === 0) {
      const emptyBox = createEl(
        "div",
        "empty-state",
        "No open listings match your current filters. Try clearing or adjusting your search."
      );
      listingsGrid.appendChild(emptyBox);
      return;
    }

    filtered.forEach((listing) => {
      const card = createEl("article", "listing-card");

      const badges = createEl("div", "badge-row");
      const typeClass = listing.listing_type === "gig" ? "badge badge-gig" : "badge badge-job";
      const typeLabel = listing.listing_type === "gig" ? "Gig Bounty" : listing.category;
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
        const applyBtn = createEl("button", "btn btn-primary btn-sm", "Apply Now");
        applyBtn.type = "button";
        applyBtn.addEventListener("click", () => openApplyModal(listing));
        footer.appendChild(applyBtn);
      } else {
        footer.appendChild(createEl("span", "muted-text", "Employer View"));
      }

      card.appendChild(footer);
      listingsGrid.appendChild(card);
    });
  }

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

  applyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("apply-error", "");

    const email = applyEmail.value.trim();
    const availability = applyAvailability.value.trim();
    const pitch = applyPitch.value.trim();

    if (!EMAIL_PATTERN.test(email)) {
      showMessage("apply-error", "Please enter a valid contact email address.", true);
      applyEmail.focus();
      return;
    }
    if (availability.length < 3 || availability.length > 150) {
      showMessage("apply-error", "Availability must be between 3 and 150 characters.", true);
      applyAvailability.focus();
      return;
    }
    if (pitch.length < 10 || pitch.length > 1000) {
      showMessage("apply-error", "Your pitch must be between 10 and 1000 characters.", true);
      applyPitch.focus();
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
