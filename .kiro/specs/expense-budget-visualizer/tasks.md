# Implementation Plan: Expense and Budget Visualizer

## Overview

Implement a client-side, single-page expense tracker using plain HTML, CSS, and Vanilla JavaScript. The app is organized as `index.html`, `css/style.css`, and `js/app.js`. Chart.js is loaded from CDN. No build tools or server are required. All logic lives in five modules inside `js/app.js`: Validator, TransactionStore, BalanceCalculator, ChartManager, and the UI Layer.

## Tasks

- [x] 1. Scaffold project file structure
  - Create `index.html` at the workspace root with the HTML5 doctype, `<head>` metadata (charset, viewport), a `<link>` to `css/style.css`, a `<script>` tag loading Chart.js from CDN (`https://cdn.jsdelivr.net/npm/chart.js`), and a `<script src="js/app.js" defer>` tag
  - Create an empty `css/style.css` at `css/style.css`
  - Create an empty `js/app.js` at `js/app.js`
  - Confirm that opening `index.html` in a browser loads without 404 errors on the two local files
  - _Requirements: 6.1, 6.2, 6.3, 4.6_

- [x] 2. Build HTML structure in index.html
  - [x] 2.1 Add Balance_Display section
    - Add a `<div id="balance-display">` element positioned as the first meaningful section in `<body>`, above the form and chart
    - Include a label (e.g., "Total Spent") and a `<span id="balance-amount">$0.00</span>` for the computed value
    - _Requirements: 3.1, 7.3_

  - [x] 2.2 Add Input_Form markup
    - Add `<form id="transaction-form">` containing: a text `<input id="item-name">` with `maxlength="100"`, a number `<input id="item-amount">` with `step="0.01"`, a `<select id="item-category">` with `<option value="">-- Select --</option>` and options for Food, Transport, Fun, and a submit `<button>`
    - Add `<span class="field-error">` elements beneath each field for inline validation messages (hidden by default)
    - Add a `<div id="storage-warning" class="warning-banner" hidden>` for non-blocking storage error banners
    - _Requirements: 1.1, 1.3, 1.4_

  - [x] 2.3 Add Transaction_List markup
    - Add `<ul id="transaction-list">` below the form; it will be populated by JavaScript
    - _Requirements: 2.1, 2.2, 2.4_

  - [x] 2.4 Add Chart canvas
    - Add `<canvas id="spending-chart">` in its own container div below or beside the transaction list
    - _Requirements: 4.1, 4.5, 4.6_

- [x] 3. Write CSS in css/style.css
  - [x] 3.1 Implement global and layout styles
    - Set `font-size: 14px` (or larger) as the base body style; apply `box-sizing: border-box` globally
    - Lay out the page so `#balance-display` appears above both `#transaction-list` and `#spending-chart` in vertical document flow
    - _Requirements: 7.3, 7.4_

  - [x] 3.2 Style the Balance_Display
    - Give `#balance-display` prominent visual weight (larger font, clear contrast) so it reads at a glance
    - _Requirements: 7.4_

  - [x] 3.3 Style the Input_Form and error states
    - Style form inputs, the category dropdown, and the submit button for usability
    - Style `.field-error` spans as visible inline error text (e.g., red, `font-size: 14px`)
    - Style `.warning-banner` as a non-blocking banner (e.g., amber background, full-width strip)
    - _Requirements: 1.4, 5.3_

  - [x] 3.4 Style the Transaction_List for scrollability
    - Set a fixed or max height on `#transaction-list` and apply `overflow-y: auto` so it scrolls when entries exceed the visible area, without shifting the Balance_Display or Chart
    - Style each list item to show name, amount, category, and a delete button on one row
    - _Requirements: 2.2_

  - [ ]* 3.5 Write visual regression smoke check
    - Manually verify in Chrome and Firefox that Balance_Display sits above Transaction_List and Chart, font sizes are ≥ 14px, and the list scrolls independently
    - _Requirements: 6.4, 7.3, 7.4_

