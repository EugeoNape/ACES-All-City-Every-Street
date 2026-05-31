// INVENTORY
// Contains all product data rendered on the grid
const inventory = [
    { 
        name: "Tyler, The Creator Graphic Tee", 
        price: 750, 
        imgFront: "Images/BlackFront.png",
        imgBack: "Images/BlackBack.png",
        desc: "This sleek black streetwear tee features a stark black-and-white portrait of Tyler, the Creator on the front, paired with iconic lyrics from his track SWEET / I THOUGHT YOU WANTED TO DANCE across the back.",
        status: "Limited Stock Release"
    },
    { 
        name: "White Tee", 
        price: 750,       
        imgFront: "Images/WhiteFront.png",
        imgBack: "Images/WhiteBack.png",
        desc: "This crisp white streetwear tee features a bold royal blue lips graphic on the front accented by All City, Every Street typography, paired with a large, Y2K-inspired block-number motif across the back.",
        status: "New Drop Release"
    }
];


// STATE VARIABLES
let bagContents = [];
let favoriteContents = [];
let currentProductIndex = null;
let databaseOrders = [];
let customerFeedbackLogs = [];
let chosenProductModalQty = 1;
let activeInteractiveReviewScore = 0;
let isRegisterMode = false;
let preselectedSize = 'M';
let preselectedColor = 'White';
let checkoutSubmitting = false;
let pendingConfirmedAction = null;

let operationalActiveOrderId = null;
let operationalActiveItemIndex = null;

// PROMO CODE STATE
let activePromoCode = null;
let activePromoDiscount = 0; // flat amount off

// PROMO CODE DEFINITIONS
const PROMO_CODES = {
    'ACES10': { label: '10% Off', type: 'percent', value: 10 },
    'STREET20': { label: '20% Off', type: 'percent', value: 20 },
    'NEWDROP': { label: '₱100 Off', type: 'flat', value: 100 },
    'CITYVIBES': { label: '15% Off', type: 'percent', value: 15 }
};


// ACCOUNTS MANAGEMENT
// Storage version key — bump this to wipe stale/corrupt localStorage on restart
const STORAGE_VERSION = 'v2';
const STORAGE_KEY_VERSION = 'aces_storage_version';

// Reset all data if storage version mismatch (fixes corrupt order history on restart)
if (localStorage.getItem(STORAGE_KEY_VERSION) !== STORAGE_VERSION) {
    const accountsBackup = localStorage.getItem('aces_registered_accounts');
    localStorage.clear();
    localStorage.setItem(STORAGE_KEY_VERSION, STORAGE_VERSION);
    // Preserve registered accounts across resets
    if (accountsBackup) {
        const parsed = JSON.parse(accountsBackup);
        // Keep only the default admin if existing accounts had issues
        localStorage.setItem('aces_registered_accounts', accountsBackup);
    }
}

let registeredAccounts = [
    { email: "admin@aces.com", password: "admin", role: "admin" }
];

// Load accounts from local storage
if (localStorage.getItem('aces_registered_accounts')) {
    try {
        registeredAccounts = JSON.parse(localStorage.getItem('aces_registered_accounts'));
    } catch(e) {
        registeredAccounts = [{ email: "admin@aces.com", password: "admin", role: "admin" }];
        localStorage.setItem('aces_registered_accounts', JSON.stringify(registeredAccounts));
    }
} else {
    localStorage.setItem('aces_registered_accounts', JSON.stringify(registeredAccounts));
}

// Load logged-in user from local storage
let currentUser = null;
if (localStorage.getItem('aces_current_user')) {
    try {
        currentUser = JSON.parse(localStorage.getItem('aces_current_user'));
    } catch(e) {
        currentUser = null;
        localStorage.removeItem('aces_current_user');
    }
}

// NUMBERS-ONLY ENFORCEMENT FOR NUMERIC FIELDS
// Strips any non-digit characters as the user types
function enforceNumericInput(inputEl) {
    inputEl.addEventListener('input', function() {
        const pos = this.selectionStart;
        const cleaned = this.value.replace(/\D/g, '');
        if (this.value !== cleaned) {
            this.value = cleaned;
            // Restore cursor position after replacement
            try { this.setSelectionRange(pos - 1, pos - 1); } catch(e) {}
        }
    });
    inputEl.addEventListener('keydown', function(e) {
        // Allow: backspace, delete, tab, escape, enter, arrows, home, end
        const allowedKeys = ['Backspace','Delete','Tab','Escape','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];
        if (allowedKeys.includes(e.key)) return;
        // Allow Ctrl/Cmd + A, C, V, X
        if ((e.ctrlKey || e.metaKey) && ['a','c','v','x'].includes(e.key.toLowerCase())) return;
        // Block anything that is not a digit
        if (!/^\d$/.test(e.key)) e.preventDefault();
    });
}

// Apply on DOMContentLoaded so elements are available
document.addEventListener('DOMContentLoaded', function() {
    const numericFields = [
        document.getElementById('auth-phone-field'),
        document.getElementById('checkout-customer-phone'),
        document.getElementById('checkout-delivery-postal')
    ];
    numericFields.forEach(function(el) {
        if (el) enforceNumericInput(el);
    });
});

// TOAST ALERT BANNER SYSTEM
// Displays temporary floating notification popups
function triggerAlert(message) {
    const container = document.getElementById('custom-toast');
    if (!container) return;
    const alertBox = document.createElement('div');
    alertBox.className = 'toast-alert';
    alertBox.innerText = message;
    container.appendChild(alertBox);
    setTimeout(() => alertBox.remove(), 3000); // Auto disappear after 3 seconds
}

function formatReadableTimestamp(value) {
    const date = value ? new Date(value) : new Date();
    return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    });
}

function openActionConfirmation(title, message, onConfirm) {
    pendingConfirmedAction = onConfirm;
    document.getElementById('action-confirm-title').innerText = title;
    document.getElementById('action-confirm-message').innerText = message;
    document.getElementById('action-confirm-modal').style.display = 'flex';
}

function closeActionConfirmation() {
    pendingConfirmedAction = null;
    document.getElementById('action-confirm-modal').style.display = 'none';
}


// RUNTIME INITIALIZATION
// Fires on window load. Renders products, accounts, and loads state
function init() {
    const grid = document.getElementById('product-grid');
    if (grid) {
        grid.innerHTML = '';
        inventory.forEach((item, index) => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.innerHTML = `
                <div class="product-image-container">
                    <img src="${item.imgFront}" alt="${item.name}">
                </div>
                <div class="product-info-meta">
                    <div class="product-details-left">
                        <p class="product-name-lbl">${item.name}</p>
                        <p class="product-status-lbl">${item.status}</p>
                    </div>
                    <p class="product-price-lbl">₱${item.price.toLocaleString()}</p>
                </div>
            `;
            card.onclick = () => openProductView(index); // Opens product modal
            grid.appendChild(card);
        });
    }

    // Restore arrays from local storage safely
    try {
        databaseOrders = JSON.parse(localStorage.getItem('aces_database_orders') || '[]');
    } catch(e) {
        databaseOrders = [];
        localStorage.removeItem('aces_database_orders');
    }
    try {
        customerFeedbackLogs = JSON.parse(localStorage.getItem('aces_customer_feedback_logs') || '[]');
        let feedbackChanged = false;
        customerFeedbackLogs = customerFeedbackLogs.map(entry => {
            if (entry.createdAt) return entry;
            feedbackChanged = true;
            return { ...entry, createdAt: new Date().toISOString() };
        });
        if (feedbackChanged) {
            localStorage.setItem('aces_customer_feedback_logs', JSON.stringify(customerFeedbackLogs));
        }
    } catch(e) {
        customerFeedbackLogs = [];
        localStorage.removeItem('aces_customer_feedback_logs');
    }

    updateSystemInterfaceCounters();
    evaluateSystemAccountNodeViewports();
    renderAdminOrdersView();
    renderCustomerFeedbackLogs();
    setupInteractiveStarsReviewSystem();
}


