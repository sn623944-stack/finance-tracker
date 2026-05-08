// Constants & state
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investments', 'Business', 'Gifts', 'Other Income'];
const EXPENSE_CATEGORIES = ['Food & Dining', 'Transportation', 'Housing', 'Utilities', 'Entertainment', 'Shopping', 'Other Expense'];

let transactions = [];
let currentType = 'expense';
let myChart = null;

// Initial setup
document.addEventListener('DOMContentLoaded', () => {
    // Set default date picker to today
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    setType('expense');
    fetchTransactions();

    // Attach form submit
    document.getElementById('transactionForm').addEventListener('submit', handleFormSubmit);
});

// Set transaction type (Income / Expense)
function setType(type) {
    currentType = type;
    const btnExpense = document.getElementById('typeExpense');
    const btnIncome = document.getElementById('typeIncome');
    const catSelect = document.getElementById('category');

    if (type === 'expense') {
        btnExpense.classList.add('active');
        btnIncome.classList.remove('active');
        populateSelect(catSelect, EXPENSE_CATEGORIES);
    } else {
        btnIncome.classList.add('active');
        btnExpense.classList.remove('active');
        populateSelect(catSelect, INCOME_CATEGORIES);
    }
}

function populateSelect(selectElement, items) {
    selectElement.innerHTML = '';
    items.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item;
        opt.textContent = item;
        selectElement.appendChild(opt);
    });
}

// REST API calls
async function fetchTransactions() {
    try {
        const res = await fetch('/api/transactions');
        transactions = await res.json();
        updateDashboard();
    } catch (err) {
        console.error("Error loading transactions", err);
    }
}

async function handleFormSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('txId').value;
    const amount = document.getElementById('amount').value;
    const date = document.getElementById('date').value;
    const category = document.getElementById('category').value;
    const description = document.getElementById('description').value;

    const data = { type: currentType, amount, date, category, description };

    try {
        if (id) {
            // Edit mode
            await fetch(`/api/transactions/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
        } else {
            // New entry
            await fetch('/api/transactions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
        }
        resetForm();
        fetchTransactions();
    } catch (err) {
        console.error("Error saving transaction", err);
    }
}

async function deleteTransaction(id) {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    try {
        await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
        fetchTransactions();
    } catch (err) {
        console.error("Error deleting", err);
    }
}

async function confirmReset() {
    if (!confirm('This will wipe out all your transactions. Continue?')) return;
    try {
        await fetch('/api/transactions/reset', { method: 'POST' });
        fetchTransactions();
    } catch (err) {
        console.error("Reset failed", err);
    }
}

// Edit handler
function editTransaction(id) {
    const tx = transactions.find(t => t.id === id);
    if (!tx) return;

    document.getElementById('formTitle').textContent = "Edit Transaction";
    document.getElementById('txId').value = tx.id;
    document.getElementById('amount').value = tx.amount;
    document.getElementById('date').value = tx.date;
    document.getElementById('description').value = tx.description;
    
    setType(tx.type);
    document.getElementById('category').value = tx.category;

    document.getElementById('cancelBtn').classList.remove('hidden');
    document.getElementById('submitBtn').textContent = "Update Transaction";
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetForm() {
    document.getElementById('formTitle').textContent = "Add Transaction";
    document.getElementById('txId').value = '';
    document.getElementById('amount').value = '';
    document.getElementById('description').value = '';
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    document.getElementById('cancelBtn').classList.add('hidden');
    document.getElementById('submitBtn').textContent = "Add Transaction";
    setType('expense');
}

// UI Computation & Rendering
function updateDashboard() {
    let income = 0;
    let expense = 0;

    transactions.forEach(t => {
        if (t.type === 'income') income += t.amount;
        else expense += t.amount;
    });

    const balance = income - expense;

    // Format fields
    document.getElementById('totalBalance').textContent = formatCurrency(balance);
    document.getElementById('totalIncome').textContent = formatCurrency(income);
    document.getElementById('totalExpense').textContent = formatCurrency(expense);

    renderList();
    renderChart();
}

function renderList() {
    const container = document.getElementById('transactionsList');
    const search = document.getElementById('searchBar').value.toLowerCase();
    const filter = document.getElementById('filterType').value;

    container.innerHTML = '';

    const filtered = transactions.filter(t => {
        const matchesSearch = t.description.toLowerCase().includes(search) || t.category.toLowerCase().includes(search);
        const matchesFilter = filter === 'all' || t.type === filter;
        return matchesSearch && matchesFilter;
    });

    if (filtered.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding: 2rem; color: #94a3b8;">No records found</div>';
        return;
    }

    filtered.forEach(t => {
        const item = document.createElement('div');
        item.className = 'tx-item';
        item.innerHTML = `
            <div class="tx-info">
                <span class="tx-desc">${t.description || t.category}</span>
                <div class="tx-meta">
                    <span class="tx-badge">${t.category}</span>
                    <span>${t.date}</span>
                </div>
            </div>
            <div style="display: flex; align-items: center; gap: 12px;">
                <span class="tx-amount ${t.type === 'income' ? 'amount-income' : 'amount-expense'}">
                    ${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
                </span>
                <div class="tx-actions">
                    <button class="action-btn action-edit" onclick="editTransaction('${t.id}')">✏️</button>
                    <button class="action-btn action-delete" onclick="deleteTransaction('${t.id}')">🗑️</button>
                </div>
            </div>
        `;
        container.appendChild(item);
    });
}

// Chart.js Graph logic
function renderChart() {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    
    // Group totals by category
    const categoriesMap = {};
    transactions.forEach(t => {
        categoriesMap[t.category] = (categoriesMap[t.category] || 0) + t.amount;
    });

    const labels = Object.keys(categoriesMap);
    const data = Object.values(categoriesMap);

    if (myChart) {
        myChart.destroy();
    }

    if (labels.length === 0) return;

    myChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: [
                    '#6366f1', '#10b981', '#ef4444', '#f59e0b', '#ec4899', '#3b82f6', '#14b8a6'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            }
        }
    });
}

function formatCurrency(val) {
    return '$' + parseFloat(val).toFixed(2);
}