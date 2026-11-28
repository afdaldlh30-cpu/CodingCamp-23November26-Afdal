# Requirements Document

## Introduction

The Expense and Budget Visualizer is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It allows users to log personal transactions by name, amount, and category, then visualize their spending distribution through an auto-updating pie chart. All data persists in the browser's Local Storage with no backend required. The app can run as a standalone web page or browser extension.

## Glossary

- **App**: The Expense and Budget Visualizer web application.
- **Transaction**: A single expense entry consisting of a name, a numeric amount, and a category.
- **Category**: One of three fixed spending labels — Food, Transport, or Fun — assigned to each transaction.
- **Transaction_List**: The scrollable UI panel that displays all saved transactions.
- **Balance_Display**: The UI element at the top of the App that shows the running total of all transaction amounts.
- **Input_Form**: The HTML form used to enter a new transaction's name, amount, and category.
- **Chart**: The pie chart that visualizes spending distribution across categories.
- **Local_Storage**: The browser's Web Storage API used for client-side data persistence.
- **Validator**: The client-side logic responsible for checking that all required form fields are filled before submission.

---

## Requirements

### Requirement 1: Transaction Input

**User Story:** As a user, I want to enter a transaction with a name, amount, and category so that I can record my expenses.

#### Acceptance Criteria

1. THE Input_Form SHALL provide a text field for the item name accepting 1–100 characters, a numeric field for the amount accepting values between 0.01 and 999999.99 with up to two decimal places, and a dropdown selector containing exactly the options Food, Transport, and Fun.
2. WHEN the user submits the Input_Form with all fields filled, THE App SHALL add the transaction to the Transaction_List and persist it to Local_Storage.
3. IF Local_Storage is unavailable when the user submits the Input_Form, THEN THE App SHALL display an error message indicating the transaction could not be saved and SHALL NOT add the transaction to the Transaction_List.
4. WHEN the user submits the Input_Form with one or more fields empty or with an item name containing only whitespace, THE Validator SHALL display an inline error message indicating which fields are missing or invalid and SHALL NOT add the transaction.
5. IF the user enters an amount outside the range 0.01 to 999999.99 or with more than two decimal places, THEN THE Validator SHALL display an inline error message on the amount field and SHALL NOT add the transaction.
6. WHEN a transaction is successfully added, THE Input_Form SHALL reset the item name and amount fields to empty and reset the category dropdown to display no selection.

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see all my transactions in a scrollable list so that I can review what I have recorded.

#### Acceptance Criteria

1. THE Transaction_List SHALL display each transaction's item name (up to 100 characters), amount (formatted to 2 decimal places with currency symbol), and category.
2. WHILE the number of transactions exceeds the visible area, THE Transaction_List SHALL remain scrollable without affecting the layout of other UI elements.
3. WHEN the page loads, THE App SHALL read all transactions from Local_Storage and render them in the Transaction_List, with the most recently added transaction appearing first.
4. IF Local_Storage contains no transactions, THEN THE Transaction_List SHALL display a message indicating no transactions have been recorded.
5. WHEN the user clicks the delete control on a transaction, THE App SHALL remove that transaction from the Transaction_List and from Local_Storage without requiring a page reload.
6. IF Local_Storage is unavailable during page load, THEN THE App SHALL display an error message indicating transactions cannot be loaded.

---

### Requirement 3: Total Balance Display

**User Story:** As a user, I want to see my total spending at a glance so that I know how much I have spent overall.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the sum of all transaction amounts, rounded to 2 decimal places.
2. WHEN a transaction is added, THE Balance_Display SHALL update to reflect the new total without requiring a page reload.
3. WHEN a transaction is deleted, THE Balance_Display SHALL update to reflect the new total without requiring a page reload.
4. WHEN the page loads, THE Balance_Display SHALL initialize by reading all transactions persisted in Local_Storage and displaying their sum rounded to 2 decimal places.
5. IF Local_Storage contains no transactions, THEN THE Balance_Display SHALL display a total of 0.00.
6. IF a transaction amount is negative, THEN THE Balance_Display SHALL subtract that amount from the total, such that the displayed sum reflects the net balance across all transactions.

---

### Requirement 4: Spending Distribution Chart

**User Story:** As a user, I want a visual pie chart of my spending by category so that I can quickly understand where my money is going.

#### Acceptance Criteria

1. THE Chart SHALL render as a pie chart divided into segments representing the Food, Transport, and Fun categories.
2. THE Chart SHALL calculate each segment's size as the proportion of that category's total amount relative to the sum of all transactions across all three categories, and SHALL NOT render if the sum of all transactions is zero.
3. WHEN a transaction is added, THE Chart SHALL update to reflect the new category distribution within 1 second without requiring a page reload.
4. WHEN a transaction is deleted, THE Chart SHALL update to reflect the new category distribution within 1 second without requiring a page reload.
5. WHILE no transactions exist, THE Chart SHALL display a visible text label indicating no spending data is available, in place of the chart segments.
6. THE Chart SHALL be rendered using Chart.js loaded from a CDN, requiring no additional build step or local dependency.
7. IF a category has a total amount of zero, THEN THE Chart SHALL omit that category's segment from the rendered pie chart.

---

### Requirement 5: Data Persistence

**User Story:** As a user, I want my transactions to be saved between sessions so that I do not lose my data when I close the browser tab.

#### Acceptance Criteria

1. WHEN the App loads, THE App SHALL read all previously saved transactions from Local_Storage and restore the Transaction_List, Balance_Display, and Chart using each transaction's description, amount, and type as recorded at last use.
2. WHEN a transaction is added or deleted, THE App SHALL write the updated transaction list to Local_Storage before updating the UI.
3. IF Local_Storage is unavailable or returns a parse error, THEN THE App SHALL initialize with an empty transaction list and display a warning message in the UI that does not block user interaction or require dismissal before the App can be used.
4. IF a Local_Storage write operation fails due to storage quota being exceeded or any write error, THEN THE App SHALL retain the current UI state without data loss and display a warning message indicating that the transaction could not be saved.

---

### Requirement 6: File Structure and Code Quality

**User Story:** As a developer, I want the project organized with a single CSS file and a single JavaScript file so that the codebase stays clean and easy to maintain.

#### Acceptance Criteria

1. THE App SHALL load exactly one CSS file located at `css/style.css`.
2. THE App SHALL load exactly one JavaScript file located at `js/app.js`.
3. THE App SHALL require no build tools, package managers, or server processes to run — opening `index.html` in a modern browser SHALL be sufficient.
4. WHERE the App is opened in Chrome, Firefox, Edge, or Safari, THE App SHALL satisfy all acceptance criteria defined in Requirements 1 through 5 without applying browser-specific conditional code paths.

---

### Requirement 7: Performance and Visual Design

**User Story:** As a user, I want the app to feel fast and look clean so that using it is effortless.

#### Acceptance Criteria

1. WHEN the page is loaded over a local file path, THE App SHALL render the full initial UI within 2 seconds on a machine with at least a dual-core 1.6 GHz processor and 4 GB of RAM running a current release of Chrome, Firefox, Edge, or Safari.
2. WHEN the user adds or deletes a transaction, THE App SHALL reflect the change in the Balance_Display, Transaction_List, and Chart within 100 milliseconds.
3. THE App SHALL position the Balance_Display above both the Transaction_List and the Chart in the vertical document flow, such that no part of the Transaction_List or Chart appears at a higher vertical position than the bottom edge of the Balance_Display.
4. THE App SHALL use a minimum font size of 14px for all body text and labels.
