/**
 * Admin page - login, menu CRUD, order history, monthly summary
 */
let isAdmin = false;
let editingItemId = null;

function checkAdminSession() {
  isAdmin = sessionStorage.getItem("smts_admin_logged_in") === "true";
  updateAdminVisibility();
}

function updateAdminVisibility() {
  const loginSection = document.getElementById("adminLoginSection");
  const dashboard = document.getElementById("adminDashboard");
  if (!loginSection || !dashboard) return;
  if (isAdmin) {
    loginSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    renderAdminMenuTable();
    renderOrderHistory();
    renderMonthlySummary();
  } else {
    loginSection.classList.remove("hidden");
    dashboard.classList.add("hidden");
  }
}

function resetItemForm() {
  editingItemId = null;
  const form = document.getElementById("itemForm");
  if (form) form.reset();
  const label = document.getElementById("itemFormSubmitLabel");
  const cancelBtn = document.getElementById("cancelEditItemBtn");
  if (label) label.textContent = "Add Item";
  if (cancelBtn) cancelBtn.classList.add("hidden");
}

function renderAdminMenuTable() {
  const body = document.getElementById("adminItemsTableBody");
  if (!body) return;
  const menu = loadMenu();
  if (!menu.length) {
    body.innerHTML = '<tr><td colspan="5">No items. Add new items above.</td></tr>';
    return;
  }
  body.innerHTML = menu
    .map(
      (item) => `
      <tr data-id="${item.id}">
        <td>${item.name}</td>
        <td>${item.category}</td>
        <td>${item.price}</td>
        <td>${item.image ? `<img src="${item.image}" alt="${item.name}" />` : "Default"}</td>
        <td>
          <button type="button" class="btn small ghost edit-item-btn">Edit</button>
          <button type="button" class="btn small ghost delete-item-btn">Delete</button>
        </td>
      </tr>`
    )
    .join("");

  body.querySelectorAll(".edit-item-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tr = btn.closest("tr");
      const id = tr?.dataset.id;
      if (!id) return;
      const item = loadMenu().find((m) => m.id === id);
      if (!item) return;
      editingItemId = id;
      document.getElementById("editItemId").value = id;
      document.getElementById("itemName").value = item.name;
      document.getElementById("itemPrice").value = String(item.price);
      document.getElementById("itemCategory").value = item.category;
      document.getElementById("itemFormSubmitLabel").textContent = "Update Item";
      document.getElementById("cancelEditItemBtn").classList.remove("hidden");
    });
  });
  body.querySelectorAll(".delete-item-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.closest("tr")?.dataset.id;
      if (!id || !confirm("Delete this item?")) return;
      saveMenu(loadMenu().filter((m) => m.id !== id));
      renderAdminMenuTable();
      showToast("Item deleted.");
    });
  });
}

function renderOrderHistory() {
  const body = document.getElementById("orderHistoryBody");
  if (!body) return;
  const orders = getOrders().slice().reverse();
  if (!orders.length) {
    body.innerHTML = '<tr><td colspan="4">No orders yet.</td></tr>';
    return;
  }
  body.innerHTML = orders
    .map((o) => {
      const d = new Date(o.dateTime);
      return `<tr>
        <td>${d.toLocaleDateString()} ${d.toLocaleTimeString()}</td>
        <td>${o.customer?.name || "Guest"}</td>
        <td>${o.totalAmount}</td>
        <td>${o.paymentStatus || "-"}</td>
      </tr>`;
    })
    .join("");
}

function renderMonthlySummary() {
  const list = document.getElementById("monthlySummary");
  if (!list) return;
  const orders = getOrders();
  if (!orders.length) {
    list.innerHTML = "<li>No sales yet.</li>";
    return;
  }
  const byMonth = {};
  orders.forEach((o) => {
    const d = new Date(o.dateTime);
    if (isNaN(d.getTime())) return;
    const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    byMonth[k] = (byMonth[k] || 0) + (o.totalAmount || 0);
  });
  list.innerHTML = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, total]) => {
      const [y, m] = k.split("-");
      const label = new Date(y, m - 1, 1).toLocaleString(undefined, { month: "long", year: "numeric" });
      return `<li>${label} – ₹${total}</li>`;
    })
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();

  document.getElementById("adminLoginForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const user = document.getElementById("adminUsername").value.trim();
    const pass = document.getElementById("adminPassword").value.trim();
    if (user === "admin" && pass === "1234") {
      isAdmin = true;
      sessionStorage.setItem("smts_admin_logged_in", "true");
      updateAdminVisibility();
      showToast("Admin login successful.");
    } else showToast("Invalid username or password.");
  });

  document.getElementById("adminLogoutBtn")?.addEventListener("click", () => {
    isAdmin = false;
    sessionStorage.removeItem("smts_admin_logged_in");
    updateAdminVisibility();
    showToast("Logged out.");
  });

  document.getElementById("itemForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("itemName").value.trim();
    const price = parseInt(document.getElementById("itemPrice").value, 10);
    const category = document.getElementById("itemCategory").value;
    const fileInput = document.getElementById("itemImage");
    if (!name || !price || price <= 0) {
      showToast("Enter valid name and price.");
      return;
    }
    const menu = loadMenu();
    const save = (imgUrl) => {
      if (editingItemId) {
        const item = menu.find((m) => m.id === editingItemId);
        if (item) {
          item.name = name;
          item.price = price;
          item.category = category;
          if (imgUrl != null) item.image = imgUrl;
        }
        showToast("Item updated.");
      } else {
        menu.push({
          id: category + "-" + name.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now().toString(36),
          name,
          price,
          category,
          ...(imgUrl && { image: imgUrl }),
        });
        showToast("Item added.");
      }
      saveMenu(menu);
      renderAdminMenuTable();
      resetItemForm();
    };
    const file = fileInput?.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => save(reader.result);
      reader.readAsDataURL(file);
    } else save(undefined);
  });

  document.getElementById("cancelEditItemBtn")?.addEventListener("click", resetItemForm);

  checkAdminSession();
  setupNavToggle();
  setupFadeIn();
});
