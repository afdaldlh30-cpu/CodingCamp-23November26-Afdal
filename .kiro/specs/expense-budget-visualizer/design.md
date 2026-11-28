# Design Document

## Overview

The Expense and Budget Visualizer is a single-page, client-side web application. Users add transactions (name, amount, category), see their total balance update in real time, and view a pie chart of spending by category. All data lives in the browser's Local Storage; there is no backend.

The design maps directly to the file structure constraint: one `index.html`, one `css/style.css`, and one `js/app.js`. Chart.js is loaded from a CDN. No build step is required — the user opens `index.html` in a browser.

---

## Architecture

The app is structured as a set of logical modules within the single `js/app.js` file. Each module exposes a narrow interface so concerns stay separated even without a build system.

```mermaid
flowchart TD
    UI["UI Layer\n(DOM manipulation, event listeners)"]
    Validator["Validator Module\n(input validation)"]
    TransactionStore["TransactionStore Module\n(CRUD over Local Storage)"]
    BalanceCalc["BalanceCalculator Module\n(pure arithmetic)"]
    ChartManager["ChartManager Module\n(Chart.js wrapper)"]

    UI -->|"calls"| Validator
    UI -->|"calls"| TransactionStore
    UI -->|"calls"| BalanceCalc
    UI -->|"calls"| ChartManager
    TransactionStore -->|"reads/writes"| LocalStorage[(Local Storage)]
```

**Data flow for adding a transaction:**

```mermaid
sequenceDiagram
    actor User
    participant UI
    participant Validator
    participant TransactionStore
    participant BalanceCalc
    participant ChartManager

    User->>UI: Submit form
    UI->>Validator: validate(formData)
    alt invalid
        Validator-->>UI: { valid: false, errors }
        UI-->>User: Show inline errors
    else valid
        Validator-->>UI: { valid: true }
        UI->>TransactionStore: add(transaction)
        alt Local Storage unavailable
            TransactionStore-->>UI: { ok: false, error }
            UI-->>User: Show storage error message
        else success
            TransactionStore-->>UI: { ok: true, transactions }
            UI->>BalanceCalc: computeTotal(transactions)
            BalanceCalc-->>UI: total
            UI->>ChartManager: update(transactions)
            UI-->>User: Render updated list, balance, chart
        end
    end
```

**Data flow for page load:**

```mermaid
sequenceDiagram
    participant Browser
    participant UI
    participant TransactionStore
    participant BalanceCalc
    participant ChartManager

    Browser->>UI: DOMContentLoaded
    UI->>TransactionStore: load()
    alt parse error or unavailable
        TransactionStore-->>UI: { ok: false, error }
        UI-->>Browser: Show warning, init with []
    else success
        TransactionStore-->>UI: { ok: true, transactions }
        UI->>BalanceCalc: computeTotal(transactions)
        BalanceCalc-->>UI: total
        UI->>ChartManager: init(transactions)
        UI-->>Browser: Render list (newest first), balance, chart
    end
```

---

## Components and Interfaces

### Validator Module

Responsible for all input validation. Returns a result object; never touches the DOM.

```js
// validate(formData) → ValidationResult
// formData: { name: string, amount: string, category: string }
// ValidationResult: { valid: boolean, errors: { name?: string, amount?: string, category?: string } }

function validate(formData) { ... }
```

Validation rules:
- `name`: non-empty after trimming, length 1–100.
- `amount`: parseable as a number, in range 0.01–999999.99, at most 2 decimal places.
- `category`: must be one of `"Food"`, `"Transport"`, `"Fun"`.

### TransactionStore Module

Wraps all Local Storage reads and writes. Returns result objects so callers can handle storage failures without try/catch scattered through the UI code.

```js
// load() → StoreResult
// StoreResult: { ok: boolean, transactions?: Transaction[], error?: string }

// save(transactions) → StoreResult

// TransactionStore is initialized once; UI uses load() on page start and save() after each mutation.
```

Internally, the store serializes to JSON and stores under the key `"expense_visualizer_transactions"`.

### BalanceCalculator Module

Pure arithmetic — no DOM, no storage.

```js
// computeTotal(transactions) → number
// Sums all transaction amounts. Returns 0 when the array is empty.

// computeCategoryTotals(transactions) → { Food: number, Transport: number, Fun: number }
// Returns the summed amount per category.

// formatAmount(amount) → string
// Rounds to 2 decimal places and formats with currency symbol (e.g. "$1,234.56").
```

