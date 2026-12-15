
// =====================================
// PERSONAL FINANCE DASHBOARD
// =====================================

// 1. API settings
const API_BASE_URL = "http://127.0.0.1:8000";
const TRANSACTIONS_URL = `${API_BASE_URL}/api/transactions`;

const MONTHLY_BUDGET = 60000;

// 2. Get HTML elements
const openModalButton = document.getElementById("openModal");
const closeModalButton = document.getElementById("closeModal");
const modal = document.getElementById("transactionModal");
const transactionForm = document.getElementById("transactionForm");
const transactionList = document.getElementById("transactionList");
const filterTransaction = document.getElementById("filterTransaction");

// 3. Store transactions received from the backend
let transactions = [];

// Show backend connection status
const apiStatus = document.createElement("p");
apiStatus.style.fontSize = "13px";
apiStatus.style.margin = "10px 0";

if (transactionList) {
    transactionList.parentElement.insertBefore(
        apiStatus,
        transactionList
    );
}

function setApiStatus(message, color = "green") {
    apiStatus.textContent = message;
    apiStatus.style.color = color;
}

// 4. Get today's date
function getTodayDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// 5. Format money in Indian Rupees
function formatMoney(amount) {
    return "₹" + Number(amount).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });
}

// 6. Common API request function
async function apiRequest(url, options = {}) {
    let response;

    try {
        response = await fetch(url, {
            ...options,
            headers: {
                ...(options.body
                    ? { "Content-Type": "application/json" }
                    : {}),
                ...options.headers
            }
        });
    } catch (error) {
        throw new Error(
            "Cannot connect to FastAPI. Please start the backend."
        );
    }

    const responseText = await response.text();

    let responseData = null;

    if (responseText) {
        try {
            responseData = JSON.parse(responseText);
        } catch {
            responseData = responseText;
        }
    }

    if (!response.ok) {
        const message =
            responseData?.detail || `Request failed: ${response.status}`;

        throw new Error(message);
    }

    return responseData;
}

// 7. Load transactions from SQLite through FastAPI
async function loadTransactions() {
    setApiStatus("Loading transactions...", "#666");

    try {
        const data = await apiRequest(TRANSACTIONS_URL);

        if (!Array.isArray(data)) {
            throw new Error("Unexpected transaction response.");
        }

        transactions = data.map(function (item) {
            return {
                ...item,
                id: Number(item.id),
                amount: Number(item.amount),
                date: String(item.date).slice(0, 10)
            };
        });

        updateDashboard();

        setApiStatus(
            "Connected successfully. Data loaded from SQLite."
        );

    } catch (error) {
        console.error("Loading error:", error);

        transactions = [];
        updateDashboard();

        setApiStatus(
            "Backend connection failed: " + error.message,
            "#e05252"
        );
    }
}

// 8. Calculate income or expenses
function calculateTotal(items, type) {
    let total = 0;

    items.forEach(function (transaction) {
        if (transaction.type === type) {
            total += Number(transaction.amount);
        }
    });

    return total;
}

// 9. Get current month's transactions
function getThisMonthTransactions() {
    const currentMonth = getTodayDate().substring(0, 7);

    return transactions.filter(function (transaction) {
        return transaction.date.substring(0, 7) === currentMonth;
    });
}

// 10. Update dashboard summary
function updateSummary() {
    const thisMonthTransactions = getThisMonthTransactions();

    const allIncome = calculateTotal(transactions, "income");
    const allExpenses = calculateTotal(transactions, "expense");

    const balance = allIncome - allExpenses;

    const monthlyIncome = calculateTotal(
        thisMonthTransactions, "income"
    );

    const monthlyExpenses = calculateTotal(
        thisMonthTransactions, "expense"
    );

    const monthlySavings = monthlyIncome - monthlyExpenses;

    document.getElementById("balanceValue").textContent =
        formatMoney(balance);

    document.getElementById("incomeValue").textContent =
        formatMoney(monthlyIncome);

    document.getElementById("expenseValue").textContent =
        formatMoney(monthlyExpenses);

    document.getElementById("savingsValue").textContent =
        formatMoney(monthlySavings);

    document.getElementById("balanceChange").textContent =
        "All-time balance";

    document.getElementById("incomeChange").textContent =
        "This month's income";

    document.getElementById("expenseChange").textContent =
        "This month's expenses";

    document.getElementById("savingsChange").textContent =
        "Income minus expenses";

    // Monthly budget calculation
    const budgetLeft = MONTHLY_BUDGET - monthlyExpenses;

    const budgetPercentage = Math.round(
        (monthlyExpenses / MONTHLY_BUDGET) * 100
    );

    const progressWidth = Math.min(
        Math.max(budgetPercentage, 0), 100
    );

    document.getElementById("budgetSpent").textContent =
        formatMoney(monthlyExpenses);

    document.getElementById("budgetLimit").textContent =
        formatMoney(MONTHLY_BUDGET);

    document.getElementById("budgetBar").style.width =
        progressWidth + "%";

    document.getElementById("budgetPercent").textContent =
        budgetPercentage + "% used";

    if (budgetLeft >= 0) {
        document.getElementById("budgetLeft").textContent =
            formatMoney(budgetLeft) + " left";

        document.getElementById("budgetBar").style.backgroundColor =
            "blue";
    } else {
        document.getElementById("budgetLeft").textContent =
            formatMoney(Math.abs(budgetLeft)) + " over budget";

        document.getElementById("budgetBar").style.backgroundColor =
            "#e05252";
    }

    // Category-wise expenses
    const categories = {
        Food: "foodSpent",
        Transport: "transportSpent",
        Entertainment: "entertainmentSpent"
    };

    for (const [category, elementId] of Object.entries(categories)) {
        const categoryExpenses = thisMonthTransactions.filter(
            function (transaction) {
                return transaction.type === "expense" &&
                    transaction.category === category;
            }
        );

        document.getElementById(elementId).textContent =
            formatMoney(calculateTotal(categoryExpenses, "expense"));
    }
}