// PRODUCT MODAL WORKSPACE
// Maps data into the modal window when a product is clicked
function openProductView(index) {
    currentProductIndex = index;
    const item = inventory[index];

    chosenProductModalQty = 1;
    document.getElementById('product-qty-display').innerText = chosenProductModalQty;

    const mainImgEl = document.getElementById('modal-img');
    const thumbFront = document.getElementById('thumb-front');
    const thumbBack = document.getElementById('thumb-back');

    // Setup images
    mainImgEl.src = item.imgFront;
    thumbFront.src = item.imgFront;
    thumbBack.src = item.imgBack;

    thumbFront.classList.add('active');
    thumbBack.classList.remove('active');

    // Thumbnail toggles
    thumbFront.onclick = (e) => {
        e.stopPropagation();
        mainImgEl.src = item.imgFront;
        thumbFront.classList.add('active');
        thumbBack.classList.remove('active');
    };
    thumbBack.onclick = (e) => {
        e.stopPropagation();
        mainImgEl.src = item.imgBack;
        thumbBack.classList.add('active');
        thumbFront.classList.remove('active');
    };

    // Text data injection
    document.getElementById('modal-name').innerText = item.name;
    document.getElementById('modal-price').innerText = `₱${item.price.toLocaleString()}`;
    document.getElementById('modal-desc').innerText = item.desc;
    document.getElementById('modal-status').innerText = item.status;

    // Reset default selections
    preselectedColor = item.name.toLowerCase().includes("black") ? 'Black' : 'White';
    preselectedSize = 'M';

    // Refresh UI highlights
    document.querySelectorAll('.size-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-size') === preselectedSize);
    });
    document.querySelectorAll('.color-dot').forEach(d => {
        d.classList.toggle('active', d.getAttribute('data-color') === preselectedColor);
    });

    document.getElementById('product-modal').style.display = 'flex';
}

// Modal Counter Buttons
document.getElementById('product-qty-minus').onclick = function(e) {
    e.stopPropagation();
    if (chosenProductModalQty > 1) {
        chosenProductModalQty--;
        document.getElementById('product-qty-display').innerText = chosenProductModalQty;
    }
};

document.getElementById('product-qty-plus').onclick = function(e) {
    e.stopPropagation();
    chosenProductModalQty++;
    document.getElementById('product-qty-display').innerText = chosenProductModalQty;
};

// Selection variants interaction
document.querySelectorAll('.size-btn').forEach(btn => {
    btn.onclick = function(e) {
        e.stopPropagation();
        preselectedSize = this.getAttribute('data-size');
        document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
    };
});

document.querySelectorAll('.color-dot').forEach(dot => {
    dot.onclick = function(e) {
        e.stopPropagation();
        preselectedColor = this.getAttribute('data-color');
        document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
        this.classList.add('active');
    };
});

// ADD TO BAG Logics
document.getElementById('modal-add-btn').onclick = () => {
    if (!currentUser) {
        document.getElementById('product-modal').style.display = 'none';
        triggerAlert("Login Required");
        openAuthViewFlow();
        return;
    }
    if (currentProductIndex === null) return;
    const originalItem = inventory[currentProductIndex];
    
    // Check if variant combination already exists in bag to increment quantity instead of duplicate rows
    const existingIndex = bagContents.findIndex(i => i.name === originalItem.name && i.size === preselectedSize && i.color === preselectedColor);
    if (existingIndex > -1) {
        bagContents[existingIndex].quantity += chosenProductModalQty;
    } else {
        bagContents.push({
            name: originalItem.name,
            price: originalItem.price,
            img: originalItem.imgFront,
            size: preselectedSize,
            color: preselectedColor,
            quantity: chosenProductModalQty
        });
    }
    document.getElementById('product-modal').style.display = 'none';
    triggerAlert("Item Added to Bag");
    updateSystemInterfaceCounters();
    renderShoppingBagView();
    document.getElementById('bag-sidebar').classList.add('active');
};

// ADD TO FAVORITES Logics
document.getElementById('modal-fav-btn').onclick = () => {
    if (!currentUser) {
        document.getElementById('product-modal').style.display = 'none';
        triggerAlert("Login Required");
        openAuthViewFlow();
        return;
    }
    if (currentProductIndex === null) return;
    const originalItem = inventory[currentProductIndex];
    const checkFav = favoriteContents.find(i => i.name === originalItem.name);
    
    if (checkFav) {
        triggerAlert("Item Already in Favorites");
    } else {
        favoriteContents.push({ name: originalItem.name, price: originalItem.price, img: originalItem.imgFront });
        triggerAlert("Added to Favorites");
        updateSystemInterfaceCounters();
        renderFavoritesView();
    }
    document.getElementById('product-modal').style.display = 'none';
};

// SYSTEM UPDATES & VIEWS MANAGEMENT
// Syncs numerical dots in navigation
function updateSystemInterfaceCounters() {
    document.getElementById('cart-count').innerText = bagContents.reduce((t, i) => t + i.quantity, 0);
    document.getElementById('fav-count').innerText = favoriteContents.length;
    if (currentUser) {
        // Count all orders belonging to the user — they remain until manually cleared
        const visibleOrders = databaseOrders.filter(o => o.userEmail === currentUser.email);
        document.getElementById('history-count').innerText = visibleOrders.length;
    } else {
        document.getElementById('history-count').innerText = 0;
    }
}

// Adjusts display components relative to active session states
function evaluateSystemAccountNodeViewports() {
    const statusDot = document.getElementById('user-status-dot');
    const adminBadge = document.getElementById('admin-badge');
    const adminView = document.getElementById('admin-portal-main-view');

    if (currentUser) {
        statusDot.innerText = '●';
        statusDot.style.color = '#121212';
        document.getElementById('authorized-client-label').innerText = `${currentUser.email} (${currentUser.role})`;
        
        // Show restricted elements if administrator
        if (currentUser.role === 'admin') {
            if (adminBadge) adminBadge.style.display = 'inline';
            if (adminView) adminView.style.display = 'grid';
        } else {
            if (adminBadge) adminBadge.style.display = 'none';
            if (adminView) adminView.style.display = 'none';
        }
    } else {
        statusDot.innerText = '○';
        statusDot.style.color = 'inherit';
        if (adminBadge) adminBadge.style.display = 'none';
        if (adminView) adminView.style.display = 'none';
    }
    updateSystemInterfaceCounters();
}

// PASSWORD VALIDATION
// Rules: min 8 chars, 1 uppercase, 1 lowercase, 1 number, only letters/numbers/_ or -
function validatePassword(pass) {
    return {
        hasUppercase: /[A-Z]/.test(pass),
        hasLowercase: /[a-z]/.test(pass),
        hasNumber:    /[0-9]/.test(pass),
        validChars:   /^[A-Za-z0-9_-]+$/.test(pass) && pass.length > 0,
        hasMinLength: pass.length >= 8
    };
}

function applyRuleState(ruleEl, passed) {
    if (!ruleEl) return;
    if (passed) {
        ruleEl.classList.add('pw-rule-pass');
        ruleEl.classList.remove('pw-rule-fail');
        ruleEl.textContent = ruleEl.textContent.replace('✕', '✓');
        // Normalise — always use the right symbol
        ruleEl.textContent = '✓ ' + ruleEl.textContent.replace(/^[✕✓]\s*/, '');
    } else {
        ruleEl.classList.add('pw-rule-fail');
        ruleEl.classList.remove('pw-rule-pass');
        ruleEl.textContent = '✕ ' + ruleEl.textContent.replace(/^[✕✓]\s*/, '');
    }
}

