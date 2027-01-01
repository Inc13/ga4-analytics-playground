
window.dataLayer = window.dataLayer || [];

const CART_STORAGE_KEY = "nordicCart";

// Cart helpers
function getCart() {
    try {
        const cart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
        return Array.isArray(cart) ? cart : [];
    } catch {
        return [];
    }
}

function saveCart(cart) {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function getCartCount() {
    return getCart().reduce((total, item) => total + item.quantity, 0);
}

function updateCartCount() {
    const countElement = document.querySelector("#cart-count");

    if (countElement) {
        countElement.textContent = getCartCount();
    }
}

function formatPrice(price) {
    return new Intl.NumberFormat("en-IE", {
        style: "currency",
        currency: "EUR"
    }).format(price);
}

// GA4 ecommerce event helper
function pushEcommerceEvent(eventName, items) {
    const value = items.reduce(
        (total, item) => total + item.price * item.quantity,
        0
    );

    window.dataLayer.push({ ecommerce: null });

    window.dataLayer.push({
        event: eventName,
        ecommerce: {
            currency: "EUR",
            value,
            items
        }
    });
}

// Product page
function initializeProductPage() {
    const productElement = document.querySelector("[data-product-id]");

    if (!productElement) return;

    const product = {
        item_id: productElement.dataset.productId,
        item_name: productElement.dataset.productName,
        item_category: productElement.dataset.productCategory,
        price: Number(productElement.dataset.productPrice)
    };

    pushEcommerceEvent("view_item", [
        { ...product, quantity: 1 }
    ]);

    const quantityInput = document.querySelector("#quantity");
    const addToCartButton = document.querySelector("#add-to-cart");
    const feedback = document.querySelector("#product-feedback");

    addToCartButton.addEventListener("click", () => {
        const quantity = Math.max(
            1,
            Math.min(10, parseInt(quantityInput.value, 10) || 1)
        );

        quantityInput.value = quantity;

        const cart = getCart();
        const existingItem = cart.find(
            item => item.item_id === product.item_id
        );

        if (existingItem) {
            existingItem.quantity += quantity;
        } else {
            cart.push({ ...product, quantity });
        }

        saveCart(cart);
        updateCartCount();

        pushEcommerceEvent("add_to_cart", [
            { ...product, quantity }
        ]);

        feedback.textContent =
            `${quantity} × ${product.item_name} added to cart.`;
    });
}

// Cart page
function initializeCartPage() {
    const cartItemsElement = document.querySelector("#cart-items");

    if (!cartItemsElement) return;

    const cartContent = document.querySelector("#cart-content");
    const emptyCart = document.querySelector("#empty-cart");
    const subtotalElement = document.querySelector("#cart-subtotal");
    const totalElement = document.querySelector("#cart-total");

    function renderCart() {
        const cart = getCart();

        cartItemsElement.replaceChildren();

        updateCartCount();

        if (cart.length === 0) {
            cartContent.hidden = true;
            emptyCart.hidden = false;
            return;
        }

        cartContent.hidden = false;
        emptyCart.hidden = true;

        cart.forEach(item => {
            const row = document.createElement("article");
            row.className = "cart-item";

            const image = document.createElement("div");
            image.className = "cart-item-image product-image-one";

            const info = document.createElement("div");
            info.className = "cart-item-info";

            const name = document.createElement("h3");
            name.textContent = item.item_name;

            const category = document.createElement("p");
            category.textContent = item.item_category;

            const actions = document.createElement("div");
            actions.className = "cart-item-actions";

            const quantity = document.createElement("input");
            quantity.type = "number";
            quantity.min = "1";
            quantity.max = "10";
            quantity.value = item.quantity;
            quantity.setAttribute("aria-label", `Quantity for ${item.item_name}`);

            quantity.addEventListener("change", () => {
                const newQuantity = Math.max(
                    1,
                    Math.min(10, parseInt(quantity.value, 10) || 1)
                );

                const updatedCart = getCart();
                const updatedItem = updatedCart.find(
                    cartItem => cartItem.item_id === item.item_id
                );

                if (updatedItem) {
                    updatedItem.quantity = newQuantity;
                    saveCart(updatedCart);
                }

                renderCart();
            });

            const removeButton = document.createElement("button");
            removeButton.className = "remove-item";
            removeButton.type = "button";
            removeButton.textContent = "Remove";

            removeButton.addEventListener("click", () => {
                const currentCart = getCart();
                const removedItem = currentCart.find(
                    cartItem => cartItem.item_id === item.item_id
                );

                if (!removedItem) return;

                // GA4: remove_from_cart
                pushEcommerceEvent("remove_from_cart", [
                    { ...removedItem }
                ]);

                const updatedCart = currentCart.filter(
                    cartItem => cartItem.item_id !== item.item_id
                );

                saveCart(updatedCart);
                renderCart();
            });

            actions.append(quantity, removeButton);
            info.append(name, category, actions);

            const price = document.createElement("div");
            price.className = "cart-item-price";
            price.textContent = formatPrice(item.price * item.quantity);

            row.append(image, info, price);
            cartItemsElement.append(row);
        });

        const subtotal = cart.reduce(
            (total, item) => total + item.price * item.quantity,
            0
        );

        subtotalElement.textContent = formatPrice(subtotal);
        totalElement.textContent = formatPrice(subtotal);
    }

    const initialCart = getCart();

    if (initialCart.length > 0) {
        pushEcommerceEvent("view_cart", initialCart);
    }

    renderCart();
}

function initializeCheckoutPage() {
    const checkoutForm = document.querySelector("#checkout-form");

    // This function only runs on the checkout page.
    if (!checkoutForm) return;

    const checkoutContent = document.querySelector("#checkout-content");
    const checkoutEmpty = document.querySelector("#checkout-empty");
    const checkoutItems = document.querySelector("#checkout-items");

    const subtotalElement = document.querySelector("#checkout-subtotal");
    const deliveryElement = document.querySelector("#checkout-delivery");
    const totalElement = document.querySelector("#checkout-total");

    const deliverySelect = document.querySelector("#delivery-method");

    function renderCheckout() {
        const cart = getCart();

        // Handle an empty cart.
        if (cart.length === 0) {
            checkoutContent.hidden = true;
            checkoutEmpty.hidden = false;
            return;
        }

        checkoutContent.hidden = false;
        checkoutEmpty.hidden = true;

        // Calculate subtotal.
        const subtotal = cart.reduce((total, item) => {
            return total + item.price * item.quantity;
        }, 0);

        // Calculate delivery cost.
        const delivery = deliverySelect.value === "pickup" ? 0 : 5;

        // Calculate final total.
        const total = subtotal + delivery;

        // Render cart items.
        checkoutItems.replaceChildren();

        cart.forEach(item => {
            const row = document.createElement("div");
            row.className = "checkout-item";

            const name = document.createElement("span");
            name.className = "checkout-item-name";
            name.textContent = `${item.item_name} × ${item.quantity}`;

            const price = document.createElement("span");
            price.className = "checkout-item-price";
            price.textContent = formatPrice(item.price * item.quantity);

            row.append(name, price);
            checkoutItems.appendChild(row);
        });

        // Update summary.
        subtotalElement.textContent = formatPrice(subtotal);
        deliveryElement.textContent = formatPrice(delivery);
        totalElement.textContent = formatPrice(total);
    }

    // Recalculate when delivery method changes.
    deliverySelect.addEventListener("change", renderCheckout);

    // Prevent form submission until checkout processing is implemented.
    checkoutForm.addEventListener("submit", event => {
        event.preventDefault();
    });

    renderCheckout();
}

// Initialize page features
updateCartCount();
initializeProductPage();
initializeCartPage();
initializeCheckoutPage();
