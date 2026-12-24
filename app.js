"use strict";

const STORAGE_KEY = "flashcards-app-data";

const elements = {
  deckList: document.querySelector("#deck-list"),
  deckTitle: document.querySelector("#deck-title"),
  deckDescription: document.querySelector("#deck-description"),
  addDeckButton: document.querySelector("#add-deck-button"),
  editDeckButton: document.querySelector("#edit-deck-button"),
  deleteDeckButton: document.querySelector("#delete-deck-button"),
  deckModal: document.querySelector("#deck-modal"),
  deckForm: document.querySelector("#deck-form"),
  deckModalTitle: document.querySelector("#deck-modal-title"),
  deckNameInput: document.querySelector("#deck-name"),
  deckDescriptionInput: document.querySelector("#deck-description-input"),
  confirmModal: document.querySelector("#confirm-modal"),
  confirmForm: document.querySelector("#confirm-form"),
  confirmMessage: document.querySelector("#confirm-message"),
  cardList: document.querySelector("#card-list"),
  cardModal: document.querySelector("#card-modal"),
  cardForm: document.querySelector("#card-form"),
  cardModalTitle: document.querySelector("#card-modal-title"),
  cardFrontInput: document.querySelector("#card-front-input"),
  cardBackInput: document.querySelector("#card-back-input"),
  addCardButton: document.querySelector("#add-card-button"),
  flashcard: document.querySelector("#flashcard"),
  cardFront: document.querySelector("#card-front"),
  cardBack: document.querySelector("#card-back"),
  studyHeading: document.querySelector("#study-heading"),
  previousCardButton: document.querySelector("#previous-card-button"),
  flipCardButton: document.querySelector("#flip-card-button"),
  nextCardButton: document.querySelector("#next-card-button"),
  shuffleButton: document.querySelector("#shuffle-button"),
  searchForm: document.querySelector("#search-form"),
  searchInput: document.querySelector("#search-input"),
  toastRegion: document.querySelector("#toast-region"),
  menuButton: document.querySelector("#menu-button"),
  sidebar: document.querySelector("#sidebar"),
};

let decks = loadDecks();
let selectedDeckId = loadSelectedDeckId();
let editingDeckId = null;
let editingCardId = null;
let currentCardIndex = 0;
let confirmAction = null;
let searchQuery = "";
const modalOpeners = new WeakMap();

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadSelectedDeckId() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return null;
    }

    const parsed = JSON.parse(saved);
    return typeof parsed?.selectedDeckId === "string"
      ? parsed.selectedDeckId
      : null;
  } catch (error) {
    console.error("No se pudo cargar el ultimo mazo seleccionado:", error);
    return null;
  }
}

function loadDecks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return [];
    }

    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.decks)) {
      return [];
    }

    return parsed.decks
      .filter((deck) => deck && typeof deck.name === "string")
      .map((deck) => ({
        id: typeof deck.id === "string" ? deck.id : createId(),
        name: deck.name.trim(),
        description: typeof deck.description === "string" ? deck.description : "",
        cards: Array.isArray(deck.cards)
          ? deck.cards
              .filter((card) => card && typeof card.front === "string" && typeof card.back === "string")
              .map((card) => ({
                id: typeof card.id === "string" ? card.id : createId(),
                front: card.front,
                back: card.back,
              }))
          : [],
      }))
      .filter((deck) => deck.name);
  } catch (error) {
    console.error("No se pudieron cargar los mazos guardados:", error);
    return [];
  }
}

function saveDecks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ decks, selectedDeckId }));
  } catch (error) {
    console.error("No se pudieron guardar los mazos:", error);
    showToast("No se pudieron guardar los cambios.");
  }
}

function getSelectedDeck() {
  return decks.find((deck) => deck.id === selectedDeckId) ?? null;
}

