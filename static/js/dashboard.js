// File role: Controls `/dashboard` (`dashboard.html`) — shows either Employer CRUD or Seeker CRUD based on `currentUser.role`.

window.addEventListener("DOMContentLoaded", async () => {
  // Custom var `currentUser`: redirects unauthenticated visitors to `/auth` if `null`.
  const currentUser = await initNav();
  if (!currentUser) {
    window.location.href = "/auth";
    return;
  }

  // Custom DOM element vars for the page banner and role-specific dashboard sections:
  const heading = document.getElementById("dashboard-heading");
  const subtitle = document.getElementById("dashboard-subtitle");
  const employerSection = document.getElementById("employer-section");
  const seekerSection = document.getElementById("seeker-section");

  if (currentUser.role === "employer") {
    heading.textContent = `Employer Dashboard — ${currentUser.name}`;
    subtitle.textContent =
      "Manage your job and gig postings, review applicants, and respond within 14 days.";
    employerSection.classList.remove("hidden");
    initEmployerDashboard();
  } else {
    heading.textContent = `Applicant Dashboard — ${currentUser.name}`;
    subtitle.textContent =
      "Track employer responses, update pending pitches, or withdraw applications.";
    seekerSection.classList.remove("hidden");
    initSeekerDashboard();
  }
});

// Helper: builds an `<a href="mailto:...">` button pre-filled with URL-encoded subject and greeting text.
function createMailtoLink(toEmail, subject, bodyText, label) {
  // `encodeURIComponent` = built-in JS command safely encoding spaces/punctuation for `mailto:` URLs.
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(bodyText);
  const link = createEl("a", "btn btn-primary btn-sm", label);
  link.setAttribute(
    "href",
    `mailto:${toEmail}?subject=${encodedSubject}&body=${encodedBody}`
  );
  return link;
}

