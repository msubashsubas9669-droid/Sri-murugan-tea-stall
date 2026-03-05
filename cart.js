/**
 * Cart page: show cart items, Place Order → Pay Now / Cash on Delivery → User details → (if Pay Now: QR) → Send to WhatsApp
 *
 * NOTE: Wrapped in an IIFE so we don't redeclare global consts from shared.js.
 */
(function () {
  let selectedPaymentMethod = null; // "paynow" | "cod"

  // Read cart from localStorage directly so cart page always shows items (same key as menu uses)
  function getCartFromStorage() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCartLocal(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    if (typeof updateCartBadge === "function") updateCartBadge();
  }

  function getTotalLocal() {
    return getCartFromStorage().reduce(
      (sum, item) => sum + (item.price || 0) * (item.quantity || 0),
      0
    );
  }

  function updateCartQuantity(itemId, delta) {
    const cart = getCartFromStorage();
    const item = cart.find((c) => c.id === itemId);
    if (!item) return;
    const newQty = (item.quantity || 0) + delta;
    if (newQty <= 0) removeFromCart(itemId);
    else {
      item.quantity = newQty;
      saveCartLocal(cart);
      renderCart();
    }
  }

  function removeFromCart(itemId) {
    const cart = getCartFromStorage().filter((c) => c.id !== itemId);
    saveCartLocal(cart);
    renderCart();
  }

  function clearCart() {
    localStorage.setItem(CART_KEY, "[]");
    if (typeof updateCartBadge === "function") updateCartBadge();
    renderCart();
  }

  function renderCart() {
    const container = document.getElementById("cartItems");
    const totalEl = document.getElementById("cartTotal");
    const placeOrderBtn = document.getElementById("placeOrderBtn");
    if (!container || !totalEl) return;

    const cart = getCartFromStorage();

    if (cart.length === 0) {
      container.innerHTML =
        '<p class="cart-empty">Your cart is empty.<br><a href="menu.html">Add items from Menu</a> to place an order.</p>';
      totalEl.textContent = "0";
      return;
    }

    container.innerHTML = cart
      .map((item) => {
        const subtotal = item.price * (item.quantity || 0);
        return `
          <div class="cart-item" data-id="${item.id}">
            <div>
              <div class="cart-item-title">${item.name}</div>
              <div class="cart-item-meta">₹${item.price} each</div>
            </div>
            <div class="cart-item-total">₹${subtotal}</div>
            <div class="cart-item-actions">
              <button type="button" class="qty-minus-cart" data-id="${item.id}">−</button>
              <span>${item.quantity}</span>
              <button type="button" class="qty-plus-cart" data-id="${item.id}">+</button>
              <button type="button" class="cart-remove-btn" data-id="${item.id}">Remove</button>
            </div>
          </div>`;
      })
      .join("");

    totalEl.textContent = getTotalLocal();
    if (typeof updateCartBadge === "function") updateCartBadge();

    container
      .querySelectorAll(".qty-minus-cart")
      .forEach((b) =>
        b.addEventListener("click", () => updateCartQuantity(b.dataset.id, -1))
      );
    container
      .querySelectorAll(".qty-plus-cart")
      .forEach((b) =>
        b.addEventListener("click", () => updateCartQuantity(b.dataset.id, 1))
      );
    container
      .querySelectorAll(".cart-remove-btn")
      .forEach((b) =>
        b.addEventListener("click", () => removeFromCart(b.dataset.id))
      );
  }

  function buildWhatsAppMessage(
    name,
    phone,
    address,
    orderType,
    paymentMethod,
    message,
    cart,
    total
  ) {
    const typeLabel = orderType === "homedelivery" ? "Home Delivery" : "Dine In";
    const payLabel =
      paymentMethod === "paynow" ? "Pay Now (Online)" : "Cash on Delivery";
    let text = `*New Order - Sri Murugan Tea Stall*\n\n`;
    text += `*Customer:* ${name}\n`;
    text += `*Mobile:* ${phone}\n`;
    text += `*Address:* ${address}\n`;
    text += `*Order Type:* ${typeLabel}\n`;
    text += `*Payment:* ${payLabel}\n\n`;
    text += `*Items:*\n`;
    cart.forEach((i) => {
      text += `- ${i.name} x ${i.quantity} = ₹${i.price * i.quantity}\n`;
    });
    text += `\n*Grand Total: ₹${total}*\n`;
    if (message) text += `\n*Note:* ${message}`;
    return encodeURIComponent(text);
  }

  function openModal(id) {
    document.getElementById(id).classList.add("visible");
    document.body.style.overflow = "hidden";
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("visible");
    document.body.style.overflow = "";
  }

  function sendOrderToWhatsApp() {
    const name = document.getElementById("orderName").value.trim();
    const phone = document.getElementById("orderPhone").value.trim();
    const address = document.getElementById("orderAddress").value.trim();
    const orderType =
      document.querySelector('input[name="orderType"]:checked')?.value ||
      "dinein";
    const message = document.getElementById("orderMessage").value.trim();
    const cart = getCartFromStorage();
    const total = getTotalLocal();

    const order = {
      id: "order-" + Date.now().toString(36),
      dateTime: new Date().toISOString(),
      customer: { name, phone, address, orderType, message },
      items: [...cart],
      totalAmount: total,
      paymentMethod: selectedPaymentMethod,
    };

    const orders = (function () {
      try {
        const raw = localStorage.getItem(ORDERS_KEY);
        if (!raw) return [];
        const p = JSON.parse(raw);
        return Array.isArray(p) ? p : [];
      } catch {
        return [];
      }
    })();
    orders.push(order);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));

    const waText = buildWhatsAppMessage(
      name,
      phone,
      address,
      orderType,
      selectedPaymentMethod,
      message,
      cart,
      total
    );
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`;
    window.open(url, "_blank");

    clearCart();
    document.getElementById("orderForm").reset();
    closeModal("customerDetailsModal");
    closeModal("qrModal");
    showToast("Order sent to WhatsApp. Thank you!");
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderCart();
    if (typeof updateCartBadge === "function") updateCartBadge();

    document.getElementById("clearCartBtn")?.addEventListener("click", () => {
      if (getCartFromStorage().length === 0) return;
      if (confirm("Clear all items from cart?")) clearCart();
    });

    // Place Order → show payment method modal (or empty-cart message)
    document.getElementById("placeOrderBtn")?.addEventListener("click", () => {
      if (getCartFromStorage().length === 0) {
        alert("Your cart is empty. Add items.");
        showToast("Your cart is empty. Add items.");
        return;
      }
      openModal("paymentMethodModal");
    });

    // Payment method modal
    document
      .getElementById("closePaymentMethod")
      ?.addEventListener("click", () => closeModal("paymentMethodModal"));

    document.getElementById("payNowBtn")?.addEventListener("click", () => {
      selectedPaymentMethod = "paynow";
      closeModal("paymentMethodModal");
      openModal("customerDetailsModal");
    });

    document
      .getElementById("cashOnDeliveryBtn")
      ?.addEventListener("click", () => {
        selectedPaymentMethod = "cod";
        closeModal("paymentMethodModal");
        openModal("customerDetailsModal");
      });

    // Customer details modal
    document
      .getElementById("closeCustomerDetails")
      ?.addEventListener("click", () => closeModal("customerDetailsModal"));

    document.getElementById("orderForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("orderName").value.trim();
      const phone = document.getElementById("orderPhone").value.trim();
      const address = document.getElementById("orderAddress").value.trim();
      if (!name || !phone || !address) {
        showToast("Please enter name, mobile number and address.");
        return;
      }

      if (selectedPaymentMethod === "paynow") {
        closeModal("customerDetailsModal");
        document.getElementById("qrAmount").textContent = getTotalLocal();
        openModal("qrModal");
      } else {
        sendOrderToWhatsApp();
      }
    });

    // QR modal (Pay Now)
    document
      .getElementById("closeQrModal")
      ?.addEventListener("click", () => closeModal("qrModal"));
    document
      .getElementById("confirmPaymentAndSendBtn")
      ?.addEventListener("click", () => {
        sendOrderToWhatsApp();
      });

    // Close modals on overlay click
    ["paymentMethodModal", "customerDetailsModal", "qrModal"].forEach((id) => {
      const el = document.getElementById(id);
      if (el)
        el.addEventListener("click", (ev) => {
          if (ev.target === el) closeModal(id);
        });
    });

    if (typeof setupNavToggle === "function") setupNavToggle();
    if (typeof setupFadeIn === "function") setupFadeIn();
  });
})();