- [x] 4. Implement Validator module in js/app.js
  - [x] 4.1 Write the validate() function
    - Implement `validate(formData)` returning `{ valid, errors }` per the design interface
    - Name rule: trim whitespace, reject empty or whitespace-only strings, enforce 1–100 character length
    - Amount rule: parse as float, reject non-numeric, enforce range 0.01–999999.99, reject more than 2 decimal places
    - Category rule: must be exactly `"Food"`, `"Transport"`, or `"Fun"`
    - _Requirements: 1.1, 1.4, 1.5_

  - [ ]* 4.2 Write property test for valid input always passes validation (Property 1)
    - **Property 1: Valid input always passes validation**
    - Use fast-check: generate random names (1–100 non-whitespace-only chars), valid amounts, valid categories; assert `validate()` returns `valid: true`
    - **Validates: Requirements 1.1, 1.4, 1.5**

  - [ ]* 4.3 Write property test for whitespace-only names are rejected (Property 2)
    - **Property 2: Whitespace-only names are rejected**
    - Use fast-check: generate whitespace-only strings of varying length; assert `validate()` returns `valid: false` with a non-empty `errors.name`
    - **Validates: Requirements 1.4**

  - [ ]* 4.4 Write property test for out-of-range or excess-precision amounts are rejected (Property 3)
    - **Property 3: Out-of-range or excess-precision amounts are rejected**
    - Use fast-check: generate amount strings below 0.01, above 999999.99, or with more than 2 decimal places; assert `validate()` returns `valid: false` with a non-empty `errors.amount`
    - **Validates: Requirements 1.5**

- [x] 5. Checkpoint — validator unit passes, proceed to storage module
  - Ensure all validator tests pass, ask the user if questions arise.

- [x] 6. Implement TransactionStore module in js/app.js
  - [x] 6.1 Write load() function
    - Implement `load()` returning `{ ok, transactions }` or `{ ok: false, error }`
    - Read from `localStorage` key `"expense_visualizer_transactions"`, parse JSON, return the array; on `SecurityError`, unavailability, or JSON parse failure return `{ ok: false, error }`
    - _Requirements: 2.3, 5.1, 5.3_

  - [x] 6.2 Write save() function
    - Implement `save(transactions)` returning `{ ok }` or `{ ok: false, error }`
    - Serialize the array to JSON and write to `localStorage`; catch `QuotaExceededError` and any other write errors and return `{ ok: false, error }`
    - _Requirements: 5.2, 5.4_

  - [ ]* 6.3 Write property test for serialization round-trip preserves all transaction fields (Property 10)
    - **Property 10: Serialization round-trip preserves all transaction fields**
    - Use fast-check: generate random Transaction arrays; serialize to JSON and parse back; assert equal length and identical `id`, `name`, `amount`, `category`, `createdAt` per element
    - **Validates: Requirements 5.1, 5.2**

- [x] 7. Implement BalanceCalculator module in js/app.js
  - [x] 7.1 Write computeTotal(), computeCategoryTotals(), and formatAmount()
    - `computeTotal(transactions)`: sum all `amount` fields, return `0` for empty array, correctly handle negative amounts
    - `computeCategoryTotals(transactions)`: return `{ Food, Transport, Fun }` summed per category
    - `formatAmount(amount)`: round to 2 decimal places, prepend currency symbol `$`, use locale-formatted comma separators (e.g., `$1,234.56`)
    - _Requirements: 3.1, 3.6, 4.2_

  - [ ]* 7.2 Write property test for balance equals sum of all transaction amounts (Property 4)
    - **Property 4: Balance equals the sum of all transaction amounts**
    - Use fast-check: generate random transaction arrays including empty and negative-amount entries; assert `computeTotal()` equals the arithmetic sum
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**

  - [ ]* 7.3 Write property test for category totals sum to the overall total (Property 5)
    - **Property 5: Category totals sum to the overall total**
    - Use fast-check: generate random non-empty transaction arrays; assert that the sum of `Food + Transport + Fun` from `computeCategoryTotals()` equals `computeTotal()`
    - **Validates: Requirements 4.2**

- [x] 8. Implement ChartManager module in js/app.js
  - [x] 8.1 Write init() and update() functions
    - `init(canvasElement, transactions)`: create a Chart.js pie chart instance on the canvas with colors Food → `#FF6384`, Transport → `#36A2EB`, Fun → `#FFCE56`, animation duration 400 ms, tooltip showing category name and amount formatted to 2 decimal places
    - `update(transactions)`: mutate `chart.data` with new labels and amounts (omitting zero-total categories), call `chart.update()`; display a "No spending data" text label on the canvas when all totals are zero; hide the label otherwise
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [ ]* 8.2 Write property test for zero-total categories are omitted from chart data (Property 6)
    - **Property 6: Zero-total categories are omitted from chart data**
    - Use fast-check: generate transaction arrays where at least one category has no entries; assert the chart data array passed to Chart.js does not include a segment for that category
    - **Validates: Requirements 4.7**