function renderCurrentCard() {
  const deck = getSelectedDeck();
  const card = deck?.cards[currentCardIndex] ?? null;

  elements.flashcard.classList.remove("is-flipped");
  elements.flashcard.querySelector(".flashcard-back")?.setAttribute("aria-hidden", "true");
  elements.flashcard.querySelector(".flashcard-front")?.removeAttribute("aria-hidden");

  if (!card) {
    elements.cardFront.textContent = "Agrega una tarjeta para empezar";
    elements.cardBack.textContent = "La respuesta aparecera aqui";
    elements.studyHeading.textContent = "Sin tarjetas";
  } else {
    elements.cardFront.textContent = card.front;
    elements.cardBack.textContent = card.back;
    elements.studyHeading.textContent =
      `Tarjeta ${currentCardIndex + 1} de ${deck.cards.length}`;
  }

  const hasCards = Boolean(card);
  elements.previousCardButton.disabled = !hasCards;
  elements.nextCardButton.disabled = !hasCards;
  elements.flipCardButton.disabled = !hasCards;
  elements.shuffleButton.disabled = !hasCards;
}

function renderCards() {
  const deck = getSelectedDeck();
  elements.cardList.replaceChildren();

  if (!deck || deck.cards.length === 0) {
    const emptyItem = document.createElement("div");
    emptyItem.className = "empty-state card-empty";
    emptyItem.textContent = deck
      ? "Este mazo no tiene tarjetas."
      : "Selecciona o crea un mazo.";
    elements.cardList.append(emptyItem);
    return;
  }

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
  const visibleCards = normalizedQuery
    ? deck.cards
        .map((card, index) => ({ card, index }))
        .filter(({ card }) =>
          `${card.front} ${card.back}`.toLocaleLowerCase().includes(normalizedQuery),
        )
    : deck.cards.map((card, index) => ({ card, index }));

  if (visibleCards.length === 0) {
    const emptyItem = document.createElement("div");
    emptyItem.className = "empty-state card-empty";
    emptyItem.textContent = "No hay tarjetas que coincidan con la busqueda.";
    elements.cardList.append(emptyItem);
    return;
  }

  visibleCards.forEach(({ card, index }) => {
    const item = document.createElement("article");
    const front = document.createElement("p");
    const back = document.createElement("p");
    const actions = document.createElement("div");
    const editButton = document.createElement("button");
    const deleteButton = document.createElement("button");

    item.className = "card-item";
    item.dataset.cardId = card.id;
    item.classList.toggle("is-active", index === currentCardIndex);

    front.className = "card-item-front";
    front.textContent = card.front;
    back.className = "card-item-back";
    back.textContent = card.back;

    actions.className = "card-item-actions";
    editButton.type = "button";
    editButton.className = "button button-secondary button-small";
    editButton.dataset.editCardId = card.id;
    editButton.textContent = "Editar";
    deleteButton.type = "button";
    deleteButton.className = "icon-button danger-button";
    deleteButton.dataset.deleteCardId = card.id;
    deleteButton.setAttribute("aria-label", `Eliminar tarjeta: ${card.front}`);
    deleteButton.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M8 7l.75 13h6.5L16 7M10 11v5M14 11v5"></path></svg>';

    actions.append(editButton, deleteButton);
    item.append(front, back, actions);
    elements.cardList.append(item);
  });
}

function renderDecks() {
  elements.deckList.replaceChildren();

  if (decks.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty-state compact";
    emptyItem.textContent = "No hay mazos todavia.";
    elements.deckList.append(emptyItem);
  } else {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
    const visibleDecks = normalizedQuery
      ? decks.filter((deck) =>
          `${deck.name} ${deck.description} ${deck.cards
            .map((card) => `${card.front} ${card.back}`)
            .join(" ")}`
            .toLocaleLowerCase()
            .includes(normalizedQuery),
        )
      : decks;

    if (visibleDecks.length === 0) {
      const emptyItem = document.createElement("li");
      emptyItem.className = "empty-state compact";
      emptyItem.textContent = "No hay mazos que coincidan.";
      elements.deckList.append(emptyItem);
    } else {
    visibleDecks.forEach((deck) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const name = document.createElement("span");
      const count = document.createElement("span");

      item.className = "deck-item";
      button.type = "button";
      button.className = "deck-button";
      button.dataset.deckId = deck.id;
      button.setAttribute("aria-current", deck.id === selectedDeckId ? "true" : "false");
      name.className = "deck-name";
      name.textContent = deck.name;
      count.className = "deck-count";
      count.textContent = String(deck.cards.length);

      button.append(name, count);
      item.append(button);
      elements.deckList.append(item);
    });
    }
  }

  renderSelectedDeck();
}