// 11. Display transaction cards
function displayTransactions() {
    if (!transactionList) return;

    const selectedFilter = filterTransaction
        ? filterTransaction.value
        : "all";

    transactionList.replaceChildren();

    const visibleTransactions = transactions
        .filter(function (transaction) {
            return selectedFilter === "all" ||
                transaction.type === selectedFilter;
        })
        .sort(function (a, b) {
            return b.date.localeCompare(a.date) || b.id - a.id;
        });

    if (visibleTransactions.length === 0) {
        const message = document.createElement("p");

        message.className = "empty-message";
        message.textContent =
            "No transactions found. Add your first transaction.";

        transactionList.appendChild(message);
        return;
    }

    const categoryIcons = {
        Food: "fa-utensils",
        Shopping: "fa-bag-shopping",
        Transport: "fa-bus",
        Bills: "fa-file-invoice",
        Entertainment: "fa-film",
        Salary: "fa-money-bill",
        Other: "fa-wallet"
    };

    visibleTransactions.forEach(function (transaction) {
        const row = document.createElement("div");
        row.className = "transaction";

        const iconBox = document.createElement("div");
        iconBox.className = "transaction-icon";

        const icon = document.createElement("i");

        icon.className =
            "fa-solid " +
            (categoryIcons[transaction.category] || "fa-wallet");

        iconBox.appendChild(icon);

        const details = document.createElement("div");
        details.className = "transaction-name";

        const name = document.createElement("strong");
        name.textContent = transaction.name;

        const information = document.createElement("small");

        const readableDate = new Date(
            transaction.date + "T00:00:00"
        ).toLocaleDateString("en-IN");

        information.textContent =
            transaction.category + " • " + readableDate;

        details.append(name, information);

        const amount = document.createElement("strong");

        if (transaction.type === "income") {
            amount.className = "green";
            amount.textContent = "+" + formatMoney(transaction.amount);
        } else {
            amount.className = "red";
            amount.textContent = "-" + formatMoney(transaction.amount);
        }

        // Delete button
        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-button";
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", function () {
            deleteTransaction(transaction.id);
        });

        row.append(iconBox, details, amount, deleteButton);

        transactionList.appendChild(row);
    });
}

// 12. Update all dashboard information
function updateDashboard() {
    updateSummary();
    displayTransactions();
}

// 13. Open transaction popup
function openModal(event) {
    event.preventDefault();

    transactionForm.reset();

    document.getElementById("transactionDate").value =
        getTodayDate();

    modal.style.display = "flex";

    document.getElementById("transactionName").focus();
}

// 14. Close transaction popup
function closeModal() {
    modal.style.display = "none";
}

// 15. Add transaction through FastAPI POST
async function addTransaction(event) {
    event.preventDefault();

    const name = document.getElementById("transactionName")
        .value.trim();

    const amount = Number(
        document.getElementById("transactionAmount").value
    );

    const type = document.getElementById("transactionType").value;

    const category =
        document.getElementById("transactionCategory").value;

    const date =
        document.getElementById("transactionDate").value;

    if (!name || !Number.isFinite(amount) || amount <= 0 || !date) {
        alert("Please enter a valid name, amount and date.");
        return;
    }

    const newTransaction = {
        name: name,
        amount: amount,
        type: type,
        category: category,
        date: date
    };

    const saveButton = transactionForm.querySelector(
        'button[type="submit"]'
    );

    if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
    }

    try {
        await apiRequest(TRANSACTIONS_URL, {
            method: "POST",
            body: JSON.stringify(newTransaction)
        });

        await loadTransactions();

        closeModal();
        transactionForm.reset();

        setApiStatus("Transaction saved successfully in SQLite.");

    } catch (error) {
        console.error("Add transaction error:", error);

        alert("Could not save transaction: " + error.message);

    } finally {
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.textContent = "Save Transaction";
        }
    }
}

// 16. Delete transaction through FastAPI DELETE
async function deleteTransaction(transactionId) {
    const shouldDelete = confirm(
        "Do you want to delete this transaction?"
    );

    if (!shouldDelete) return;

    try {
        await apiRequest(
            `${TRANSACTIONS_URL}/${encodeURIComponent(transactionId)}`,
            {
                method: "DELETE"
            }
        );

        await loadTransactions();

        setApiStatus("Transaction deleted successfully.");

    } catch (error) {
        console.error("Delete transaction error:", error);

        alert("Could not delete transaction: " + error.message);
    }
}

// 17. Connect buttons and event listeners
openModalButton.addEventListener("click", openModal);

closeModalButton.addEventListener("click", closeModal);

transactionForm.addEventListener("submit", addTransaction);

filterTransaction.addEventListener("change", displayTransactions);

// Close popup on outside click
modal.addEventListener("click", function (event) {
    if (event.target === modal) {
        closeModal();
    }
});

// Close popup using Escape
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && modal.style.display === "flex") {
        closeModal();
    }
});

// Highlight sidebar menu
const menuLinks = document.querySelectorAll(".sidebar nav a");

menuLinks.forEach(function (link) {
    link.addEventListener("click", function () {
        menuLinks.forEach(function (otherLink) {
            otherLink.classList.remove("active");
        });

        link.classList.add("active");
    });
});

// 18. Load transactions when website opens
loadTransactions();
