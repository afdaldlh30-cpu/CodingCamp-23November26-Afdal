// =============================================================================
// Validator Module
// =============================================================================

/**
 * validate(formData) → ValidationResult
 *
 * formData: { name: string, amount: string, category: string }
 * ValidationResult: { valid: boolean, errors: { name?: string, amount?: string, category?: string } }
 */
function validate(formData) {
  const errors = {};

  // --- Name rule ---
  // Trim whitespace, reject empty / whitespace-only, enforce 1–100 chars.
  const trimmedName = (formData.name || '').trim();
  if (trimmedName.length === 0) {
    errors.name = 'Item name is required.';
  } else if (trimmedName.length > 100) {
    errors.name = 'Item name must be 100 characters or fewer.';
  }

  // --- Amount rule ---
  // Parse as float, reject non-numeric, enforce range 0.01–999999.99,
  // reject more than 2 decimal places.
  const rawAmount = (formData.amount || '').trim();
  if (rawAmount === '') {
    errors.amount = 'Amount is required.';
  } else {
    const parsed = parseFloat(rawAmount);
    if (isNaN(parsed) || String(parsed) === 'NaN') {
      errors.amount = 'Amount must be a number.';
    } else {
      // Check decimal places: look for a decimal point in the raw string.
      const dotIndex = rawAmount.indexOf('.');
      if (dotIndex !== -1 && rawAmount.length - dotIndex - 1 > 2) {
        errors.amount = 'Amount cannot have more than 2 decimal places.';
      } else if (parsed < 0.01) {
        errors.amount = 'Amount must be at least 0.01.';
      } else if (parsed > 999999.99) {
        errors.amount = 'Amount must be 999,999.99 or less.';
      }
    }
  }

  // --- Category rule ---
  // Must be exactly one of the three allowed values.
  const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];
  if (!VALID_CATEGORIES.includes(formData.category)) {
    errors.category = 'Please select a category: Food, Transport, or Fun.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// =============================================================================
// TransactionStore Module
// =============================================================================

const STORAGE_KEY = 'expense_visualizer_transactions';

/**
 * load() → StoreResult
 *
 * Reads the transaction array from localStorage.
 * Returns { ok: true, transactions } on success.
 * Returns { ok: false, error } on SecurityError, storage unavailability,
 * or JSON parse failure.
 *
 * StoreResult: { ok: boolean, transactions?: Transaction[], error?: string }
 */
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      // Key absent — treat as empty list (first run).
      return { ok: true, transactions: [] };
    }
    const transactions = JSON.parse(raw);
    if (!Array.isArray(transactions)) {
      return { ok: false, error: 'Stored data is not a valid transaction list.' };
    }
    return { ok: true, transactions };
  } catch (err) {
    // Covers SecurityError (private-browsing restrictions), JSON.parse failures,
    // and any other unexpected error when accessing localStorage.
    return { ok: false, error: err.message || 'Could not load transactions from storage.' };
  }
}

/**
 * save(transactions) → StoreResult
 *
 * Serializes the transaction array to JSON and writes it to localStorage.
 * Returns { ok: true } on success.
 * Returns { ok: false, error } on QuotaExceededError, SecurityError,
 * or any other write failure.
 *
 * StoreResult: { ok: boolean, error?: string }
 */
function save(transactions) {
  try {
    const serialized = JSON.stringify(transactions);
    localStorage.setItem(STORAGE_KEY, serialized);
    return { ok: true };
  } catch (err) {
    // Covers QuotaExceededError, SecurityError (private-browsing restrictions),
    // and any other unexpected error when writing to localStorage.
    return { ok: false, error: err.message || 'Could not save transactions to storage.' };
  }
}

// =============================================================================
// BalanceCalculator Module
// =============================================================================

/**
 * computeTotal(transactions) → number
 *
 * Sums all `amount` fields in the transactions array.
 * Returns 0 for an empty array.
 * Correctly handles negative amounts (they reduce the total).
 *
 * Requirements: 3.1, 3.6
 */
function computeTotal(transactions) {
  if (!transactions || transactions.length === 0) {
    return 0;
  }
  return transactions.reduce((sum, tx) => sum + tx.amount, 0);
}