// Live feedback on the customer register password field
document.getElementById('auth-password-field').addEventListener('input', function() {
    if (!isRegisterMode) return;
    const result = validatePassword(this.value);
    applyRuleState(document.getElementById('rule-uppercase'), result.hasUppercase);
    applyRuleState(document.getElementById('rule-lowercase'), result.hasLowercase);
    applyRuleState(document.getElementById('rule-number'),    result.hasNumber);
    applyRuleState(document.getElementById('rule-chars'),     result.validChars);
    applyRuleState(document.getElementById('rule-length'),    result.hasMinLength);
});

// Live feedback on the admin password field
document.getElementById('admin-reg-password').addEventListener('input', function() {
    const result = validatePassword(this.value);
    applyRuleState(document.getElementById('admin-rule-uppercase'), result.hasUppercase);
    applyRuleState(document.getElementById('admin-rule-lowercase'), result.hasLowercase);
    applyRuleState(document.getElementById('admin-rule-number'),    result.hasNumber);
    applyRuleState(document.getElementById('admin-rule-chars'),     result.validChars);
    applyRuleState(document.getElementById('admin-rule-length'),    result.hasMinLength);
});

// AUTHENTICATION GATEWAY
// Launches auth panel ensuring proper context mode
function openAuthViewFlow() {
    if (currentUser) {
        document.getElementById('auth-logged-out-view').style.display = 'none';
        document.getElementById('auth-logged-in-view').style.display = 'block';
    } else {
        document.getElementById('auth-logged-out-view').style.display = 'block';
        document.getElementById('auth-logged-in-view').style.display = 'none';
        toggleRegistrationViewStructure(false);
    }
    document.getElementById('auth-modal').style.display = 'flex';
}

// Switches form layout between sign-in vs register modes
function toggleRegistrationViewStructure(forceRegister) {
    isRegisterMode = forceRegister;
    const title = document.getElementById('auth-title-header');
    const actionBtn = document.getElementById('auth-primary-action-btn');
    const togglePrompt = document.getElementById('auth-toggle-view-trigger');
    const phoneGroup = document.getElementById('register-phone-group');
    const phoneInput = document.getElementById('auth-phone-field');
    
    const confirmGroup = document.getElementById('register-confirm-group');
    const confirmInput = document.getElementById('auth-confirm-password-field');
    if (isRegisterMode) {
        title.innerText = "Create Account";
        actionBtn.innerText = "Create New Account";
        togglePrompt.innerText = "Already have an account? Sign In";
        phoneGroup.style.display = 'flex';
        phoneInput.required = true;
        if (confirmGroup) confirmGroup.style.display = 'flex';
        if (confirmInput) confirmInput.required = true;
    } else {
        title.innerText = "Access Account";
        actionBtn.innerText = "Sign In Instance";
        togglePrompt.innerText = "Don't have an account? Register Now";
        phoneGroup.style.display = 'none';
        phoneInput.required = false;
        if (confirmGroup) confirmGroup.style.display = 'none';
        if (confirmInput) confirmInput.required = false;
    }
}

document.getElementById('auth-toggle-view-trigger').onclick = () => {
    toggleRegistrationViewStructure(!isRegisterMode);
};

// Form submission handler validating security context
document.getElementById('auth-submission-form').onsubmit = function(e) {
    e.preventDefault();
    const emailValue = document.getElementById('auth-email-field').value.trim();
    const passValue = document.getElementById('auth-password-field').value;
    if (!emailValue || !passValue) return;

    if (isRegisterMode) {
        const phoneValue = document.getElementById('auth-phone-field').value.trim();
        if (!phoneValue) { triggerAlert("Please enter your contact number."); return; }

        // Basic phone validation — must be 10-11 digits
        const cleanPhone = phoneValue.replace(/\D/g, '');
        if (cleanPhone.length < 10 || cleanPhone.length > 12) {
            triggerAlert("Please enter a valid contact number.");
            return;
        }

        // Password strength validation
        const pwResult = validatePassword(passValue);
        if (!pwResult.hasMinLength)  { triggerAlert("Password must be at least 8 characters."); return; }
        if (!pwResult.hasUppercase)  { triggerAlert("Password must contain at least 1 uppercase letter."); return; }
        if (!pwResult.hasLowercase)  { triggerAlert("Password must contain at least 1 lowercase letter."); return; }
        if (!pwResult.hasNumber)     { triggerAlert("Password must contain at least 1 number."); return; }
        if (!pwResult.validChars)    { triggerAlert("Password may only contain letters, numbers, _ or -."); return; }

        // Confirm password check
        const confirmValue = document.getElementById('auth-confirm-password-field').value;
        if (passValue !== confirmValue) { triggerAlert("Passwords do not match."); return; }

        const exists = registeredAccounts.find(acc => acc.email.toLowerCase() === emailValue.toLowerCase());
        if (exists) { triggerAlert("Account Already Registered"); return; }

        const freshUser = { email: emailValue, password: passValue, phone: phoneValue, role: 'customer' };
        registeredAccounts.push(freshUser);
        localStorage.setItem('aces_registered_accounts', JSON.stringify(registeredAccounts));
        currentUser = freshUser;
        localStorage.setItem('aces_current_user', JSON.stringify(currentUser));
        triggerAlert("Registration Successful");
    } else {
        const verifiedUser = registeredAccounts.find(acc => acc.email.toLowerCase() === emailValue.toLowerCase() && acc.password === passValue);
        if (!verifiedUser) { triggerAlert("Invalid Account Credentials"); return; }
        currentUser = verifiedUser;
        localStorage.setItem('aces_current_user', JSON.stringify(currentUser));
        triggerAlert("Access Authenticated");
    }

    document.getElementById('auth-modal').style.display = 'none';
    this.reset();
    evaluateSystemAccountNodeViewports();
    renderOrderHistoryView();
};

// Standalone form block meant exclusively for admin rank elevations
const adminCreationForm = document.getElementById('admin-creation-form');
if (adminCreationForm) {
    adminCreationForm.onsubmit = function(e) {
        e.preventDefault();
        const adminEmail = document.getElementById('admin-reg-email').value.trim();
        const adminPass = document.getElementById('admin-reg-password').value;
        const adminConfirm = document.getElementById('admin-reg-confirm-password').value;
        if (!adminEmail || !adminPass) return;

        // Password strength validation
        const pwResult = validatePassword(adminPass);
        if (!pwResult.hasMinLength)  { triggerAlert("Password must be at least 8 characters."); return; }
        if (!pwResult.hasUppercase)  { triggerAlert("Password must contain at least 1 uppercase letter."); return; }
        if (!pwResult.hasLowercase)  { triggerAlert("Password must contain at least 1 lowercase letter."); return; }
        if (!pwResult.hasNumber)     { triggerAlert("Password must contain at least 1 number."); return; }
        if (!pwResult.validChars)    { triggerAlert("Password may only contain letters, numbers, _ or -."); return; }

        // Confirm password check
        if (adminPass !== adminConfirm) { triggerAlert("Passwords do not match."); return; }

        const exists = registeredAccounts.find(acc => acc.email.toLowerCase() === adminEmail.toLowerCase());
        if (exists) { triggerAlert("Account Email Already Exists"); return; }
        registeredAccounts.push({ email: adminEmail, password: adminPass, role: 'admin' });
        localStorage.setItem('aces_registered_accounts', JSON.stringify(registeredAccounts));
        triggerAlert("Admin Account Provisioned");
        this.reset();
    };
}

// DE-AUTHENTICATE LOGOUT INTERACTION
document.getElementById('trigger-logout-intent-btn').onclick = () => {
    document.getElementById('auth-modal').style.display = 'none';
    document.getElementById('logout-confirm-modal').style.display = 'flex';
};