function renderSelectedDeck() {
  const deck = getSelectedDeck();
  const hasDeck = Boolean(deck);

  elements.editDeckButton.disabled = !hasDeck;
  elements.deleteDeckButton.disabled = !hasDeck;

  if (!deck) {
    elements.deckTitle.textContent = "Mis flashcards";
    elements.deckDescription.textContent = "Crea un mazo para comenzar.";
    elements.addCardButton.disabled = true;
    currentCardIndex = 0;
    renderCards();
    renderCurrentCard();
    return;
  }

  elements.addCardButton.disabled = false;
  elements.deckTitle.textContent = deck.name;
  elements.deckDescription.textContent =
    deck.description || `${deck.cards.length} tarjeta${deck.cards.length === 1 ? "" : "s"}`;

  renderCards();
  renderCurrentCard();
}

function selectDeck(deckId) {
  if (!decks.some((deck) => deck.id === deckId)) {
    return;
  }

  selectedDeckId = deckId;
  currentCardIndex = 0;
  saveDecks();
  renderDecks();

  if (window.matchMedia("(max-width: 720px)").matches) {
    elements.sidebar.classList.remove("is-open");
  }
}

function openModal(modal, opener) {
  modalOpeners.set(modal, opener instanceof HTMLElement ? opener : document.activeElement);

  if (typeof modal.showModal === "function") {
    modal.showModal();
  } else {
    modal.setAttribute("open", "");
  }
}

function closeModal(modal) {
  if (typeof modal.close === "function") {
    modal.close();
  } else {
    modal.removeAttribute("open");
  }
}

function openDeckModal(mode, deckId = null) {
  editingDeckId = mode === "edit" ? deckId : null;
  const deck = editingDeckId ? decks.find((item) => item.id === editingDeckId) : null;

  elements.deckModalTitle.textContent = mode === "edit" ? "Editar mazo" : "Nuevo mazo";
  elements.deckNameInput.value = deck?.name ?? "";
  elements.deckDescriptionInput.value = deck?.description ?? "";

  openModal(elements.deckModal, mode === "edit" ? elements.editDeckButton : elements.addDeckButton);
  requestAnimationFrame(() => elements.deckNameInput.focus());
}

function openCardModal(mode, cardId = null) {
  const deck = getSelectedDeck();
  if (!deck) {
    showToast("Crea o selecciona un mazo primero.");
    return;
  }

  editingCardId = mode === "edit" ? cardId : null;
  const card = editingCardId
    ? deck.cards.find((item) => item.id === editingCardId)
    : null;

  elements.cardModalTitle.textContent =
    mode === "edit" ? "Editar tarjeta" : "Nueva tarjeta";
  elements.cardFrontInput.value = card?.front ?? "";
  elements.cardBackInput.value = card?.back ?? "";

  openModal(elements.cardModal, elements.addCardButton);
  requestAnimationFrame(() => elements.cardFrontInput.focus());
}

function openConfirmModal(message, action, opener) {
  confirmAction = action;
  elements.confirmMessage.textContent = message;
  openModal(elements.confirmModal, opener);
  requestAnimationFrame(() => {
    elements.confirmModal.querySelector(".button-danger")?.focus();
  });
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  elements.toastRegion.append(toast);

  window.setTimeout(() => toast.remove(), 3000);
}

function trapModalFocus(event, modal) {
  if (event.key !== "Tab") {
    return;
  }

  const focusable = Array.from(
    modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hidden);

  if (focusable.length === 0) {
    event.preventDefault();
    modal.focus();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function setupModal(modal) {
  modal.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeModal(modal);
  });

  modal.addEventListener("keydown", (event) => {
    trapModalFocus(event, modal);

    if (event.key === "Escape") {
      event.preventDefault();
      closeModal(modal);
    }
  });

  modal.addEventListener("close", () => {
    const opener = modalOpeners.get(modal);
    if (opener instanceof HTMLElement && document.contains(opener)) {
      opener.focus();
    }
  });

  modal.querySelectorAll("[data-close-modal]").forEach((button) => {
    button.addEventListener("click", () => closeModal(modal));
  });
}