/**
 * computeCategoryTotals(transactions) → { Food: number, Transport: number, Fun: number }
 *
 * Returns the summed amount per category across all transactions.
 * Categories with no matching transactions return 0.
 *
 * Requirements: 4.2
 */
function computeCategoryTotals(transactions) {
  const totals = { Food: 0, Transport: 0, Fun: 0 };
  if (!transactions || transactions.length === 0) {
    return totals;
  }
  for (const tx of transactions) {
    if (Object.prototype.hasOwnProperty.call(totals, tx.category)) {
      totals[tx.category] += tx.amount;
    }
  }
  return totals;
}

/**
 * formatAmount(amount) → string
 *
 * Rounds `amount` to 2 decimal places and formats it with:
 *  - a leading `$` currency symbol
 *  - locale-formatted comma separators (e.g. "$1,234.56")
 *
 * Requirements: 3.1, 4.2
 */
function formatAmount(amount) {
  const rounded = Math.round(amount * 100) / 100;
  return '$' + rounded.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// =============================================================================
// ChartManager Module
// =============================================================================

const ChartManager = (() => {
  // The Chart.js instance created by init().
  let chart = null;

  // The canvas element passed to init().
  let canvasEl = null;

  // A <p> element overlaid on the canvas to show the empty-state message.
  let emptyLabel = null;

  // Fixed color map for each category.
  const CATEGORY_COLORS = {
    Food:      '#FF6384',
    Transport: '#36A2EB',
    Fun:       '#FFCE56',
  };

  // Canonical category order (determines segment order in the pie chart).
  const CATEGORY_ORDER = ['Food', 'Transport', 'Fun'];

  /**
   * _buildChartData(transactions)
   *
   * Derives labels, data points, and background colors from the transaction
   * array.  Categories whose total is zero are omitted entirely.
   *
   * Returns { labels, data, backgroundColors }
   */
  function _buildChartData(transactions) {
    const totals = computeCategoryTotals(transactions);

    const labels           = [];
    const data             = [];
    const backgroundColors = [];

    for (const category of CATEGORY_ORDER) {
      if (totals[category] > 0) {
        labels.push(category);
        data.push(totals[category]);
        backgroundColors.push(CATEGORY_COLORS[category]);
      }
    }

    return { labels, data, backgroundColors };
  }

  /**
   * _ensureEmptyLabel()
   *
   * Lazily creates the "No spending data" overlay element, positioned
   * absolutely over the canvas.  The canvas parent must have
   * position: relative (or the label is inserted as a sibling and
   * centred with CSS written below).
   */
  function _ensureEmptyLabel() {
    if (emptyLabel) return;

    emptyLabel = document.createElement('p');
    emptyLabel.id = 'chart-empty-label';
    emptyLabel.textContent = 'No spending data';

    // Basic inline styles so the label works even without custom CSS.
    emptyLabel.style.position  = 'absolute';
    emptyLabel.style.top       = '50%';
    emptyLabel.style.left      = '50%';
    emptyLabel.style.transform = 'translate(-50%, -50%)';
    emptyLabel.style.margin    = '0';
    emptyLabel.style.fontSize  = '16px';
    emptyLabel.style.color     = '#555';
    emptyLabel.style.pointerEvents = 'none';

    // Insert the label as a sibling of the canvas inside its container.
    // The container must have position: relative.
    const container = canvasEl.parentElement;
    if (container && getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }
    container.appendChild(emptyLabel);
  }

  /**
   * init(canvasElement, transactions) → void
   *
   * Creates a Chart.js pie chart instance on the supplied canvas element.
   * If a chart instance already exists on this module it is destroyed first
   * so the canvas can be reused safely.
   *
   * Chart.js configuration:
   *   - type: "pie"
   *   - colors: Food → #FF6384, Transport → #36A2EB, Fun → #FFCE56
   *   - animation duration: 400 ms
   *   - tooltip: category name + amount formatted to 2 decimal places
   *   - zero-total categories are omitted from the data set
   *
   * Requirements: 4.1, 4.2, 4.3, 4.5, 4.6, 4.7
   */
  function init(canvasElement, transactions) {
    // Destroy any previous chart instance so Chart.js doesn't warn about
    // reusing a canvas that already has a chart attached.
    if (chart) {
      chart.destroy();
      chart = null;
    }

    canvasEl = canvasElement;

    const { labels, data, backgroundColors } = _buildChartData(transactions);

    chart = new Chart(canvasEl, {
      type: 'pie',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: backgroundColors,
        }],
      },
      options: {
        animation: {
          duration: 400,
        },
        plugins: {
          tooltip: {
            callbacks: {
              label(context) {
                const category = context.label || '';
                const amount   = context.parsed;
                // Format the raw number to 2 decimal places with currency symbol.
                return `${category}: ${formatAmount(amount)}`;
              },
            },
          },
          legend: {
            display: true,
          },
        },
      },
    });

    // Set up the empty-state label and show/hide it based on current data.
    _ensureEmptyLabel();
    _syncEmptyLabel(data.length === 0);
  }

  /**
   * _syncEmptyLabel(isEmpty)
   *
   * Shows the "No spending data" overlay when isEmpty is true;
   * hides it otherwise.  Also hides / shows the canvas itself so the
   * empty label is the only thing visible when there is no data.
   */
  function _syncEmptyLabel(isEmpty) {
    if (!emptyLabel) return;

    if (isEmpty) {
      emptyLabel.style.display = 'block';
      canvasEl.style.display   = 'none';
    } else {
      emptyLabel.style.display = 'none';
      canvasEl.style.display   = '';
    }
  }

  /**
   * update(transactions) → void
   *
   * Mutates chart.data with the new labels and amounts derived from
   * `transactions`, then calls chart.update() to re-render.
   *
   * Zero-total categories are omitted.
   * Displays "No spending data" when all category totals are zero.
   * Hides the label (and shows the canvas) when at least one category
   * has a positive total.
   *
   * Requirements: 4.3, 4.4, 4.7
   */
  function update(transactions) {
    if (!chart) return;

    const { labels, data, backgroundColors } = _buildChartData(transactions);

    chart.data.labels                          = labels;
    chart.data.datasets[0].data               = data;
    chart.data.datasets[0].backgroundColor    = backgroundColors;

    chart.update();

    _syncEmptyLabel(data.length === 0);
  }

  // Expose the public interface.
  return { init, update };
})();