document.getElementById('confirm-logout-btn').onclick = () => {
    currentUser = null;
    localStorage.removeItem('aces_current_user');
    bagContents = [];
    favoriteContents = [];
    evaluateSystemAccountNodeViewports();
    renderShoppingBagView();
    renderFavoritesView();
    renderOrderHistoryView();
    document.getElementById('logout-confirm-modal').style.display = 'none';
    triggerAlert("Session Disconnected");
};

document.getElementById('cancel-logout-btn').onclick = () => {
    document.getElementById('logout-confirm-modal').style.display = 'none';
};

// SHOPPING BAG RENDERING
function renderShoppingBagView() {
    const box = document.getElementById('bag-items-container');
    if (!box) return;
    box.innerHTML = '';
    
    if (bagContents.length === 0) {
        box.innerHTML = '<p class="sidebar-empty-state-lbl">Your shopping bag is currently empty.</p>';
        document.getElementById('bag-subtotal-lbl').innerText = '₱0';
        return;
    }
    
    let subTotal = 0;
    bagContents.forEach((item, idx) => {
        subTotal += item.price * item.quantity;
        const el = document.createElement('div');
        el.className = 'bag-item-card-wrapper';
        el.innerHTML = `
            <img src="${item.img}" alt="${item.name}" style="width:50px;height:auto;">
            <div class="bag-item-meta-details">
                <p class="bag-item-title-lbl">${item.name}</p>
                <p class="bag-item-variant-lbl">Size: ${item.size} | Color: ${item.color}</p>
                <p class="bag-item-qty-lbl">Qty: ${item.quantity}</p>
                <p class="bag-item-cost-lbl">₱${(item.price * item.quantity).toLocaleString()}</p>
                <button class="bag-item-remove-btn bag-item-purge-trigger" data-index="${idx}">✕ Remove</button>
            </div>
        `;
        box.appendChild(el);
    });
    document.getElementById('bag-subtotal-lbl').innerText = `₱${subTotal.toLocaleString()}`;
    
    document.querySelectorAll('.bag-item-purge-trigger').forEach(trigger => {
        trigger.onclick = function() {
            bagContents.splice(parseInt(this.getAttribute('data-index')), 1);
            triggerAlert("Item Removed");
            updateSystemInterfaceCounters();
            renderShoppingBagView();
        };
    });
}

// CHECKOUT TRANSACTIONS SYSTEM
// Validates context prior to triggering the checkout form window
document.getElementById('trigger-checkout-intent').onclick = () => {
    if (bagContents.length === 0) {
        triggerAlert("Your Bag is Empty");
        return;
    }
    if (!currentUser) {
        document.getElementById('bag-sidebar').classList.remove('active');
        triggerAlert("Login Required");
        openAuthViewFlow();
        return;
    }

    let itemsHTML = '';
    let total = 0;
    bagContents.forEach(item => {
        total += item.price * item.quantity;
        itemsHTML += `
            <div style="display:flex;justify-content:space-between;font-size:0.7rem;padding:6px 0;border-bottom:1px solid var(--border-color);">
                <span>${item.name}<br>
                <span style="color:var(--gray-mid);font-size:0.6rem;">${item.size} / ${item.color} &times; ${item.quantity}</span></span>
                <span style="font-weight:600;">₱${(item.price * item.quantity).toLocaleString()}</span>
            </div>
        `;
    });
    document.getElementById('checkout-order-items').innerHTML = itemsHTML;
    document.getElementById('checkout-order-total').innerText = `₱${total.toLocaleString()}`;

    checkoutSubmitting = false;
    document.querySelector('#checkout-shipping-form button[type="submit"]').disabled = false;
    document.getElementById('checkout-shipping-form').reset();
    resetPromoState();
    document.getElementById('bag-sidebar').classList.remove('active');
    document.getElementById('checkout-modal').style.display = 'flex';
    // Recalc total fresh
    const rawTotal = bagContents.reduce((t, i) => t + i.price * i.quantity, 0);
    document.getElementById('checkout-order-total').innerText = `₱${rawTotal.toLocaleString()}`;
};

document.getElementById('cancel-checkout-btn').onclick = () => {
    document.getElementById('checkout-modal').style.display = 'none';
    document.getElementById('bag-sidebar').classList.add('active');
};

document.getElementById('close-checkout-modal').onclick = () => {
    document.getElementById('checkout-modal').style.display = 'none';
};

// Compiles and stores checkout form values into tracking dataset
document.getElementById('checkout-shipping-form').onsubmit = function(e) {
    e.preventDefault();
    if (checkoutSubmitting) return;
    const shippingName = document.getElementById('checkout-customer-name').value.trim();
    const shippingPhone = document.getElementById('checkout-customer-phone').value.trim();
    
    // UPDATED REQUIREMENT: Extract separated delivery fields and merge
    const shippingStreet = document.getElementById('checkout-delivery-street').value.trim();
    const shippingCity = document.getElementById('checkout-delivery-city').value.trim();
    const shippingPostal = document.getElementById('checkout-delivery-postal').value.trim();
    
    // Combine to single string for backward compatibility with older orders
    const shippingAddress = `${shippingStreet}, ${shippingCity}, ${shippingPostal}`;

    if (!shippingName || !shippingPhone || !shippingStreet || !shippingCity || !shippingPostal) {
        triggerAlert("Please complete all shipping requirements.");
        return;
    }
    checkoutSubmitting = true;
    this.querySelector('button[type="submit"]').disabled = true;

    let orderId;
    do {
        orderId = 'AC' + Math.floor(100000 + Math.random() * 900000);
    } while (databaseOrders.some(order => order.id === orderId));
    const orderDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
    const orderedItemsCopy = bagContents.map(i => ({ ...i, reviewed: false, refunded: false }));

    const newOrderInstance = {
        id: orderId,
        date: orderDate,
        createdAt: new Date().toISOString(),
        userEmail: currentUser.email,
        customerName: shippingName,
        phone: shippingPhone,
        address: shippingAddress,
        items: orderedItemsCopy,
        paymentMethod: "Cash on delivery",
        status: "processing",
        promoCode: activePromoCode || null,
        discountAmount: activePromoDiscount || 0
    };

    databaseOrders.push(newOrderInstance);
    localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));

    // Clear cart upon successful transaction
    bagContents = [];
    updateSystemInterfaceCounters();
    renderShoppingBagView();

    document.getElementById('checkout-modal').style.display = 'none';
    resetPromoState();
    triggerAlert(`Order ${orderId} placed successfully via COD!`);
    
    renderOrderHistoryView();
    renderAdminOrdersView();
};