- [x] 9. Implement UI Layer and event wiring in js/app.js
  - [x] 9.1 Implement render functions
    - `renderTransactionList(transactions)`: clear `#transaction-list`, rebuild it newest-first (sort descending by `createdAt`); each `<li>` shows name, `formatAmount(amount)`, category, and a `<button class="delete-btn" data-id="...">` delete control; show empty-state message when array is empty
    - `renderBalance(total)`: update `#balance-amount` with `formatAmount(total)`
    - `renderErrors(errors)`: inject error text into the matching `.field-error` spans; call `clearErrors()` first
    - `clearErrors()`: empty all `.field-error` spans
    - `resetForm()`: set name and amount inputs to `""`, category select to `""` (the "-- Select --" option)
    - `showStorageWarning(message)`: set text of `#storage-warning` and remove the `hidden` attribute
    - _Requirements: 1.6, 2.1, 2.3, 2.4, 3.1, 5.3_

  - [ ]* 9.2 Write property test for transaction rendering contains all required fields (Property 7)
    - **Property 7: Transaction rendering contains all required fields**
    - Use fast-check: generate random Transaction objects; call `renderTransactionList([tx])`; assert the resulting DOM contains the transaction's `name`, formatted `amount`, and `category`
    - **Validates: Requirements 2.1**

  - [ ]* 9.3 Write property test for loaded transactions are sorted newest-first (Property 8)
    - **Property 8: Loaded transactions are sorted newest-first**
    - Use fast-check: generate transaction arrays with distinct `createdAt` values; call `renderTransactionList(transactions)`; assert the rendered order has each item's `createdAt` ≥ the next item's `createdAt`
    - **Validates: Requirements 2.3**

  - [x] 9.4 Wire form submit event
    - Attach a `submit` listener to `#transaction-form`; call `validate()`, show errors if invalid; on valid input create a Transaction object (use `crypto.randomUUID()` or the timestamp+random fallback for `id`, `Date.now()` for `createdAt`), call `save()`, handle storage failure by showing banner and not updating UI; on success call `renderTransactionList`, `renderBalance`, `ChartManager.update`, then `resetForm`
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6_

  - [x] 9.5 Wire delete button event (delegated listener)
    - Attach a delegated `click` listener to `#transaction-list`; on click of a `.delete-btn`, retrieve the `data-id`, filter the transaction out of the in-memory array, call `save()`, then call `renderTransactionList`, `renderBalance`, and `ChartManager.update`
    - _Requirements: 2.5_

  - [ ]* 9.6 Write property test for deleting a transaction removes exactly that entry (Property 9)
    - **Property 9: Deleting a transaction removes exactly that entry**
    - Use fast-check: generate random non-empty transaction arrays, pick a random `id` to delete; apply the delete logic; assert the result has one fewer element, no entry with that `id`, and all other entries unchanged
    - **Validates: Requirements 2.5**

- [x] 10. Implement app initialization (DOMContentLoaded sequence)
  - Attach a `DOMContentLoaded` listener on `window`; call `TransactionStore.load()`; on failure show `#storage-warning` and initialize with `[]`; on success extract the transactions array; call `BalanceCalculator.computeTotal`, `renderBalance`, `renderTransactionList`, and `ChartManager.init` with the loaded data
  - _Requirements: 2.3, 2.6, 3.4, 5.1, 5.3_

- [x] 11. Final checkpoint — full integration smoke test
  - Ensure all tests pass, ask the user if questions arise.
  - Open `index.html` in Chrome and Firefox; confirm: transactions can be added, balance updates, chart renders and updates, delete works, data persists on reload, and error messages appear for invalid input

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- All code goes in exactly three files: `index.html`, `css/style.css`, `js/app.js`
- Chart.js must be loaded from CDN only — no local copy
- Property tests use **fast-check**; tag each test file with `// Feature: expense-budget-visualizer, Property N: <title>`
- Run property tests with `vitest --run` (single execution, no watch mode)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.4"] },
    { "id": 4, "tasks": ["3.5", "4.1"] },
    { "id": 5, "tasks": ["4.2", "4.3", "4.4"] },
    { "id": 6, "tasks": ["5"] },
    { "id": 7, "tasks": ["6.1", "6.2"] },
    { "id": 8, "tasks": ["6.3", "7.1"] },
    { "id": 9, "tasks": ["7.2", "7.3"] },
    { "id": 10, "tasks": ["8.1"] },
    { "id": 11, "tasks": ["8.2", "9.1"] },
    { "id": 12, "tasks": ["9.2", "9.3", "9.4", "9.5"] },
    { "id": 13, "tasks": ["9.6"] },
    { "id": 14, "tasks": ["10"] },
    { "id": 15, "tasks": ["11"] }
  ]
}
```
