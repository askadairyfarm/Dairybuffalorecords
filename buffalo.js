/**
 * ASKA DAIRY - BUSINESS LOGIC ENGINE
 * ----------------------------------
 * Manages Cloud Sync, Filtering, and Human-Readable Date Calculations.
 */

let allBuffaloes = [];      // From Master Registry
let trackedBuffaloes = [];  // From Active Records

// --- 1. CORE UTILITIES ---

/**
 * Advanced Date Calculation: Returns "Xy Xm Xd"
 */
const calculateTimeElapsed = (dateString) => {
    if (!dateString) return "N/A";

    const start = new Date(dateString);
    const end = new Date();

    if (start > end) return "Future Date";

    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();

    // Adjust for negative days by taking days from the previous month
    if (days < 0) {
        months--;
        const lastMonth = new Date(end.getFullYear(), end.getMonth(), 0);
        days += lastMonth.getDate();
    }

    // Adjust for negative months
    if (months < 0) {
        years--;
        months += 12;
    }

    let result = [];
    if (years > 0) result.push(`${years}y`);
    if (months > 0) result.push(`${months}m`);
    if (days > 0 || result.length === 0) result.push(`${days}d`);

    return result.join(" ");
};

/**
 * Professional Popup (Toast) System
 */
function showToast(message, type = "success") {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 15px 25px;
        background: ${type === "success" ? "#10b981" : "#ef4444"};
        color: white; border-radius: 8px; font-weight: 600;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15); z-index: 10000;
        transition: 0.3s ease;
    `;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = "0";
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// --- 2. DATA SYNCHRONIZATION ---

function loadRegistry() {
    const regColl = window.dbFunctions.collection(window.db, "buffalo_registry");
    window.dbFunctions.onSnapshot(regColl, (snapshot) => {
        const select = document.getElementById('newName');
        allBuffaloes = [];
        if(!select) return;

        select.innerHTML = '<option value="">-- Choose Buffalo --</option>';
        snapshot.forEach(doc => {
            const data = doc.data();
            allBuffaloes.push(data);
            let opt = document.createElement('option');
            opt.value = data.name;
            opt.innerText = data.name;
            select.appendChild(opt);
        });
        updatePendingTable();
    });
}

function initApp() {
    const dairyColl = window.dbFunctions.collection(window.db, "buffalo_records");
    const q = window.dbFunctions.query(dairyColl, window.dbFunctions.orderBy("timestamp", "desc"));

    window.dbFunctions.onSnapshot(q, (snapshot) => {
        const body = document.getElementById('tableBody');
        body.innerHTML = "";
        trackedBuffaloes = [];

        snapshot.forEach((doc) => {
            const data = doc.data();
            const id = doc.id;
            trackedBuffaloes.push(data.name);
            
            const row = document.createElement('tr');
            row.setAttribute('data-id', id);
            row.innerHTML = `
                <td><strong>${data.name}</strong></td>
                <td><input type="date" value="${data.insDate}" readonly class="inline-edit"></td>
                <td><input type="date" value="${data.birthDate}" readonly class="inline-edit"></td>
                <td><span class="days-pill">${calculateTimeElapsed(data.insDate)}</span></td>
                <td>${data.insurance}</td>
                <td>
                    <span class="status-badge ${data.success ? 'success' : 'pending'}">${data.success ? 'Successful' : 'Pending'}</span>
                    <input type="checkbox" class="edit-checkbox" style="display:none" ${data.success ? 'checked' : ''}>
                </td>
                <td>
                    <button class="btn-edit" onclick="toggleEdit(this, '${id}')">Edit</button>
                    <button class="btn-delete" onclick="confirmDelete('${id}', '${data.name}')">Delete</button>
                </td>`;
            body.appendChild(row);
        });
        updatePendingTable();
    });
}

// --- 3. PENDING FILTER ---

function updatePendingTable() {
    const pendingBody = document.getElementById('pendingBody');
    if (!pendingBody) return;
    pendingBody.innerHTML = "";

    const pendingList = allBuffaloes.filter(b => !trackedBuffaloes.includes(b.name));
    pendingList.forEach(animal => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${animal.name}</td>
            <td>${animal.insurance}</td>
            <td><span class="status-badge pending">Pending</span></td>
            <td><button class="btn-edit" onclick="startTracking('${animal.name}')">Add Record</button></td>
        `;
        pendingBody.appendChild(row);
    });
}

// --- 4. ACTION HANDLERS ---

window.autoPopulateInsurance = () => {
    const selected = document.getElementById('newName').value;
    const match = allBuffaloes.find(b => b.name === selected);
    document.getElementById('newInsurance').value = match ? match.insurance : "";
};

window.startTracking = (name) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.getElementById('newName').value = name;
    autoPopulateInsurance();
};

async function addRow() {
    const name = document.getElementById('newName').value;
    if (!name) return showToast("Select a Buffalo!", "error");

    try {
        await window.dbFunctions.addDoc(window.dbFunctions.collection(window.db, "buffalo_records"), {
            name,
            insurance: document.getElementById('newInsurance').value,
            insDate: document.getElementById('newInsemination').value,
            birthDate: document.getElementById('newBirth').value,
            success: document.getElementById('newSuccess').checked,
            timestamp: Date.now()
        });
        showToast("✅ Record saved!");
    } catch (e) { showToast("Save failed", "error"); }
}

async function toggleEdit(btn, id) {
    const row = btn.parentElement.parentElement;
    const inputs = row.querySelectorAll('.inline-edit');
    const checkbox = row.querySelector('.edit-checkbox');

    if (btn.innerText === "Edit") {
        inputs.forEach(i => i.removeAttribute('readonly'));
        checkbox.style.display = "inline";
        btn.innerText = "Save";
    } else {
        try {
            await window.dbFunctions.updateDoc(window.dbFunctions.doc(window.db, "buffalo_records", id), {
                insDate: inputs[0].value,
                birthDate: inputs[1].value,
                success: checkbox.checked
            });
            showToast("✨ Updated!");
            btn.innerText = "Edit";
        } catch (e) { showToast("Update failed", "error"); }
    }
}

async function confirmDelete(id, name) {
    if (confirm(`Delete record for ${name}?`)) {
        try {
            await window.dbFunctions.deleteDoc(window.dbFunctions.doc(window.db, "buffalo_records", id));
            showToast("🗑️ Deleted");
        } catch (e) { showToast("Delete failed", "error"); }
    }
}

loadRegistry();
initApp();