// CUSTOMER PANEL SIDEBAR LOG LOGISTICS
// Main compiler rendering individual trackable orders mapping down to items
function renderOrderHistoryView() {
    const box = document.getElementById('history-items-container');
    if (!box) return;
    box.innerHTML = '';

    if (!currentUser) {
        box.innerHTML = '<p class="sidebar-empty-state-lbl">Please sign in to view your orders.</p>';
        return;
    }

    const filtered = databaseOrders.filter(o => o.userEmail === currentUser.email);
    if (filtered.length === 0) {
        box.innerHTML = '<p class="sidebar-empty-state-lbl">No historical order entries tracked.</p>';
        return;
    }

    filtered.forEach(order => {
        const container = document.createElement('div');
        container.className = 'history-order-block-card';
        container.style.borderBottom = "1px dashed var(--border-color)";
        container.style.padding = "15px 0";

        let itemsListing = '';
        let visibleItemsCount = 0;

        order.items.forEach((item, idx) => {
            // Show ALL items — reviewed/refunded items stay visible with a badge, buttons are hidden
            visibleItemsCount++;
            let actionsHTML = '';
            let itemStatusBadge = '';

            if (item.reviewed) {
                itemStatusBadge = `<span class="item-done-badge item-reviewed-badge">✓ Reviewed</span>`;
            } else if (item.refunded) {
                itemStatusBadge = `<span class="item-done-badge item-refunded-badge">✓ Refund Requested</span>`;
            } else if (order.status.toLowerCase() === 'completed') {
                // Allow reviews/refunds ONLY if state is 'completed' and not yet acted on
                actionsHTML = `
                    <div class="customer-order-actions-row" style="margin-top: 8px; display: flex; gap: 10px;">
                        <button class="action-mini-btn review-trigger-btn" data-order-id="${order.id}" data-item-idx="${idx}" style="font-size:0.55rem; padding:4px 8px; background:var(--black); color:var(--white); border:none; cursor:pointer; text-transform:uppercase;">Review</button>
                        <button class="action-mini-btn refund-trigger-btn" data-order-id="${order.id}" data-item-idx="${idx}" style="font-size:0.55rem; padding:4px 8px; background:transparent; color:var(--black); border:1px solid var(--black); cursor:pointer; text-transform:uppercase;">Refund</button>
                    </div>
                `;
            }

            itemsListing += `
                <div class="order-item-sub-node" style="margin-bottom: 10px; font-size:0.65rem;">
                    <strong>${item.name}</strong> (${item.size}/${item.color}) &times; ${item.quantity}
                    <br><span style="color:var(--gray-mid);">Cost: ₱${(item.price * item.quantity).toLocaleString()}</span>
                    ${itemStatusBadge}
                    ${actionsHTML}
                </div>
            `;
        });

        // REQUIREMENTS COMPLIANCE: Active cancel button only visible during 'processing' mode
        let cancelButtonHTML = '';
        if (order.status.toLowerCase() === 'processing') {
            cancelButtonHTML = `
                <div style="margin-top: 10px;">
                    <button class="action-mini-btn order-cancel-trigger-btn" data-order-id="${order.id}" style="font-size:0.55rem; padding:6px 10px; background:#e53e3e; color:white; border:none; cursor:pointer; text-transform:uppercase; font-weight:600; font-family:inherit;">Cancel Order</button>
                </div>
            `;
        }

        // Orders always stay visible — customers can manually clear them
        // Show "Clear" button for ALL completed/reviewed/refunded orders so customer can clean up
        let clearButtonHTML = '';
        if (order.status.toLowerCase() === 'cancelled') {
            clearButtonHTML = `
                <div style="margin-top: 10px;">
                    <button class="order-clear-btn order-clear-trigger-btn" data-order-id="${order.id}">✕ Clear from Log</button>
                </div>
            `;
        }
        // Also allow clearing completed orders where all items have been reviewed/refunded
        const allActioned = order.items.length > 0 && order.items.every(i => i.reviewed || i.refunded);
        if (allActioned && order.status.toLowerCase() === 'completed') {
            clearButtonHTML = `
                <div style="margin-top: 10px;">
                    <button class="order-clear-btn order-clear-trigger-btn" data-order-id="${order.id}">✕ Clear from Log</button>
                </div>
            `;
        }

        container.innerHTML = `
            <div style="display:flex; justify-content:space-between; font-size:0.65rem; font-weight:600; margin-bottom:6px; text-transform:uppercase;">
                <span>ID: ${order.id} <span style="font-weight:400; color:var(--gray-mid); font-size:0.55rem;">(${order.date})</span></span>
                <span class="status-pill status-${order.status}" style="letter-spacing:1px; font-weight:600; text-transform:uppercase; color:${order.status === 'completed' ? 'green' : (order.status === 'delivering' ? 'blue' : (order.status === 'cancelled' ? '#e53e3e' : 'orange'))}">${order.status}</span>
            </div>
            <div style="font-size:0.6rem; color:var(--gray-mid); margin-bottom:8px; text-transform:uppercase;">Method: ${order.paymentMethod}${order.promoCode ? ` &nbsp;|&nbsp; <span style="color:#22543d; font-weight:600;">Promo: ${order.promoCode} (-₱${order.discountAmount.toLocaleString()})</span>` : ''}</div>
            <div class="order-items-list-wrap">${order.status === 'cancelled' ? '<p style="font-size:0.65rem; color:#e53e3e; font-style:italic;">This transaction allocation was cancelled.</p>' : itemsListing}</div>
            ${cancelButtonHTML}
            ${clearButtonHTML}
        `;
        box.appendChild(container);
    });

    if (!box.children.length) {
        box.innerHTML = '<p class="sidebar-empty-state-lbl">No actionable order entries remain.</p>';
        return;
    }

    // Hook event listeners to newly built HTML actions
    document.querySelectorAll('.review-trigger-btn').forEach(btn => {
        btn.onclick = function() {
            operationalActiveOrderId = this.getAttribute('data-order-id');
            operationalActiveItemIndex = parseInt(this.getAttribute('data-item-idx'));
            const order = databaseOrders.find(o => o.id === operationalActiveOrderId);
            const item = order.items[operationalActiveItemIndex];
            
            document.getElementById('review-modal-product-name').innerText = item.name;
            activeInteractiveReviewScore = 0;
            resetInteractiveStarsDisplay();
            document.getElementById('review-comment-field').value = '';
            
            document.getElementById('history-sidebar').classList.remove('active');
            document.getElementById('review-modal').style.display = 'flex';
        };
    });

    document.querySelectorAll('.refund-trigger-btn').forEach(btn => {
        btn.onclick = function() {
            operationalActiveOrderId = this.getAttribute('data-order-id');
            operationalActiveItemIndex = parseInt(this.getAttribute('data-item-idx'));
            const order = databaseOrders.find(o => o.id === operationalActiveOrderId);
            const item = order.items[operationalActiveItemIndex];
            
            document.getElementById('refund-modal-product-name').innerText = item.name;
            document.getElementById('refund-reason-dropdown').selectedIndex = 0;
            document.getElementById('refund-comment-field').value = '';
            
            document.getElementById('history-sidebar').classList.remove('active');
            document.getElementById('refund-modal').style.display = 'flex';
        };
    });

    // Cancels logic handling setting order status to cancelled
    document.querySelectorAll('.order-cancel-trigger-btn').forEach(btn => {
        btn.onclick = function() {
            const oid = this.getAttribute('data-order-id');
            openActionConfirmation("Cancel Order", `Are you sure you want to cancel order ${oid}?`, () => {
                const targetOrder = databaseOrders.find(o => o.id === oid);
                if (targetOrder && targetOrder.status === 'processing') {
                    targetOrder.status = 'cancelled';
                    localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));
                    triggerAlert(`Order ${oid} successfully cancelled.`);
                    updateSystemInterfaceCounters();
                    renderOrderHistoryView();
                    renderAdminOrdersView();
                }
            });
        };
    });

    // REQUIREMENTS COMPLIANCE: Clear cancelled order from log and decrement counter
    document.querySelectorAll('.order-clear-trigger-btn').forEach(btn => {
        btn.onclick = function() {
            const oid = this.getAttribute('data-order-id');
            openActionConfirmation("Clear Order", `Are you sure you want to clear order ${oid}?`, () => {
                databaseOrders = databaseOrders.filter(o => o.id !== oid);
                localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));
                triggerAlert(`Order ${oid} cleared from your log.`);
                updateSystemInterfaceCounters();
                renderOrderHistoryView();
                renderAdminOrdersView();
            });
        };
    });
}