elements.addCardButton.addEventListener("click", (event) => {
  openCardModal("create");
  modalOpeners.set(elements.cardModal, event.currentTarget);
});

elements.cardList.addEventListener("click", (event) => {
  const deck = getSelectedDeck();
  if (!deck) {
    return;
  }

  const editButton = event.target.closest("[data-edit-card-id]");
  if (editButton) {
    openCardModal("edit", editButton.dataset.editCardId);
    modalOpeners.set(elements.cardModal, editButton);
    return;
  }

  const deleteButton = event.target.closest("[data-delete-card-id]");
  if (deleteButton) {
    const card = deck.cards.find((item) => item.id === deleteButton.dataset.deleteCardId);
    if (!card) {
      return;
    }

    openConfirmModal(
      `¿Eliminar la tarjeta "${card.front}"? Esta accion no se puede deshacer.`,
      () => {
        deck.cards = deck.cards.filter((item) => item.id !== card.id);
        currentCardIndex = Math.min(currentCardIndex, Math.max(deck.cards.length - 1, 0));
        saveDecks();
        renderDecks();
        showToast("Tarjeta eliminada.");
      },
      deleteButton,
    );
    return;
  }

  const cardItem = event.target.closest("[data-card-id]");
  if (cardItem) {
    const cardIndex = deck.cards.findIndex((item) => item.id === cardItem.dataset.cardId);
    if (cardIndex >= 0) {
      currentCardIndex = cardIndex;
      renderCards();
      renderCurrentCard();
    }
  }
});

elements.cardForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!elements.cardForm.reportValidity()) {
    return;
  }

  const front = elements.cardFrontInput.value.trim();
  const back = elements.cardBackInput.value.trim();
  const deck = getSelectedDeck();

  if (!front || !back) {
    if (!front) {
      elements.cardFrontInput.setCustomValidity("Ingresa el contenido del anverso.");
      elements.cardFrontInput.reportValidity();
      elements.cardFrontInput.setCustomValidity("");
    } else {
      elements.cardBackInput.setCustomValidity("Ingresa el contenido del reverso.");
      elements.cardBackInput.reportValidity();
      elements.cardBackInput.setCustomValidity("");
    }
    return;
  }

  if (!deck) {
    closeModal(elements.cardModal);
    showToast("Crea o selecciona un mazo primero.");
    return;
  }

  if (editingCardId) {
    const card = deck.cards.find((item) => item.id === editingCardId);
    if (!card) {
      closeModal(elements.cardModal);
      return;
    }

    card.front = front;
    card.back = back;
    showToast("Tarjeta actualizada.");
  } else {
    deck.cards.push({ id: createId(), front, back });
    currentCardIndex = deck.cards.length - 1;
    showToast("Tarjeta creada.");
  }

  saveDecks();
  editingCardId = null;
  renderDecks();
  closeModal(elements.cardModal);
});

elements.flipCardButton.addEventListener("click", () => {
  elements.flashcard.classList.toggle("is-flipped");
  const flipped = elements.flashcard.classList.contains("is-flipped");
  elements.flashcard.querySelector(".flashcard-front")?.setAttribute(
    "aria-hidden",
    String(flipped),
  );
  elements.flashcard.querySelector(".flashcard-back")?.setAttribute(
    "aria-hidden",
    String(!flipped),
  );
});

elements.previousCardButton.addEventListener("click", () => {
  const deck = getSelectedDeck();
  if (!deck?.cards.length) {
    return;
  }

  currentCardIndex =
    (currentCardIndex - 1 + deck.cards.length) % deck.cards.length;
  renderCards();
  renderCurrentCard();
});

elements.nextCardButton.addEventListener("click", () => {
  const deck = getSelectedDeck();
  if (!deck?.cards.length) {
    return;
  }

  currentCardIndex = (currentCardIndex + 1) % deck.cards.length;
  renderCards();
  renderCurrentCard();
});