// =============================================================================
// UI Layer — Render Functions
// =============================================================================

/**
 * renderTransactionList(transactions) → void
 *
 * Clears #transaction-list and rebuilds it, sorted newest-first (descending
 * by createdAt). Each <li> shows the transaction name, formatted amount,
 * category, and a delete button carrying the transaction id in data-id.
 * When the array is empty an empty-state message is shown instead.
 *
 * Requirements: 2.1, 2.3, 2.4
 */
function renderTransactionList(transactions) {
  const list = document.getElementById('transaction-list');
  if (!list) return;

  // Clear existing content.
  list.innerHTML = '';

  if (!transactions || transactions.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'tx-empty';
    empty.textContent = 'No transactions yet.';
    list.appendChild(empty);
    return;
  }

  // Sort descending by createdAt (newest first).
  const sorted = transactions.slice().sort((a, b) => b.createdAt - a.createdAt);

  for (const tx of sorted) {
    const li = document.createElement('li');
    li.className = 'tx-item';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'tx-name';
    nameSpan.textContent = tx.name;

    const amountSpan = document.createElement('span');
    amountSpan.className = 'tx-amount';
    amountSpan.textContent = formatAmount(tx.amount);

    const categorySpan = document.createElement('span');
    categorySpan.className = 'tx-category';
    categorySpan.textContent = tx.category;

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn tx-delete';
    deleteBtn.setAttribute('data-id', tx.id);
    deleteBtn.textContent = 'Delete';
    deleteBtn.type = 'button';

    li.appendChild(nameSpan);
    li.appendChild(amountSpan);
    li.appendChild(categorySpan);
    li.appendChild(deleteBtn);

    list.appendChild(li);
  }
}