// CUSTOMER REVIEWS & REFUNDS ENGINE LOGIC
// Visual star toggle logic bindings
function setupInteractiveStarsReviewSystem() {
    const stars = document.querySelectorAll('#star-rating-row-container .star-node');
    stars.forEach(star => {
        star.onmouseover = function() {
            const val = parseInt(this.getAttribute('data-value'));
            stars.forEach(s => {
                if (parseInt(s.getAttribute('data-value')) <= val) {
                    s.innerText = '★';
                    s.classList.add('selected');
                } else {
                    s.innerText = '☆';
                    s.classList.remove('selected');
                }
            });
        };
        star.onmouseout = function() {
            stars.forEach(s => {
                if (parseInt(s.getAttribute('data-value')) <= activeInteractiveReviewScore) {
                    s.innerText = '★';
                    s.classList.add('selected');
                } else {
                    s.innerText = '☆';
                    s.classList.remove('selected');
                }
            });
        };
        star.onclick = function() {
            activeInteractiveReviewScore = parseInt(this.getAttribute('data-value'));
        };
    });
}

function resetInteractiveStarsDisplay() {
    document.querySelectorAll('#star-rating-row-container .star-node').forEach(s => {
        s.innerText = '☆';
        s.classList.remove('selected');
    });
}

// Post-submission hook adding review dataset into admin logs
document.getElementById('review-submission-form').onsubmit = function(e) {
    e.preventDefault();
    if (activeInteractiveReviewScore === 0) {
        triggerAlert("Please provide a star rating validation metric.");
        return;
    }
    const txt = document.getElementById('review-comment-field').value.trim();
    
    const order = databaseOrders.find(o => o.id === operationalActiveOrderId);
    const item = order && order.items[operationalActiveItemIndex];
    if (!item || item.reviewed || item.refunded) {
        document.getElementById('review-modal').style.display = 'none';
        triggerAlert("This item has already been updated.");
        return;
    }
    
    // Tag specific item parameter to suppress from showing in order log again
    item.reviewed = true;
    localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));

    const feedbackNode = {
        type: "Product Review Evaluation",
        orderId: operationalActiveOrderId,
        customerEmail: order.userEmail,
        productName: item.name,
        metric: `${activeInteractiveReviewScore} Stars`,
        comment: txt || "No supplementary comment provided.",
        createdAt: new Date().toISOString()
    };

    customerFeedbackLogs.push(feedbackNode);
    localStorage.setItem('aces_customer_feedback_logs', JSON.stringify(customerFeedbackLogs));

    document.getElementById('review-modal').style.display = 'none';
    triggerAlert("Review submitted successfully! Log updated.");
    updateSystemInterfaceCounters();
    renderOrderHistoryView();
    renderAdminOrdersView();
    renderCustomerFeedbackLogs();
};

document.getElementById('refund-submission-form').onsubmit = function(e) {
    e.preventDefault();
    const reason = document.getElementById('refund-reason-dropdown').value;
    const txt = document.getElementById('refund-comment-field').value.trim();

    const order = databaseOrders.find(o => o.id === operationalActiveOrderId);
    const item = order && order.items[operationalActiveItemIndex];
    if (!item || item.reviewed || item.refunded) {
        document.getElementById('refund-modal').style.display = 'none';
        triggerAlert("This item has already been updated.");
        return;
    }
    
    // Tag specific item parameter to suppress from showing in order log again
    item.refunded = true;
    localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));

    const feedbackNode = {
        type: "Refund Claim File",
        orderId: operationalActiveOrderId,
        customerEmail: order.userEmail,
        productName: item.name,
        metric: `Reason: ${reason}`,
        comment: txt || "No supplementary comment provided.",
        createdAt: new Date().toISOString()
    };

    customerFeedbackLogs.push(feedbackNode);
    localStorage.setItem('aces_customer_feedback_logs', JSON.stringify(customerFeedbackLogs));

    document.getElementById('refund-modal').style.display = 'none';
    triggerAlert("Refund claim processed! Log updated.");
    updateSystemInterfaceCounters();
    renderOrderHistoryView();
    renderAdminOrdersView();
    renderCustomerFeedbackLogs();
};

// ADMIN FULFILLMENT DESK PORTAL
function renderAdminOrdersView() {
    const log = document.getElementById('admin-orders-log');
    if (!log) return;
    log.innerHTML = '';

    if (databaseOrders.length === 0) {
        log.innerHTML = '<p class="admin-empty-log-text">No active orders queued for fulfillment desk analysis.</p>';
        return;
    }

    databaseOrders.forEach(order => {
        // REQUIREMENTS COMPLIANCE: If every single item inside order was removed via review/refund process, hide panel from Admin entirely
        const allItemsAddressed = order.items.every(i => i.reviewed || i.refunded);
        if (allItemsAddressed && order.items.length > 0) return;

        const block = document.createElement('div');
        block.className = 'admin-order-card-record';
        block.style.borderBottom = "1px solid var(--border-color)";
        block.style.padding = "12px 0";

        // Collect visible elements
        let visibleItems = order.items.filter(i => !i.reviewed && !i.refunded);
        let contentsText = visibleItems.map(i => `${i.name} [Size: ${i.size} | Qty: ${i.quantity}]`).join(', ');
        
        // Render explicit label if order is cancelled
        if (order.status.toLowerCase() === 'cancelled') {
            contentsText = '<span style="color:#e53e3e; font-weight:600;">ORDER CANCELLED BY CUSTOMER</span>';
        }

        block.innerHTML = `
            <div class="admin-order-record-meta-top" style="display:flex; justify-content:space-between; font-size:0.6rem; text-transform:uppercase; margin-bottom:5px;">
                <span><strong>ORDER: ${order.id}</strong></span>
                <span>User: ${order.userEmail}</span>
            </div>
            <div style="font-size:0.65rem; margin-bottom:4px;"><strong>Items:</strong> ${contentsText}</div>
            <div style="font-size:0.65rem; margin-bottom:4px;"><strong>Logistics Line:</strong> ${order.customerName} | ${order.phone} | ${order.address}</div>
            <div style="font-size:0.65rem; margin-bottom:8px; color:var(--gray-mid); text-transform:uppercase;">Method: ${order.paymentMethod}</div>
            
            <div style="display:flex; align-items:center; gap:10px; font-size:0.6rem; justify-content:space-between; width:100%; flex-wrap:wrap;">
                <span style="text-transform:uppercase; font-weight:600;">Live Status: <span class="admin-current-status-tag tag-${order.status}">${order.status}</span></span>
                
                <div class="admin-fulfillment-control-buttons-group">
                    ${order.status.toLowerCase() !== 'cancelled' ? `
                    <button class="admin-state-btn btn-processing ${order.status==='processing'?'active':''}" data-id="${order.id}" data-target="processing">Processing</button>
                    <button class="admin-state-btn btn-delivering ${order.status==='delivering'?'active':''}" data-id="${order.id}" data-target="delivering">Delivering</button>
                    <button class="admin-state-btn btn-completed ${order.status==='completed'?'active':''}" data-id="${order.id}" data-target="completed">Completed</button>
                    ` : ''}
                    
                    <button class="admin-state-btn btn-clear-order" data-id="${order.id}" style="background: #e53e3e; color: white; border-color: #e53e3e;">Clear Order</button>
                </div>
            </div>
        `;
        log.appendChild(block);
    });

    if (!log.children.length) {
        log.innerHTML = '<p class="admin-empty-log-text">No active orders queued for fulfillment desk analysis.</p>';
        return;
    }

    // Handle Admin Action Button Clicks
    document.querySelectorAll('.admin-state-btn:not(.btn-clear-order)').forEach(btn => {
        btn.onclick = function() {
            const oid = this.getAttribute('data-id');
            const targetState = this.getAttribute('data-target');
            const targetOrder = databaseOrders.find(o => o.id === oid);
            if (targetOrder) {
                targetOrder.status = targetState;
                localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));
                triggerAlert(`Order ${oid} status updated to: ${targetState}`);
                renderAdminOrdersView();
                renderOrderHistoryView();
            }
        };
    });

    // REQUIREMENTS COMPLIANCE: Functional hook processing nonsense order purge actions 
    document.querySelectorAll('.btn-clear-order').forEach(btn => {
        btn.onclick = function() {
            const oid = this.getAttribute('data-id');
            openActionConfirmation("Clear Order", `Are you sure you want to clear order ${oid}?`, () => {
                databaseOrders = databaseOrders.filter(o => o.id !== oid);
                localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));
                triggerAlert(`Order ${oid} completely cleared from ledger.`);
                updateSystemInterfaceCounters();
                renderAdminOrdersView();
                renderOrderHistoryView();
            });
        };
    });
}