// ============================================================================
// Part 1: Employer Dashboard (Create/Edit/Close/Delete Listings & Respond to Applicants)
// ============================================================================
function initEmployerDashboard() {
  // Custom DOM element vars for the Employer Create/Edit Listing form and listing container:
  const listingForm = document.getElementById("listing-form");
  const formTitle = document.getElementById("listing-form-title");
  const editIdInput = document.getElementById("listing-edit-id");
  const titleInput = document.getElementById("lst-title");
  const payInput = document.getElementById("lst-pay");
  const typeSelect = document.getElementById("lst-type");
  const categorySelect = document.getElementById("lst-category");
  const locationInput = document.getElementById("lst-location");
  const descInput = document.getElementById("lst-description");
  const studentCheckbox = document.getElementById("lst-student-friendly");
  const submitBtn = document.getElementById("lst-submit-btn");
  const cancelEditBtn = document.getElementById("lst-cancel-edit-btn");
  const listingsContainer = document.getElementById("employer-listings-list");

  // Updates `#lst-category` `<option>` items whenever `#lst-type` switches between `"job"` and `"gig"`.
  function syncCategoryOptions(selectedType, preferredCategory) {
    // Custom vars: `options` (allowed category list), `optText` (loop string), `opt` (`<option>` DOM node).
    categorySelect.replaceChildren();
    let options = ["Full-Time", "Part-Time", "Casual"];
    if (selectedType === "gig") {
      options = ["One-Time Gig"];
    }
    options.forEach((optText) => {
      const opt = createEl("option", "", optText);
      opt.value = optText;
      if (preferredCategory && preferredCategory === optText) {
        opt.selected = true;
      }
      categorySelect.appendChild(opt);
    });
  }

  typeSelect.addEventListener("change", () => {
    syncCategoryOptions(typeSelect.value);
  });

  // Resets the Employer form back to "Post a New Job or Gig" create mode.
  function resetListingForm() {
    editIdInput.value = "";
    formTitle.textContent = "Post a New Job or Gig";
    submitBtn.textContent = "Publish Listing";
    cancelEditBtn.classList.add("hidden");
    titleInput.value = "";
    payInput.value = "";
    typeSelect.value = "job";
    syncCategoryOptions("job", "Full-Time");
    locationInput.value = "";
    descInput.value = "";
    studentCheckbox.checked = false;
    showMessage("listing-form-error", "");
  }

  // Loads an existing `listing` object's values into the form for editing (`PUT`).
  function startEditListing(listing) {
    editIdInput.value = listing.id;
    formTitle.textContent = `Editing Listing: ${listing.title}`;
    submitBtn.textContent = "Save Changes";
    cancelEditBtn.classList.remove("hidden");
    titleInput.value = listing.title;
    payInput.value = listing.pay;
    typeSelect.value = listing.listing_type;
    syncCategoryOptions(listing.listing_type, listing.category);
    locationInput.value = listing.location;
    descInput.value = listing.description;
    studentCheckbox.checked = Boolean(listing.student_friendly);
    showMessage("listing-form-error", "");
    // `.scrollIntoView` = built-in browser DOM command scrolling smoothly up to the form.
    listingForm.scrollIntoView({ behavior: "smooth" });
    titleInput.focus();
  }

  cancelEditBtn.addEventListener("click", resetListingForm);

  // Fetches applicants for `listing.id` (`GET /api/listings/<id>/applications`) and renders response buttons.
  async function renderApplicantsInto(drawerEl, listing) {
    // `drawerEl` = custom container `<div>` inside the listing card; `apps` = custom array of applicant objects.
    const listingId = listing.id;
    drawerEl.replaceChildren();
    drawerEl.appendChild(createEl("p", "muted-text", "Loading applicants..."));

    try {
      const data = await apiRequest(`/api/listings/${listingId}/applications`);
      const apps = data.applications || [];
      drawerEl.replaceChildren();

      if (apps.length === 0) {
        drawerEl.appendChild(
          createEl("p", "muted-text", "No applications submitted for this listing yet.")
        );
        return;
      }

      // Custom array `responseChoices`: config list for the 3 employer decision buttons.
      const responseChoices = [
        { label: "Invite to Interview", status: "interview", cls: "btn btn-outline btn-sm" },
        { label: "Accept", status: "accepted", cls: "btn btn-success btn-sm" },
        { label: "Reject", status: "rejected", cls: "btn btn-danger btn-sm" },
      ];

      // Loop over each `app` object (`app` = placeholder loop var):
      apps.forEach((app) => {
        const box = createEl("div", "applicant-box");

        const topRow = createEl("div", "badge-row");
        topRow.appendChild(createEl("strong", "", app.seeker_name));
        topRow.appendChild(
          createEl("span", statusBadgeClass(app.status), `Status: ${app.status}`)
        );
        box.appendChild(topRow);

        box.appendChild(
          createEl(
            "p",
            "card-meta",
            `Email: ${app.contact_email} · Availability: ${app.availability}`
          )
        );
        box.appendChild(createEl("p", "card-desc", app.pitch));

        const actions = createEl("div", "button-row");
        // `choice` = placeholder loop var creating each status button (`PATCH /api/applications/<id>/status`):
        responseChoices.forEach((choice) => {
          actions.appendChild(
            createButton(choice.label, choice.cls, async () => {
              try {
                await apiRequest(`/api/applications/${app.id}/status`, {
                  method: "PATCH",
                  body: { status: choice.status },
                });
                showMessage(
                  "dashboard-message",
                  `Updated ${app.seeker_name}'s status to '${choice.status}'.`,
                  false
                );
                await loadMyListings(listingId);
              } catch (err) {
                showMessage("dashboard-message", err.message, true);
              }
            })
          );
        });

        // Once status is `"interview"` or `"accepted"`, show direct "Email Applicant" + "Copy Email" contact buttons:
        if (app.status === "interview" || app.status === "accepted") {
          actions.appendChild(
            createMailtoLink(
              app.contact_email,
              `GigLink ${app.status}: ${listing.title}`,
              `Hi ${app.seeker_name},\n\nThanks for applying to "${listing.title}" on GigLink! Let's connect regarding next steps.\n`,
              `Email ${app.seeker_name}`
            )
          );
          actions.appendChild(
            createButton("Copy Email", "btn btn-outline btn-sm", async () => {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(app.contact_email);
              }
              showMessage("dashboard-message", `Copied ${app.contact_email} to clipboard.`, false);
            })
          );
        }

        box.appendChild(actions);
        drawerEl.appendChild(box);
      });
    } catch (err) {
      drawerEl.replaceChildren();
      drawerEl.appendChild(createEl("p", "muted-text", err.message));
    }
  }

  // Loads employer's own listings (`GET /api/listings/mine`), including grayed-out `expired` ones.
  async function loadMyListings(expandedListingId = null) {
    try {
      // Custom vars: `data` (API reply), `listings` (employer's listing array).
      const data = await apiRequest("/api/listings/mine");
      const listings = data.listings || [];
      listingsContainer.replaceChildren();

      if (listings.length === 0) {
        listingsContainer.appendChild(
          createEl("div", "empty-state", "You have not posted any jobs or gigs yet.")
        );
        return;
      }

      // Loop over each `listing` (`listing` = placeholder loop var):
      listings.forEach((listing) => {
        // Custom vars: `isExpired`, `cardClass`, `card`, `badges`, `drawer`, `btnRow`.
        const isExpired = listing.status === "expired";
        let cardClass = "item-card";
        if (isExpired) {
          cardClass = "item-card card-expired";
        }
        const card = createEl("article", cardClass);

        const badges = createEl("div", "badge-row");
        if (isExpired) {
          badges.appendChild(createEl("span", "badge badge-expired", "Auto-Removed (Expired)"));
        } else if (listing.status === "closed") {
          badges.appendChild(createEl("span", statusBadgeClass("closed"), "Closed"));
        } else {
          let cdClass = "badge badge-ok";
          if (listing.days_remaining <= 2) {
            cdClass = "badge badge-urgent";
          }
          badges.appendChild(
            createEl("span", cdClass, `Open · ${listing.days_remaining}d left`)
          );
        }

        let categoryClass = "badge badge-job";
        if (listing.listing_type === "gig") {
          categoryClass = "badge badge-gig";
        }
        badges.appendChild(createEl("span", categoryClass, listing.category));

        if (listing.is_partner) {
          badges.appendChild(createEl("span", "badge badge-partner", "Concordia Partner"));
        }
        if (listing.student_friendly) {
          badges.appendChild(createEl("span", "badge badge-student", "Student-Friendly"));
        }
        badges.appendChild(
          createEl("span", "badge badge-job", `${listing.pending_count} pending applicant(s)`)
        );
        card.appendChild(badges);

        card.appendChild(createEl("h3", "card-title", listing.title));
        card.appendChild(
          createEl("p", "card-meta", `${listing.pay} · ${listing.location}`)
        );
        card.appendChild(createEl("p", "card-desc", listing.description));

        if (isExpired && listing.expired_reason) {
          card.appendChild(createEl("p", "card-meta", listing.expired_reason));
        }

        const drawer = createEl("div", "applicants-drawer hidden");
        const btnRow = createEl("div", "button-row");

        btnRow.appendChild(
          createButton("View Applicants", "btn btn-primary btn-sm", async () => {
            if (drawer.classList.contains("hidden")) {
              drawer.classList.remove("hidden");
              await renderApplicantsInto(drawer, listing);
            } else {
              drawer.classList.add("hidden");
            }
          })
        );

        // Non-expired listings can be edited or toggled between `"open"` and `"closed"`:
        if (!isExpired) {
          btnRow.appendChild(
            createButton("Edit", "btn btn-outline btn-sm", () => startEditListing(listing))
          );

          // Custom vars: `nextStatus` & `toggleLabel` switch button behavior based on current status.
          let nextStatus = "open";
          let toggleLabel = "Re-open Listing";
          if (listing.status === "open") {
            nextStatus = "closed";
            toggleLabel = "Close Listing";
          }

          btnRow.appendChild(
            createButton(toggleLabel, "btn btn-outline btn-sm", async () => {
              try {
                await apiRequest(`/api/listings/${listing.id}`, {
                  method: "PUT",
                  body: { status: nextStatus },
                });
                showMessage("dashboard-message", `Listing marked as '${nextStatus}'.`, false);
                await loadMyListings();
              } catch (err) {
                showMessage("dashboard-message", err.message, true);
              }
            })
          );
        }

        btnRow.appendChild(
          createButton("Delete", "btn btn-danger btn-sm", async () => {
            try {
              await apiRequest(`/api/listings/${listing.id}`, { method: "DELETE" });
              if (editIdInput.value === listing.id) {
                resetListingForm();
              }
              showMessage("dashboard-message", "Listing deleted.", false);
              await loadMyListings();
            } catch (err) {
              showMessage("dashboard-message", err.message, true);
            }
          })
        );

        card.appendChild(btnRow);
        card.appendChild(drawer);
        listingsContainer.appendChild(card);

        if (expandedListingId && expandedListingId === listing.id) {
          drawer.classList.remove("hidden");
          renderApplicantsInto(drawer, listing);
        }
      });
    } catch (err) {
      showMessage("dashboard-message", err.message, true);
    }
  }

  // Handles Create (`POST /api/listings`) or Edit (`PUT /api/listings/<id>`) form submission.
  listingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("listing-form-error", "");

    // Custom object `payload`: collects form input values matching backend JSON keys.
    const payload = {
      title: titleInput.value.trim(),
      pay: payInput.value.trim(),
      listing_type: typeSelect.value,
      category: categorySelect.value,
      location: locationInput.value.trim(),
      description: descInput.value.trim(),
      student_friendly: studentCheckbox.checked,
    };

    if (payload.title.length < 3 || payload.title.length > 100) {
      showMessage("listing-form-error", "Title must be 3 to 100 characters.", true);
      titleInput.focus();
      return;
    }
    if (payload.pay.length < 2 || payload.pay.length > 60) {
      showMessage("listing-form-error", "Pay must be 2 to 60 characters.", true);
      payInput.focus();
      return;
    }
    if (payload.location.length < 2 || payload.location.length > 100) {
      showMessage("listing-form-error", "Location must be 2 to 100 characters.", true);
      locationInput.focus();
      return;
    }
    if (payload.description.length < 10 || payload.description.length > 1500) {
      showMessage("listing-form-error", "Description must be 10 to 1500 characters.", true);
      descInput.focus();
      return;
    }

    // Custom var `editingId`: non-empty when editing an existing listing, empty string when creating new.
    const editingId = editIdInput.value;
    try {
      if (editingId) {
        await apiRequest(`/api/listings/${editingId}`, {
          method: "PUT",
          body: payload,
        });
        showMessage("dashboard-message", "Listing updated successfully.", false);
      } else {
        await apiRequest("/api/listings", {
          method: "POST",
          body: payload,
        });
        showMessage("dashboard-message", "New listing published!", false);
      }
      resetListingForm();
      await loadMyListings();
    } catch (err) {
      showMessage("listing-form-error", err.message, true);
    }
  });

  syncCategoryOptions("job", "Full-Time");
  loadMyListings();
}