### ChartManager Module

Wraps Chart.js. Owns the canvas element and the Chart instance.

```js
// init(canvasElement, transactions) → void
// Creates or replaces the Chart.js pie chart instance.

// update(transactions) → void
// Calls chart.data mutation APIs and chart.update(). Zero-total categories are omitted.
// Displays the empty-state label when all totals are zero.
```

Chart.js configuration:
- Type: `"pie"`
- Colors: Food → `#FF6384`, Transport → `#36A2EB`, Fun → `#FFCE56`
- Tooltips show category name and amount formatted to 2 decimal places.
- Animation duration: 400 ms.

### UI Layer

The UI layer wires event listeners to the modules above. It owns all DOM queries and handles rendering.

**Event listeners:**
- `form#transaction-form` → `submit` → validate, add transaction, re-render.
- `#transaction-list` → delegated `click` on delete buttons → remove transaction, re-render.
- `window` → `DOMContentLoaded` → load from storage, initial render.

**Render functions:**
- `renderTransactionList(transactions)` — clears and rebuilds `#transaction-list`, newest first. Shows empty-state message when array is empty.
- `renderBalance(total)` — updates `#balance-display` with `formatAmount(total)`.
- `renderErrors(errors)` — injects inline error spans beneath affected fields; clears previous errors first.
- `clearErrors()` — removes all inline error elements.
- `resetForm()` — resets name and amount to empty, category to default (no selection).

---

## Data Models

### Transaction

```js
{
  id: string,         // UUID v4 (crypto.randomUUID() or fallback)
  name: string,       // 1–100 characters, trimmed
  amount: number,     // float, 0.01–999999.99, stored with full precision
  category: string,   // "Food" | "Transport" | "Fun"
  createdAt: number   // Date.now() timestamp, used for sort order
}
```

### Local Storage schema

Key: `"expense_visualizer_transactions"`
Value: JSON-serialized `Transaction[]`

On parse failure or absence of the key, the app initializes with `[]`.

### ValidationResult

```js
{
  valid: boolean,
  errors: {
    name?: string,       // human-readable error message
    amount?: string,
    category?: string
  }
}
```

### StoreResult