function renderCustomerFeedbackLogs() {
    const block = document.getElementById('admin-feedback-log');
    if (!block) return;
    block.innerHTML = '';

    if (customerFeedbackLogs.length === 0) {
        block.innerHTML = '<p class="admin-empty-log-text">No customer feedback logs parsed yet.</p>';
        return;
    }

    customerFeedbackLogs.forEach(entry => {
        const item = document.createElement('div');
        item.style.fontSize = '0.65rem';
        item.style.padding = '8px';
        item.style.background = 'var(--white)';
        item.style.border = '1px solid var(--border-color)';
        item.style.marginBottom = '8px';
        item.innerHTML = `
            <div style="display:flex; justify-content:space-between; font-weight:600; text-transform:uppercase; font-size:0.55rem; margin-bottom:4px;">
                <span style="color:blue;">${entry.type}</span>
                <span>Order: ${entry.orderId}</span>
            </div>
            <div class="feedback-log-time">${formatReadableTimestamp(entry.createdAt)}</div>
            <div><strong>Product:</strong> ${entry.productName}</div>
            <div><strong>User:</strong> ${entry.customerEmail}</div>
            <div><strong>Metric/Reason:</strong> ${entry.metric}</div>
            <div style="font-style:italic; margin-top:4px; color:var(--gray-mid);">"${entry.comment}"</div>
        `;
        block.appendChild(item);
    });
}

document.getElementById('clear-feedback-log-btn').onclick = () => {
    if (customerFeedbackLogs.length === 0) {
        triggerAlert("No returns or reviews to clear.");
        return;
    }
    openActionConfirmation("Clear Log", "Are you sure you want to clear the returns and reviews log?", () => {
        customerFeedbackLogs = [];
        localStorage.setItem('aces_customer_feedback_logs', JSON.stringify(customerFeedbackLogs));
        renderCustomerFeedbackLogs();
        triggerAlert("Returns and reviews log cleared.");
    });
};

// WINDOW EVENT HOOK INTERFACES
document.getElementById('brand-logo').onclick = () => { window.location.hash = ''; };
document.getElementById('open-favorites').onclick = () => { document.getElementById('favorites-sidebar').classList.add('active'); };
document.getElementById('close-favorites-sidebar').onclick = () => { document.getElementById('favorites-sidebar').classList.remove('active'); };
document.getElementById('open-bag').onclick = () => { document.getElementById('bag-sidebar').classList.add('active'); };
document.getElementById('open-auth').onclick = () => { openAuthViewFlow(); };

// UPDATED REQUIREMENT: Linked the missing open-history button interceptor function to resolve dead click bug
document.getElementById('open-history').onclick = (e) => { 
    e.preventDefault(); 
    renderOrderHistoryView(); // Trigger view rendering immediately to prevent cache issues
    document.getElementById('history-sidebar').classList.add('active'); 
};

document.getElementById('close-bag').onclick = () => { document.getElementById('bag-sidebar').classList.remove('active'); };
document.getElementById('close-history').onclick = () => { document.getElementById('history-sidebar').classList.remove('active'); };

document.getElementById('close-auth').onclick = () => { 
    document.getElementById('auth-modal').style.display = 'none'; 
    document.getElementById('auth-logged-out-view').style.display = 'block';
};
document.getElementById('close-product').onclick = () => { document.getElementById('product-modal').style.display = 'none'; };
document.getElementById('close-review-modal').onclick = () => { document.getElementById('review-modal').style.display = 'none'; };
document.getElementById('close-refund-modal').onclick = () => { document.getElementById('refund-modal').style.display = 'none'; };

// Changes color modes (dark vs light via data-theme document node)
document.getElementById('theme-toggle').onclick = () => {
    const newTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    document.getElementById('theme-toggle').setAttribute('aria-label', `Switch to ${newTheme === 'dark' ? 'light' : 'dark'} mode`);
    document.getElementById('theme-toggle').innerText = newTheme === 'dark' ? '●' : '○';
};

document.getElementById('confirm-action-btn').onclick = () => {
    const confirmedAction = pendingConfirmedAction;
    closeActionConfirmation();
    if (confirmedAction) confirmedAction();
};
document.getElementById('cancel-action-btn').onclick = closeActionConfirmation;
document.getElementById('close-action-confirm-btn').onclick = closeActionConfirmation;

// Safe fallback closing unhandled modal overlays upon hitting backdrop zone
window.onclick = function(event) {
    if (event.target.classList.contains('modal-backdrop')) {
        if (event.target.id === 'logout-confirm-modal') return;
        if (event.target.id === 'action-confirm-modal') {
            closeActionConfirmation();
            return;
        }
        event.target.style.display = 'none';
    }
};

function renderFavoritesView() {
    const box = document.getElementById('favorites-items-container');
    if (!box) return;
    box.innerHTML = '';
    if (favoriteContents.length === 0) {
        box.innerHTML = '<p class="sidebar-empty-state-lbl">Your favorites list is currently empty.</p>';
        return;
    }
    favoriteContents.forEach((item, idx) => {
        const inventoryIndex = inventory.findIndex(product => product.name === item.name);
        const el = document.createElement('div');
        el.className = 'bag-item-card-wrapper favorite-item-card';
        el.innerHTML = `
            <img src="${item.img}" alt="${item.name}" class="favorite-item-img">
            <div class="favorite-item-details">
                <p class="favorite-item-name">${item.name}</p>
                <p>₱${item.price.toLocaleString()}</p>
                <div class="favorite-item-actions">
                    <button type="button" class="primary-btn favorite-view-trigger" data-product-index="${inventoryIndex}">View</button>
                    <button type="button" class="destructive-outline-btn remove-fav-trigger" data-index="${idx}">Remove</button>
                </div>
            </div>
        `;
        box.appendChild(el);
    });

    document.querySelectorAll('.remove-fav-trigger').forEach(trigger => {
        trigger.onclick = function() {
            favoriteContents.splice(parseInt(this.getAttribute('data-index')), 1);
            triggerAlert("Removed from Favorites");
            updateSystemInterfaceCounters();
            renderFavoritesView();
        };
    });
    document.querySelectorAll('.favorite-view-trigger').forEach(trigger => {
        trigger.onclick = function() {
            const inventoryIndex = parseInt(this.getAttribute('data-product-index'), 10);
            if (Number.isNaN(inventoryIndex) || inventoryIndex < 0) return;
            document.getElementById('favorites-sidebar').classList.remove('active');
            openProductView(inventoryIndex);
        };
    });
}

// REAL-TIME ADMIN → CUSTOMER STATUS SYNC
// Polls localStorage every 3 seconds so that when an admin
// updates an order status, the customer's open sidebar reflects
// the change immediately without needing a page reload.
let lastOrdersSnapshot = null;

