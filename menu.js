/**
 * Menu page - show all items, add to cart
 */
let currentSearch = "";
let currentCategory = "all";

function applyFilters(allMenu) {
  return allMenu.filter((item) => {
    const catOk = currentCategory === "all" || item.category === currentCategory;
    const searchOk = !currentSearch || item.name.toLowerCase().includes(currentSearch.toLowerCase());
    return catOk && searchOk;
  });
}

function addToCart(itemId, quantity) {
  const menu = loadMenu();
  const item = menu.find((m) => m.id === itemId);
  if (!item) return;
  const cart = getCart();
  const existing = cart.find((c) => c.id === itemId);
  if (existing) existing.quantity = (existing.quantity || 0) + quantity;
  else cart.push({ id: item.id, name: item.name, category: item.category, price: item.price, quantity });
  saveCart(cart);
  renderMenu();
  showToast("Item added to cart.");
}

function renderMenu() {
  const grid = document.getElementById("menuGrid");
  if (!grid) return;
  const menu = loadMenu();
  const filtered = applyFilters(menu);
  if (filtered.length === 0) {
    grid.innerHTML = '<p class="cart-empty">No items found. Try a different search or category.</p>';
    return;
  }
  grid.innerHTML = filtered
    .map((item) => {
      const imgUrl = getImageUrlForItem(item);
      return `
        <article class="menu-card fade-in-section" data-id="${item.id}">
          <img src="${imgUrl}" alt="${item.name}" loading="lazy" />
          <div class="menu-card-body">
            <h4 class="menu-card-title">${item.name}</h4>
            <span class="menu-card-price">₹${item.price}</span>
            <div class="menu-card-controls">
              <div class="qty-controls">
                <button type="button" class="qty-btn qty-minus" data-id="${item.id}">−</button>
                <span class="qty-value" data-id="${item.id}">1</span>
                <button type="button" class="qty-btn qty-plus" data-id="${item.id}">+</button>
              </div>
              <button type="button" class="btn primary small btn-add" data-id="${item.id}">Add to Cart</button>
            </div>
          </div>
        </article>`;
    })
    .join("");

  grid.querySelectorAll(".qty-plus").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const span = grid.querySelector(`.qty-value[data-id="${id}"]`);
      const n = parseInt(span.textContent || "1", 10) || 1;
      span.textContent = n + 1;
    });
  });
  grid.querySelectorAll(".qty-minus").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const span = grid.querySelector(`.qty-value[data-id="${id}"]`);
      const n = Math.max(1, (parseInt(span.textContent || "1", 10) || 1) - 1);
      span.textContent = n;
    });
  });
  grid.querySelectorAll(".btn-add").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const span = grid.querySelector(`.qty-value[data-id="${id}"]`);
      const qty = Math.max(1, parseInt(span.textContent || "1", 10) || 1);
      addToCart(id, qty);
    });
  });
  setupFadeIn();
}

document.addEventListener("DOMContentLoaded", () => {
  renderMenu();
  updateCartBadge();

  const searchInput = document.getElementById("searchInput");
  const categoryFilter = document.getElementById("categoryFilter");
  if (searchInput) searchInput.addEventListener("input", () => { currentSearch = searchInput.value; renderMenu(); });
  if (categoryFilter) categoryFilter.addEventListener("change", () => { currentCategory = categoryFilter.value; renderMenu(); });

  const floatBtn = document.getElementById("floatingCartBtn");
  if (floatBtn) floatBtn.addEventListener("click", () => window.location.href = "cart.html");

  setupNavToggle();
  setupFadeIn();
});