// ============================================================================
// Part 2: Job Seeker Dashboard (View Statuses, Edit Pending Apps, Withdraw Apps)
// ============================================================================
function initSeekerDashboard() {
  // Custom DOM var `appsContainer`: target container `#seeker-applications-list`.
  const appsContainer = document.getElementById("seeker-applications-list");

  // Loads seeker's own applications (`GET /api/applications/mine`) and renders Edit/Withdraw controls.
  async function loadMyApplications() {
    try {
      // Custom vars: `data` (API reply), `apps` (seeker's application array).
      const data = await apiRequest("/api/applications/mine");
      const apps = data.applications || [];
      appsContainer.replaceChildren();

      if (apps.length === 0) {
        appsContainer.appendChild(
          createEl(
            "div",
            "empty-state",
            "You have not applied to any positions yet. Visit the Public Board to browse open jobs and gigs!"
          )
        );
        return;
      }

      // Loop over each `app` object (`app` = placeholder loop var):
      apps.forEach((app) => {
        const card = createEl("article", "item-card");

        const badges = createEl("div", "badge-row");
        badges.appendChild(
          createEl("span", statusBadgeClass(app.status), `Application: ${app.status}`)
        );
        badges.appendChild(
          createEl(
            "span",
            statusBadgeClass(app.listing_status),
            `Listing: ${app.listing_status}`
          )
        );
        card.appendChild(badges);

        card.appendChild(createEl("h3", "card-title", app.listing_title));
        card.appendChild(
          createEl(
            "p",
            "card-meta",
            `${app.employer_name} · ${app.pay} · Contact: ${app.contact_email}`
          )
        );
        card.appendChild(createEl("p", "card-meta", `Availability: ${app.availability}`));
        if (app.employer_email) {
          card.appendChild(
            createEl("p", "card-meta", `Employer Direct Email: ${app.employer_email}`)
          );
        }
        card.appendChild(createEl("p", "card-desc", app.pitch));

        const editBox = createEl("div", "inline-edit-box hidden");
        const btnRow = createEl("div", "button-row");

        // Once invited to interview or accepted, give the seeker direct "Email Employer" + "Copy Email" buttons too:
        if ((app.status === "interview" || app.status === "accepted") && app.employer_email) {
          btnRow.appendChild(
            createMailtoLink(
              app.employer_email,
              `Re: ${app.listing_title} (GigLink)`,
              `Hi ${app.employer_name},\n\nThank you for the ${app.status} update on "${app.listing_title}"! Here is my availability to connect:\n`,
              "Email Employer"
            )
          );
          btnRow.appendChild(
            createButton("Copy Employer Email", "btn btn-outline btn-sm", async () => {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(app.employer_email);
              }
              showMessage("dashboard-message", `Copied ${app.employer_email} to clipboard.`, false);
            })
          );
        }

        // Seekers can edit their application ONLY while `app.status === "pending"`:
        if (app.status === "pending") {
          // Custom DOM vars for the inline edit `<form>` and its 3 inputs (`emailInput`, `availInput`, `pitchInput`):
          const editForm = createEl("form", "");
          editForm.noValidate = true;

          const emailInput = createEl("input", "");
          emailInput.type = "email";
          emailInput.id = `edit-email-${app.id}`;
          emailInput.value = app.contact_email;

          const availInput = createEl("input", "");
          availInput.type = "text";
          availInput.id = `edit-avail-${app.id}`;
          availInput.value = app.availability;

          const pitchInput = createEl("textarea", "");
          pitchInput.id = `edit-pitch-${app.id}`;
          pitchInput.rows = 3;
          pitchInput.value = app.pitch;

          const editActions = createEl("div", "button-row");
          const saveBtn = createEl("button", "btn btn-primary btn-sm", "Save Update");
          saveBtn.type = "submit";
          editActions.appendChild(saveBtn);
          editActions.appendChild(
            createButton("Cancel", "btn btn-outline btn-sm", () => {
              editBox.classList.add("hidden");
            })
          );

          editForm.appendChild(createField("Contact Email", emailInput));
          editForm.appendChild(createField("Availability", availInput));
          editForm.appendChild(createField("Pitch", pitchInput));
          editForm.appendChild(editActions);

          editForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            // Custom vars: trimmed strings from the 3 edit inputs + `validationError` check.
            const updatedEmail = emailInput.value.trim();
            const updatedAvail = availInput.value.trim();
            const updatedPitch = pitchInput.value.trim();

            const validationError = validateApplication(
              updatedEmail,
              updatedAvail,
              updatedPitch
            );
            if (validationError) {
              showMessage("dashboard-message", validationError, true);
              return;
            }

            try {
              await apiRequest(`/api/applications/${app.id}`, {
                method: "PUT",
                body: {
                  contact_email: updatedEmail,
                  availability: updatedAvail,
                  pitch: updatedPitch,
                },
              });
              showMessage("dashboard-message", "Application updated.", false);
              await loadMyApplications();
            } catch (err) {
              showMessage("dashboard-message", err.message, true);
            }
          });

          editBox.appendChild(editForm);
          btnRow.appendChild(
            createButton("Edit Pending Application", "btn btn-outline btn-sm", () => {
              editBox.classList.toggle("hidden");
            })
          );
        }

        btnRow.appendChild(
          createButton("Withdraw Application", "btn btn-danger btn-sm", async () => {
            try {
              await apiRequest(`/api/applications/${app.id}`, { method: "DELETE" });
              showMessage("dashboard-message", "Application withdrawn.", false);
              await loadMyApplications();
            } catch (err) {
              showMessage("dashboard-message", err.message, true);
            }
          })
        );

        card.appendChild(btnRow);
        card.appendChild(editBox);
        appsContainer.appendChild(card);
      });
    } catch (err) {
      showMessage("dashboard-message", err.message, true);
    }
  }

  loadMyApplications();
}