function startRealtimeOrderSync() {
    setInterval(() => {
        // Only poll if a customer is logged in and the history sidebar is open
        if (!currentUser) return;
        const raw = localStorage.getItem('aces_database_orders');
        if (!raw) return;
        
        // Compare snapshot to detect any change
        if (raw === lastOrdersSnapshot) return;
        lastOrdersSnapshot = raw;

        try {
            const freshOrders = JSON.parse(raw);
            // Check if any order belonging to this user changed status
            const myOrders = freshOrders.filter(o => o.userEmail === currentUser.email);
            const myOldOrders = databaseOrders.filter(o => o.userEmail === currentUser.email);

            let statusChanged = false;
            myOrders.forEach(fresh => {
                const old = myOldOrders.find(o => o.id === fresh.id);
                if (old && old.status !== fresh.status) {
                    statusChanged = true;
                    triggerAlert(`Order ${fresh.id}: status updated to ${fresh.status.toUpperCase()}`);
                }
            });

            // Sync in-memory state
            databaseOrders = freshOrders;

            // Re-render the order history sidebar if it's visible
            const historySidebar = document.getElementById('history-sidebar');
            if (historySidebar && historySidebar.classList.contains('active')) {
                renderOrderHistoryView();
            }

            // Also update the order count badge
            updateSystemInterfaceCounters();
        } catch(e) { /* silent */ }
    }, 3000);
}

// HAMBURGER MENU FOR MOBILE NAV
document.getElementById('hamburger-btn').onclick = function() {
    const navLinks = document.getElementById('nav-links');
    this.classList.toggle('open');
    navLinks.classList.toggle('mobile-open');
};

// Close nav when a link inside it is clicked on mobile
document.getElementById('nav-links').addEventListener('click', function(e) {
    if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') {
        const hamburger = document.getElementById('hamburger-btn');
        hamburger.classList.remove('open');
        this.classList.remove('mobile-open');
    }
});

// RESET ALL ACCOUNTS (Admin Only)
const resetAccountsBtn = document.getElementById('reset-all-accounts-btn');
if (resetAccountsBtn) {
    resetAccountsBtn.onclick = function() {
        openActionConfirmation(
            "Reset All Accounts",
            "This will permanently delete ALL registered accounts (except the default admin) and log everyone out. This cannot be undone.",
            () => {
                // Keep only the default admin account
                const defaultAdmin = [{ email: "admin@aces.com", password: "admin", role: "admin" }];
                registeredAccounts = defaultAdmin;
                localStorage.setItem('aces_registered_accounts', JSON.stringify(defaultAdmin));

                // Log out current user
                currentUser = null;
                localStorage.removeItem('aces_current_user');
                bagContents = [];
                favoriteContents = [];
                evaluateSystemAccountNodeViewports();
                renderShoppingBagView();
                renderFavoritesView();
                renderOrderHistoryView();
                triggerAlert("All accounts have been reset. Default admin restored.");
            }
        );
    };
}

// SIZE GUIDE MODAL
document.getElementById('open-size-guide').onclick = function(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('size-guide-modal').style.display = 'flex';
};
document.getElementById('close-size-guide').onclick = function() {
    document.getElementById('size-guide-modal').style.display = 'none';
};

// NEWSLETTER SIGNUP FORM
document.getElementById('newsletter-form').onsubmit = function(e) {
    e.preventDefault();
    const email = document.getElementById('newsletter-email').value.trim();
    if (!email) return;

    // Store newsletter subscribers in localStorage
    let subscribers = [];
    try {
        subscribers = JSON.parse(localStorage.getItem('aces_newsletter_subscribers') || '[]');
    } catch(err) { subscribers = []; }

    const alreadySubscribed = subscribers.some(s => s.toLowerCase() === email.toLowerCase());
    if (alreadySubscribed) {
        triggerAlert("You're already subscribed!");
    } else {
        subscribers.push(email);
        localStorage.setItem('aces_newsletter_subscribers', JSON.stringify(subscribers));
        triggerAlert("Subscribed! Thank you for joining ACES.");
        this.reset();
    }
};

// PROMO CODE SYSTEM
document.getElementById('apply-promo-btn').onclick = function() {
    const input = document.getElementById('promo-code-input').value.trim().toUpperCase();
    const feedbackEl = document.getElementById('promo-feedback-msg');
    const discountRow = document.getElementById('promo-discount-row');

    if (!input) {
        feedbackEl.style.display = 'block';
        feedbackEl.className = 'promo-feedback-msg promo-error';
        feedbackEl.innerText = 'Please enter a promo code.';
        return;
    }

    const promo = PROMO_CODES[input];
    if (!promo) {
        activePromoCode = null;
        activePromoDiscount = 0;
        discountRow.style.display = 'none';
        feedbackEl.style.display = 'block';
        feedbackEl.className = 'promo-feedback-msg promo-error';
        feedbackEl.innerText = 'Invalid promo code. Please try again.';
        // Recalculate total without discount
        recalcCheckoutTotal();
        return;
    }

    // Calculate raw total
    const rawTotal = bagContents.reduce((t, i) => t + i.price * i.quantity, 0);
    let discount = 0;
    if (promo.type === 'percent') {
        discount = Math.round(rawTotal * promo.value / 100);
    } else {
        discount = Math.min(promo.value, rawTotal);
    }

    activePromoCode = input;
    activePromoDiscount = discount;

    document.getElementById('promo-discount-label').innerText = `Promo: ${input} (${promo.label})`;
    document.getElementById('promo-discount-amount').innerText = `-₱${discount.toLocaleString()}`;
    discountRow.style.display = 'flex';

    feedbackEl.style.display = 'block';
    feedbackEl.className = 'promo-feedback-msg promo-success';
    feedbackEl.innerText = `Promo applied! You save ₱${discount.toLocaleString()}.`;

    recalcCheckoutTotal();
};

function recalcCheckoutTotal() {
    const rawTotal = bagContents.reduce((t, i) => t + i.price * i.quantity, 0);
    const finalTotal = Math.max(0, rawTotal - activePromoDiscount);
    document.getElementById('checkout-order-total').innerText = `₱${finalTotal.toLocaleString()}`;
}

function resetPromoState() {
    activePromoCode = null;
    activePromoDiscount = 0;
    const feedbackEl = document.getElementById('promo-feedback-msg');
    if (feedbackEl) feedbackEl.style.display = 'none';
    const discountRow = document.getElementById('promo-discount-row');
    if (discountRow) discountRow.style.display = 'none';
    const promoInput = document.getElementById('promo-code-input');
    if (promoInput) promoInput.value = '';
}

// CLEAR ENTIRE ORDER LOG (Customer Sidebar)
document.getElementById('clear-order-log-btn').onclick = function() {
    if (!currentUser) return;
    const userOrders = databaseOrders.filter(o => o.userEmail === currentUser.email);
    if (userOrders.length === 0) {
        triggerAlert('Your order log is already empty.');
        return;
    }
    openActionConfirmation(
        'Clear Order Log',
        'This will remove all your orders from this view. This cannot be undone.',
        () => {
            databaseOrders = databaseOrders.filter(o => o.userEmail !== currentUser.email);
            localStorage.setItem('aces_database_orders', JSON.stringify(databaseOrders));
            triggerAlert('Order log cleared.');
            updateSystemInterfaceCounters();
            renderOrderHistoryView();
            renderAdminOrdersView();
        }
    );
};

// BACK TO TOP BUTTON
const backToTopBtn = document.getElementById('back-to-top-btn');
window.addEventListener('scroll', function() {
    if (window.scrollY > 400) {
        backToTopBtn.classList.add('visible');
    } else {
        backToTopBtn.classList.remove('visible');
    }
});
backToTopBtn.onclick = function() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.onload = () => {
    init();
    lastOrdersSnapshot = localStorage.getItem('aces_database_orders');
    startRealtimeOrderSync();
};