/**
 * renderBalance(total) → void
 *
 * Updates #balance-amount with the formatted total.
 *
 * Requirements: 3.1
 */
function renderBalance(total) {
  const el = document.getElementById('balance-amount');
  if (!el) return;
  el.textContent = formatAmount(total);
}

/**
 * clearErrors() → void
 *
 * Empties all .field-error spans.
 *
 * Requirements: 1.6
 */
function clearErrors() {
  const spans = document.querySelectorAll('.field-error');
  for (const span of spans) {
    span.textContent = '';
  }
}

/**
 * renderErrors(errors) → void
 *
 * Calls clearErrors() first, then injects error text into the matching
 * .field-error spans using the IDs defined in index.html:
 *   #item-name-error, #item-amount-error, #item-category-error
 *
 * Requirements: 1.6
 */
function renderErrors(errors) {
  clearErrors();

  if (errors.name) {
    const el = document.getElementById('item-name-error');
    if (el) el.textContent = errors.name;
  }
  if (errors.amount) {
    const el = document.getElementById('item-amount-error');
    if (el) el.textContent = errors.amount;
  }
  if (errors.category) {
    const el = document.getElementById('item-category-error');
    if (el) el.textContent = errors.category;
  }
}

/**
 * resetForm() → void
 *
 * Resets the add-transaction form:
 *   - name and amount inputs are set to ""
 *   - category select is set to "" (the "-- Select --" placeholder option)
 *
 * Requirements: 1.6
 */
function resetForm() {
  const nameInput     = document.getElementById('item-name');
  const amountInput   = document.getElementById('item-amount');
  const categorySelect = document.getElementById('item-category');

  if (nameInput)     nameInput.value     = '';
  if (amountInput)   amountInput.value   = '';
  if (categorySelect) categorySelect.value = '';
}

/**
 * showStorageWarning(message) → void
 *
 * Sets the text of #storage-warning and removes its `hidden` attribute
 * so the warning banner becomes visible.
 *
 * Requirements: 5.3
 */
function showStorageWarning(message) {
  const banner = document.getElementById('storage-warning');
  if (!banner) return;
  banner.textContent = message;
  banner.removeAttribute('hidden');
}

// =============================================================================
// UI Layer — In-memory transaction store
// =============================================================================

/**
 * The authoritative in-memory transaction array.
 * Populated from LocalStorage during DOMContentLoaded and kept in sync
 * after every add / delete operation.
 */
let transactions = [];

// =============================================================================
// UI Layer — Form submit event (Task 9.4)
// =============================================================================

/**
 * generateId() → string
 *
 * Returns a UUID v4 string using the Web Crypto API when available,
 * or falls back to a timestamp + random suffix for environments where
 * crypto.randomUUID is not exposed (e.g. non-secure contexts).
 */
function generateId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  // Fallback: timestamp (ms) concatenated with a base-36 random suffix.
  return Date.now().toString() + Math.random().toString(36).slice(2);
}

// Attach the submit listener once the DOM is ready.
// (If this script runs before DOMContentLoaded the form element won't exist yet,
//  so the listener is registered inside a DOMContentLoaded handler that is also
//  responsible for the initialisation sequence in Task 10.  The handlers are
//  kept here for clarity and will be called from the DOMContentLoaded block.)

/**
 * handleFormSubmit(event) → void
 *
 * Validates form input.  On failure, renders inline field errors and returns.
 * On success, creates a Transaction, persists it, and refreshes the UI.
 *
 * Requirements: 1.2, 1.3, 1.4, 1.5, 1.6
 */
