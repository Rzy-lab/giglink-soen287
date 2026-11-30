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

      const responseChoices = [
        { label: "Invite to Interview", status: "interview", cls: "btn btn-outline btn-sm" },
        { label: "Accept", status: "accepted", cls: "btn btn-success btn-sm" },
        { label: "Reject", status: "rejected", cls: "btn btn-danger btn-sm" },
      ];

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
              await renderApplicantsInto(drawer, listing.id);
            } else {
              drawer.classList.add("hidden");
            }
          })
        );

        if (!isExpired) {
          btnRow.appendChild(
            createButton("Edit", "btn btn-outline btn-sm", () => startEditListing(listing))
          );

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
        card.appendChild(createEl("p", "card-desc", app.pitch));

        const editBox = createEl("div", "inline-edit-box hidden");
        const btnRow = createEl("div", "button-row");

        if (app.status === "pending") {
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