```js
{
  ok: boolean,
  transactions?: Transaction[],  // present when ok === true
  error?: string                 // present when ok === false
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid input always passes validation

*For any* combination of a name that is a non-whitespace string of 1–100 characters, an amount in the range [0.01, 999999.99] with at most two decimal places, and a category that is one of Food/Transport/Fun, `validate()` SHALL return `{ valid: true }` with no error fields set.

**Validates: Requirements 1.1, 1.4, 1.5**

### Property 2: Whitespace-only names are rejected

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines) of any length, passing it as the name to `validate()` SHALL return `{ valid: false }` with a non-empty error on the `name` field.

**Validates: Requirements 1.4**

### Property 3: Out-of-range or excess-precision amounts are rejected

*For any* string representing a numeric value less than 0.01, greater than 999999.99, or with more than two decimal places, passing it as the amount to `validate()` SHALL return `{ valid: false }` with a non-empty error on the `amount` field.

**Validates: Requirements 1.5**

### Property 4: Balance equals the sum of all transaction amounts

*For any* array of transactions (including empty arrays and arrays containing negative-amount transactions), `computeTotal()` SHALL return a value numerically equal to the arithmetic sum of all `amount` fields in the array — returning `0` for the empty array and correctly subtracting negative amounts.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**

### Property 5: Category totals sum to the overall total

*For any* non-empty array of transactions, the sum of the three values returned by `computeCategoryTotals()` SHALL equal `computeTotal()` applied to the same array.

**Validates: Requirements 4.2**

### Property 6: Zero-total categories are omitted from chart data

*For any* array of transactions where at least one category has no transactions, the array of data points passed to Chart.js SHALL not include a segment for that category — only categories with a positive total appear.

**Validates: Requirements 4.7**

### Property 7: Transaction rendering contains all required fields

*For any* Transaction object, the HTML string produced by the render function SHALL contain the transaction's `name`, its `amount` formatted to two decimal places with a currency symbol, and its `category`.

**Validates: Requirements 2.1**

### Property 8: Loaded transactions are sorted newest-first

*For any* array of transactions stored in Local Storage with distinct `createdAt` timestamps, loading and rendering them SHALL produce a list where each item's `createdAt` is greater than or equal to the `createdAt` of every item that follows it.

**Validates: Requirements 2.3**

### Property 9: Deleting a transaction removes exactly that entry

*For any* non-empty array of transactions, deleting the transaction with a given `id` SHALL result in an array with one fewer element, containing no entry with that `id`, and all other entries unchanged.

**Validates: Requirements 2.5**

### Property 10: Serialization round-trip preserves all transaction fields

*For any* array of Transaction objects, serializing the array to a JSON string and parsing it back SHALL produce an array of equal length where each element has the same `id`, `name`, `amount`, `category`, and `createdAt` as the corresponding original element.

**Validates: Requirements 5.1, 5.2**

---

## Error Handling

| Scenario | Handling |
|---|---|
| Local Storage unavailable on form submit | TransactionStore returns `{ ok: false }`. UI shows an inline error; transaction is NOT added to the list. |
| Local Storage unavailable on page load | TransactionStore returns `{ ok: false }`. UI initializes with `[]` and shows a non-blocking warning banner. |
| Local Storage parse error on page load | Same as unavailable — initialize with `[]` and show warning banner. |
| Local Storage quota exceeded on write | TransactionStore catches the `QuotaExceededError`, returns `{ ok: false }`. UI retains current state and shows a warning that the transaction could not be saved. |
| Form submitted with empty or invalid fields | Validator returns errors. UI renders inline error messages per field; form is not submitted. |
| All transactions deleted / no transactions | Transaction_List shows empty-state message. Chart shows "No spending data" label. Balance shows `$0.00`. |
| `crypto.randomUUID` unavailable | Fall back to a simple timestamp + random-number ID (`Date.now() + Math.random().toString(36).slice(2)`). |

All error messages are displayed in the UI non-destructively. No `alert()` or `confirm()` calls are used.

---

## Testing Strategy

This feature is a client-side app with three distinct layers: pure logic, DOM interaction, and Local Storage I/O. The testing strategy targets each layer appropriately.

### Unit tests (pure logic modules)

The Validator, BalanceCalculator, and TransactionStore serialization logic are pure or near-pure functions. Unit tests cover:
- Each validation rule with valid inputs, boundary values, and common invalid inputs.
- `computeTotal` with zero, one, and many transactions including negative amounts.
- `computeCategoryTotals` with mixed categories.
- `formatAmount` with round numbers, edge decimals, and large values.
- JSON round-trip for the Transaction data model.

### Property-based tests

Property-based testing applies to the pure logic layer. The recommended library is **fast-check** (JavaScript).

Each property test runs a minimum of **100 iterations**.

| Property | Test description |
|---|---|
| Property 1 | Generate valid `formData` objects (random name 1–100 chars, valid amount, valid category); assert `validate()` returns `valid: true` |
| Property 2 | Generate whitespace-only strings of varying length; assert `validate()` returns `valid: false` with `name` error |
| Property 3 | Generate out-of-range or excess-precision amount strings; assert `validate()` returns `valid: false` with `amount` error |
| Property 4 | Generate random transaction arrays including empty and negative-amount entries; assert `computeTotal()` equals arithmetic sum |
| Property 5 | Generate random non-empty transaction arrays; assert sum of `computeCategoryTotals()` equals `computeTotal()` |
| Property 6 | Generate random transaction arrays; for each category with zero total, assert it is absent from chart data array |
| Property 7 | Generate random Transaction objects; assert rendered HTML contains name, formatted amount, and category |
| Property 8 | Generate random transaction arrays with distinct timestamps; assert rendered order is descending by `createdAt` |
| Property 9 | Generate random non-empty transaction arrays, pick random id to delete; assert result array has one fewer element and no entry with that id |
| Property 10 | Generate random Transaction arrays; assert JSON round-trip produces structurally equal array |

Tag format for test files:
```
// Feature: expense-budget-visualizer, Property 1: valid input always passes validation
```

### Integration / DOM tests

Using **jsdom** or a browser test runner (e.g., Vitest + jsdom):
- Form submission with valid data adds an item to the list and updates balance.
- Form submission with invalid data shows error messages and does not update list.
- Delete button removes the correct transaction and updates balance and chart.
- Page load with existing Local Storage data renders all transactions.
- Page load with corrupted Local Storage shows warning and starts with empty state.

### Manual browser tests

Since the app targets Chrome, Firefox, Edge, and Safari:
- Verify pie chart renders and updates correctly with Chart.js in each browser.
- Verify Local Storage persistence across page reloads.
- Verify scroll behavior of Transaction_List with many entries.
- Verify 2-second load time on a low-spec machine.
