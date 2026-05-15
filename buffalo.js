/**
 * ASKA DAIRY - BUSINESS LOGIC ENGINE
 * ----------------------------------
 * Manages Cloud Sync, Filtering, and Date Calculations.
 */

let allBuffaloes = [];      // From Master Registry
let trackedBuffaloes = [];  // From Active Records

// --- 1. CORE UTILITIES ---

const calculateDays = (date) => {
    if (!date) return "N/A";
    const diff = new Date() - new Date(date);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    return days >= 0 ? `${days} Days` : "Future Date";
};

// --- 2. DATA SYNCHRONIZATION ---

/**
 * Fetches all buffaloes from the Master Registry.
 * Updates the dropdown and refreshes the Pending List.
 */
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

/**
 * Listens to active records in the Cloud.
 * Updates the main table and triggers the Pending List filter.
 */
function initApp() {
    const dairyColl = window.dbFunctions.collection(window.db, "buffalo_records");
    const q = window.dbFunctions.query(dairyColl, window.dbFunctions.orderBy("timestamp", "desc"));

    window.dbFunctions.onSnapshot(q, (snapshot) => {
        const body = document.getElementById('tableBody');
        body.innerHTML = "";
        trackedBuffaloes = []; // Clear for fresh comparison

        snapshot.forEach((doc) => {
            const data = doc.data();
            trackedBuffaloes.push(data.name); // Track this buffalo
            
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>${data.name}</strong></td>
                <td><input type="date" value="${data.insDate}" readonly></td>
                <td><input type="date" value="${data.birthDate}" readonly></td>
                <td><span class="days-pill">${calculateDays(data.insDate)}</span></td>
                <td>${data.insurance}</td>
                <td><span class="status-badge ${data.success ? 'success' : 'pending'}">${data.success ? 'Successful' : 'Pending'}</span></td>
                <td>
                    <button class="btn-edit" onclick="toggleEdit(this, '${doc.id}')">Edit</button>
                    <button class="btn-delete" onclick="confirmDelete('${doc.id}', '${data.name}')">Delete</button>
                </td>`;
            body.appendChild(row);
        });
        updatePendingTable();
    });
}

// --- 3. THE PENDING FILTER ---

/**
 * Compares Registry vs Tracked Records.
 * If animal is NOT in Records, it shows here.
 */
function updatePendingTable() {
    const pendingBody = document.getElementById('pendingBody');
    if (!pendingBody) return;
    pendingBody.innerHTML = "";

    // Show only buffaloes that have NO active record
    const pendingList = allBuffaloes.filter(b => !trackedBuffaloes.includes(b.name));

    pendingList.forEach(animal => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${animal.name}</td>
            <td>${animal.insurance}</td>
            <td><span class="status-badge" style="background:#fee2e2; color:#991b1b;">Waiting for Insemination</span></td>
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
    if (!name) return alert("Select a Buffalo!");

    try {
        await window.dbFunctions.addDoc(window.dbFunctions.collection(window.db, "buffalo_records"), {
            name,
            insurance: document.getElementById('newInsurance').value,
            insDate: document.getElementById('newInsemination').value,
            birthDate: document.getElementById('newBirth').value,
            success: document.getElementById('newSuccess').checked,
            timestamp: Date.now()
        });
    } catch (e) { alert("Write Error: Check Firebase Permissions"); }
}

async function confirmDelete(id, name) {
    if (confirm(`Delete record for ${name}?`)) {
        await window.dbFunctions.deleteDoc(window.dbFunctions.doc(window.db, "buffalo_records", id));
    }
}

// Global Initialization
loadRegistry();
initApp();