function handleFormSubmit(event) {
  event.preventDefault();

  const nameInput      = document.getElementById('item-name');
  const amountInput    = document.getElementById('item-amount');
  const categorySelect = document.getElementById('item-category');

  const formData = {
    name:     (nameInput     ? nameInput.value     : ''),
    amount:   (amountInput   ? amountInput.value   : ''),
    category: (categorySelect ? categorySelect.value : ''),
  };

  // --- Validate ---
  const { valid, errors } = validate(formData);

  if (!valid) {
    renderErrors(errors);
    return;
  }

  // Clear any previous inline errors on a valid submission.
  clearErrors();

  // --- Build Transaction object ---
  const transaction = {
    id:        generateId(),
    name:      formData.name.trim(),
    amount:    parseFloat(formData.amount),
    category:  formData.category,
    createdAt: Date.now(),
  };

  // --- Persist ---
  const updated = transactions.concat(transaction);
  const result  = save(updated);

  if (!result.ok) {
    // Storage failure: show banner but do NOT update in-memory state or UI.
    showStorageWarning(
      result.error || 'Could not save your transaction. Storage may be full or unavailable.'
    );
    return;
  }

  // --- Commit to in-memory array ---
  transactions = updated;

  // --- Refresh UI ---
  renderTransactionList(transactions);
  renderBalance(computeTotal(transactions));
  ChartManager.update(transactions);
  resetForm();
}

// Wire the listener.  Guard against the script loading before the DOM is parsed.
(function wireFormSubmit() {
  function attachFormListener() {
    const form = document.getElementById('transaction-form');
    if (form) {
      form.addEventListener('submit', handleFormSubmit);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachFormListener);
  } else {
    // DOM is already parsed (script loaded with defer or at end of body).
    attachFormListener();
  }
})();

// =============================================================================
// UI Layer — Delete button delegated listener (Task 9.5)
// =============================================================================

/**
 * handleDeleteClick(event) → void
 *
 * Delegated click handler attached to #transaction-list.
 * Checks whether the click target (or a close ancestor) is a .delete-btn,
 * reads its data-id attribute, filters that transaction out of the in-memory
 * array, persists the result, and refreshes the UI.
 *
 * Requirements: 2.5, 3.3, 4.4
 */
function handleDeleteClick(event) {
  // Walk up from the actual click target to find a .delete-btn within the list.
  const btn = event.target.closest('.delete-btn');
  if (!btn) return;

  const idToDelete = btn.getAttribute('data-id');
  if (!idToDelete) return;

  // Filter the transaction out of the in-memory array.
  const updated = transactions.filter(tx => tx.id !== idToDelete);

  // Persist first; on failure, warn without mutating in-memory state.
  const result = save(updated);
  if (!result.ok) {
    showStorageWarning(
      result.error || 'Could not save after deletion. Storage may be unavailable.'
    );
    return;
  }

  // Commit to in-memory array.
  transactions = updated;

  // Refresh all three UI surfaces.
  renderTransactionList(transactions);
  renderBalance(computeTotal(transactions));
  ChartManager.update(transactions);
}

// Wire the delegated listener to #transaction-list.
(function wireDeleteListener() {
  function attachDeleteListener() {
    const list = document.getElementById('transaction-list');
    if (list) {
      list.addEventListener('click', handleDeleteClick);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachDeleteListener);
  } else {
    attachDeleteListener();
  }
})();

// =============================================================================
// UI Layer — App Initialization (Task 10)
// =============================================================================

/**
 * initApp() → void
 *
 * Called once the DOM is ready.  Loads persisted transactions from storage,
 * handles storage failure gracefully, then performs the initial render of the
 * transaction list, balance display, and spending chart.
 *
 * Initialization sequence:
 *   1. Call TransactionStore.load()
 *   2. If result.ok === false → showStorageWarning, initialize with []
 *   3. If result.ok === true  → use result.transactions
 *   4. renderTransactionList(transactions)
 *   5. renderBalance(computeTotal(transactions))
 *   6. ChartManager.init(canvas, transactions)
 *
 * Requirements: 2.3, 2.6, 3.4, 5.1, 5.3
 */
function initApp() {
  const result = load();

  if (result.ok === false) {
    // Storage unavailable or parse error — warn the user and start empty.
    showStorageWarning(
      result.error || 'Could not load saved transactions. Starting with an empty list.'
    );
    transactions = [];
  } else {
    // Successful load — use the persisted array.
    transactions = result.transactions;
  }

  // Initial render of all three UI surfaces.
  renderTransactionList(transactions);
  renderBalance(computeTotal(transactions));
  ChartManager.init(document.getElementById('spending-chart'), transactions);
}

// Register the initialization listener.
window.addEventListener('DOMContentLoaded', initApp);