elements.shuffleButton.addEventListener("click", () => {
  const deck = getSelectedDeck();
  if (!deck?.cards.length) {
    return;
  }

  for (let index = deck.cards.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [deck.cards[index], deck.cards[randomIndex]] =
      [deck.cards[randomIndex], deck.cards[index]];
  }

  currentCardIndex = 0;
  saveDecks();
  renderDecks();
  showToast("Tarjetas mezcladas.");
});

elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
});

elements.searchInput.addEventListener("input", () => {
  searchQuery = elements.searchInput.value;
  renderDecks();
});

function isTypingTarget(target) {
  return (
    target instanceof HTMLElement &&
    (target.matches("input, textarea, select") ||
      target.isContentEditable)
  );
}

document.addEventListener("keydown", (event) => {
  if (
    isTypingTarget(event.target) ||
    document.querySelector("dialog[open]")
  ) {
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();
    if (!elements.flipCardButton.disabled) {
      elements.flipCardButton.click();
    }
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    if (!elements.previousCardButton.disabled) {
      elements.previousCardButton.click();
    }
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    if (!elements.nextCardButton.disabled) {
      elements.nextCardButton.click();
    }
  }
});

elements.deckList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-deck-id]");
  if (button) {
    selectDeck(button.dataset.deckId);
  }
});

elements.addDeckButton.addEventListener("click", () => openDeckModal("create"));

elements.editDeckButton.addEventListener("click", (event) => {
  if (!getSelectedDeck()) {
    return;
  }

  openDeckModal("edit", selectedDeckId);
  modalOpeners.set(elements.deckModal, event.currentTarget);
});

elements.deleteDeckButton.addEventListener("click", (event) => {
  const deck = getSelectedDeck();
  if (!deck) {
    return;
  }

  openConfirmModal(
    `¿Eliminar el mazo "${deck.name}" y todas sus tarjetas? Esta accion no se puede deshacer.`,
    () => {
      decks = decks.filter((item) => item.id !== deck.id);

      if (selectedDeckId === deck.id) {
        selectedDeckId = decks[0]?.id ?? null;
      }

      saveDecks();
      renderDecks();
      showToast(`Mazo "${deck.name}" eliminado.`);
    },
    event.currentTarget,
  );
});

elements.deckForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!elements.deckForm.reportValidity()) {
    return;
  }

  const name = elements.deckNameInput.value.trim();
  const description = elements.deckDescriptionInput.value.trim();

  if (!name) {
    elements.deckNameInput.setCustomValidity("Ingresa un nombre para el mazo.");
    elements.deckNameInput.reportValidity();
    elements.deckNameInput.setCustomValidity("");
    return;
  }

  if (editingDeckId) {
    const deck = decks.find((item) => item.id === editingDeckId);
    if (!deck) {
      closeModal(elements.deckModal);
      return;
    }

    deck.name = name;
    deck.description = description;
    showToast(`Mazo "${name}" actualizado.`);
  } else {
    const deck = {
      id: createId(),
      name,
      description,
      cards: [],
    };

    decks.push(deck);
    selectedDeckId = deck.id;
    showToast(`Mazo "${name}" creado.`);
  }

  saveDecks();
  editingDeckId = null;
  renderDecks();
  closeModal(elements.deckModal);
});

elements.confirmForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const action = confirmAction;
  confirmAction = null;
  closeModal(elements.confirmModal);

  if (typeof action === "function") {
    action();
  }
});

elements.confirmModal.addEventListener("close", () => {
  confirmAction = null;
});

elements.menuButton.addEventListener("click", () => {
  elements.sidebar.classList.toggle("is-open");
  elements.menuButton.setAttribute(
    "aria-expanded",
    String(elements.sidebar.classList.contains("is-open")),
  );
});

setupModal(elements.deckModal);
setupModal(elements.confirmModal);
setupModal(document.querySelector("#card-modal"));

if (!decks.some((deck) => deck.id === selectedDeckId)) {
  selectedDeckId = decks[0]?.id ?? null;
}

saveDecks();
renderDecks();