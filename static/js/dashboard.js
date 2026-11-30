window.addEventListener("DOMContentLoaded", async () => {
  const currentUser = await initNav();
  if (!currentUser) {
    window.location.href = "/auth";
    return;
  }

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

function initEmployerDashboard() {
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

  function syncCategoryOptions(selectedType, preferredCategory) {
    categorySelect.replaceChildren();
    const options =
      selectedType === "gig"
        ? ["One-Time Gig"]
        : ["Full-Time", "Part-Time", "Casual"];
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
    listingForm.scrollIntoView({ behavior: "smooth" });
    titleInput.focus();
  }

  cancelEditBtn.addEventListener("click", resetListingForm);

  async function renderApplicantsInto(drawerEl, listingId) {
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

      apps.forEach((app) => {
        const box = createEl("div", "applicant-box");

        const topRow = createEl("div", "badge-row");
        topRow.appendChild(createEl("strong", "", app.seeker_name));
        const statusClass =
          app.status === "accepted"
            ? "badge badge-ok"
            : app.status === "interview"
              ? "badge badge-student"
              : app.status === "rejected"
                ? "badge badge-expired"
                : "badge badge-warn";
        topRow.appendChild(createEl("span", statusClass, `Status: ${app.status}`));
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
        [
          { label: "Invite to Interview", status: "interview", cls: "btn btn-outline btn-sm" },
          { label: "Accept", status: "accepted", cls: "btn btn-success btn-sm" },
          { label: "Reject", status: "rejected", cls: "btn btn-danger btn-sm" },
        ].forEach((choice) => {
          const btn = createEl("button", choice.cls, choice.label);
          btn.type = "button";
          btn.addEventListener("click", async () => {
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
          });
          actions.appendChild(btn);
        });

        box.appendChild(actions);
        drawerEl.appendChild(box);
      });
    } catch (err) {
      drawerEl.replaceChildren();
      drawerEl.appendChild(createEl("p", "muted-text", err.message));
    }
  }

  async function loadMyListings(expandedListingId = null) {
    try {
      const data = await apiRequest("/api/listings/mine");
      const listings = data.listings || [];
      listingsContainer.replaceChildren();

      if (listings.length === 0) {
        listingsContainer.appendChild(
          createEl("div", "empty-state", "You have not posted any jobs or gigs yet.")
        );
        return;
      }

      listings.forEach((listing) => {
        const isExpired = listing.status === "expired";
        const card = createEl(
          "article",
          isExpired ? "item-card card-expired" : "item-card"
        );

        const badges = createEl("div", "badge-row");
        if (isExpired) {
          badges.appendChild(createEl("span", "badge badge-expired", "Auto-Removed (Expired)"));
        } else if (listing.status === "closed") {
          badges.appendChild(createEl("span", "badge badge-job", "Closed"));
        } else {
          const cdClass =
            listing.days_remaining <= 2 ? "badge badge-urgent" : "badge badge-ok";
          badges.appendChild(
            createEl("span", cdClass, `Open · ${listing.days_remaining}d left`)
          );
        }

        badges.appendChild(
          createEl(
            "span",
            listing.listing_type === "gig" ? "badge badge-gig" : "badge badge-job",
            listing.category
          )
        );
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

        const viewAppsBtn = createEl(
          "button",
          "btn btn-primary btn-sm",
          "View Applicants"
        );
        viewAppsBtn.type = "button";
        viewAppsBtn.addEventListener("click", async () => {
          const willOpen = drawer.classList.contains("hidden");
          if (willOpen) {
            drawer.classList.remove("hidden");
            await renderApplicantsInto(drawer, listing.id);
          } else {
            drawer.classList.add("hidden");
          }
        });
        btnRow.appendChild(viewAppsBtn);

        if (!isExpired) {
          const editBtn = createEl("button", "btn btn-outline btn-sm", "Edit");
          editBtn.type = "button";
          editBtn.addEventListener("click", () => startEditListing(listing));
          btnRow.appendChild(editBtn);

          const nextStatus = listing.status === "open" ? "closed" : "open";
          const toggleLabel =
            listing.status === "open" ? "Close Listing" : "Re-open Listing";
          const toggleBtn = createEl("button", "btn btn-outline btn-sm", toggleLabel);
          toggleBtn.type = "button";
          toggleBtn.addEventListener("click", async () => {
            try {
              await apiRequest(`/api/listings/${listing.id}`, {
                method: "PUT",
                body: { status: nextStatus },
              });
              showMessage(
                "dashboard-message",
                `Listing marked as '${nextStatus}'.`,
                false
              );
              await loadMyListings();
            } catch (err) {
              showMessage("dashboard-message", err.message, true);
            }
          });
          btnRow.appendChild(toggleBtn);
        }

        const deleteBtn = createEl("button", "btn btn-danger btn-sm", "Delete");
        deleteBtn.type = "button";
        deleteBtn.addEventListener("click", async () => {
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
        });
        btnRow.appendChild(deleteBtn);

        card.appendChild(btnRow);
        card.appendChild(drawer);
        listingsContainer.appendChild(card);

        if (expandedListingId && expandedListingId === listing.id) {
          drawer.classList.remove("hidden");
          renderApplicantsInto(drawer, listing.id);
        }
      });
    } catch (err) {
      showMessage("dashboard-message", err.message, true);
    }
  }

  listingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("listing-form-error", "");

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

function initSeekerDashboard() {
  const appsContainer = document.getElementById("seeker-applications-list");

  async function loadMyApplications() {
    try {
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

      apps.forEach((app) => {
        const card = createEl("article", "item-card");

        const badges = createEl("div", "badge-row");
        const statusClass =
          app.status === "accepted"
            ? "badge badge-ok"
            : app.status === "interview"
              ? "badge badge-student"
              : app.status === "rejected"
                ? "badge badge-expired"
                : "badge badge-warn";
        badges.appendChild(createEl("span", statusClass, `Application: ${app.status}`));
        badges.appendChild(
          createEl("span", "badge badge-job", `Listing: ${app.listing_status}`)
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
        card.appendChild(
          createEl("p", "card-meta", `Availability: ${app.availability}`)
        );
        card.appendChild(createEl("p", "card-desc", app.pitch));

        const editBox = createEl("div", "inline-edit-box hidden");
        const btnRow = createEl("div", "button-row");

        if (app.status === "pending") {
          const editToggleBtn = createEl(
            "button",
            "btn btn-outline btn-sm",
            "Edit Pending Application"
          );
          editToggleBtn.type = "button";

          const editForm = createEl("form", "");
          editForm.noValidate = true;

          const emailId = `edit-email-${app.id}`;
          const availId = `edit-avail-${app.id}`;
          const pitchId = `edit-pitch-${app.id}`;

          const emailGroup = createEl("div", "form-group");
          const emailLabel = createEl("label", "", "Contact Email");
          emailLabel.setAttribute("for", emailId);
          const emailInput = createEl("input", "");
          emailInput.type = "email";
          emailInput.id = emailId;
          emailInput.value = app.contact_email;
          emailGroup.appendChild(emailLabel);
          emailGroup.appendChild(emailInput);

          const availGroup = createEl("div", "form-group");
          const availLabel = createEl("label", "", "Availability");
          availLabel.setAttribute("for", availId);
          const availInput = createEl("input", "");
          availInput.type = "text";
          availInput.id = availId;
          availInput.value = app.availability;
          availGroup.appendChild(availLabel);
          availGroup.appendChild(availInput);

          const pitchGroup = createEl("div", "form-group");
          const pitchLabel = createEl("label", "", "Pitch");
          pitchLabel.setAttribute("for", pitchId);
          const pitchInput = createEl("textarea", "");
          pitchInput.id = pitchId;
          pitchInput.rows = 3;
          pitchInput.value = app.pitch;
          pitchGroup.appendChild(pitchLabel);
          pitchGroup.appendChild(pitchInput);

          const editActions = createEl("div", "button-row");
          const saveBtn = createEl("button", "btn btn-primary btn-sm", "Save Update");
          saveBtn.type = "submit";
          const cancelBtn = createEl("button", "btn btn-outline btn-sm", "Cancel");
          cancelBtn.type = "button";
          cancelBtn.addEventListener("click", () => editBox.classList.add("hidden"));
          editActions.appendChild(saveBtn);
          editActions.appendChild(cancelBtn);

          editForm.appendChild(emailGroup);
          editForm.appendChild(availGroup);
          editForm.appendChild(pitchGroup);
          editForm.appendChild(editActions);

          editForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const updatedEmail = emailInput.value.trim();
            const updatedAvail = availInput.value.trim();
            const updatedPitch = pitchInput.value.trim();

            if (!EMAIL_PATTERN.test(updatedEmail)) {
              showMessage("dashboard-message", "Please provide a valid contact email.", true);
              emailInput.focus();
              return;
            }
            if (updatedAvail.length < 3 || updatedAvail.length > 150) {
              showMessage("dashboard-message", "Availability must be 3 to 150 characters.", true);
              availInput.focus();
              return;
            }
            if (updatedPitch.length < 10 || updatedPitch.length > 1000) {
              showMessage("dashboard-message", "Pitch must be 10 to 1000 characters.", true);
              pitchInput.focus();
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
          editToggleBtn.addEventListener("click", () => {
            editBox.classList.toggle("hidden");
          });
          btnRow.appendChild(editToggleBtn);
        }

        const withdrawBtn = createEl(
          "button",
          "btn btn-danger btn-sm",
          "Withdraw Application"
        );
        withdrawBtn.type = "button";
        withdrawBtn.addEventListener("click", async () => {
          try {
            await apiRequest(`/api/applications/${app.id}`, { method: "DELETE" });
            showMessage("dashboard-message", "Application withdrawn.", false);
            await loadMyApplications();
          } catch (err) {
            showMessage("dashboard-message", err.message, true);
          }
        });
        btnRow.appendChild(withdrawBtn);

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
