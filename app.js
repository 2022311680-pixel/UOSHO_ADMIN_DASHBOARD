import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  query,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

// CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyBl6CcbrqhXdCNh8i6GJUtwo_0TTBiIQY4",
  authDomain: "pampsubmimonitoringapp.firebaseapp.com",
  projectId: "pampsubmimonitoringapp",
  storageBucket: "pampsubmimonitoringapp.appspot.com",
  messagingSenderId: "167997841246",
  appId: "1:167997841246:web:daccc58fae04ff609379cf",
  measurementId: "G-3EKN8EF703"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ELEMENTS
const loginScreen = document.getElementById("loginScreen");
const dashboard = document.getElementById("dashboard");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const userTable = document.getElementById("userTable");

// LOGIN BUTTON LOGIC
loginBtn.addEventListener("click", async () => {
  const email = document.getElementById("adminEmail").value;
  const password = document.getElementById("adminPass").value;

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;

    const docRef = doc(db, "users", uid);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      alert("Access denied: No role found for this user.");
      await signOut(auth);
      return;
    }

    const role = docSnap.data().role;
    if (role !== "admin") {
      alert("Access denied: Admins only.");
      await signOut(auth);
      return;
    }

    showDashboard();

  } catch (err) {
    alert("Login failed: " + err.message);
  }
});

// AUTO AUTH CHECK ON PAGE LOAD
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    showLogin();
    return;
  }

  const docRef = doc(db, "users", user.uid);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists() || docSnap.data().role !== "admin") {
    await signOut(auth);
    showLogin();
    return;
  }

  showDashboard();
});

// LOGOUT
logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
  showLogin();
});

function showLogin() {
  loginScreen.style.display = "block";
  dashboard.style.display = "none";
}

function showDashboard() {
  loginScreen.style.display = "none";
  dashboard.style.display = "flex";
  loadUsers();
  loadManagedUsers();
}


// BMI STATUS
function computeStatus(bmi) {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obese";
}

// LOAD EMPLOYEES + BMI
async function loadUsers() {
  userTable.innerHTML = "";

  let total = 0, underweight = 0, normal = 0, overweight = 0, obese = 0;

  const snapshot = await getDocs(collection(db, "users"));
  for (const docSnap of snapshot.docs) {
    const d = docSnap.data();
    if (!d.showInAdmin) continue;

    let latestBmiVal = null;
    try {
      const recSnap = await getDocs(
        query(
          collection(db, "users", docSnap.id, "bmi_records"),
          orderBy("timestamp", "desc"),
          limit(1)
        )
      );
      if (!recSnap.empty) {
        const rec = recSnap.docs[0].data();
        if (rec.bmi !== undefined) latestBmiVal = rec.bmi;
      }
    } catch (err) {
      console.warn("BMI fetch error:", err);
    }

    const status = (latestBmiVal !== null) ? computeStatus(latestBmiVal) : (d.status || "-");
    const displayBmi = (latestBmiVal !== null) ? latestBmiVal.toFixed(2) : (d.bmi?.toFixed(2) || "-");
    const lastUpdate = d.lastUpdate ? new Date(d.lastUpdate.toDate()).toLocaleString() : "-";

    total++;
    switch (status) {
      case "Underweight": underweight++; break;
      case "Normal": normal++; break;
      case "Overweight": overweight++; break;
      case "Obese": obese++; break;
    }

    userTable.innerHTML += `
      <tr>
        <td>${d.name || "-"}</td>
        <td>${d.department || "-"}</td>
        <td>${d.position || "-"}</td>
        <td>${displayBmi}</td>
        <td>${status}</td>
        <td>${lastUpdate}</td>
        <td>
          <button onclick="goToHistory('${docSnap.id}')">History</button>
          <button onclick="deleteEmployee('${docSnap.id}')">Delete</button>
        </td>
      </tr>
    `;
  }

  document.getElementById("cardTotal").textContent = total;
  document.getElementById("cardUnderweight").textContent = underweight;
  document.getElementById("cardNormal").textContent = normal;
  document.getElementById("cardOverweight").textContent = overweight;
  document.getElementById("cardObese").textContent = obese;

  updateChart(underweight, normal, overweight, obese);
  populateDepartments();
}

window.deleteEmployee = async function(uid) {
  if (!confirm("Delete employee?")) return;
  await deleteDoc(doc(db, "users", uid));
  loadUsers();
};

window.goToHistory = function(uid) {
  alert("Redirect to history for user ID: " + uid); // Or real redirect
};

// ==============================
// 🔧 USER MANAGEMENT (Admins)
const addUserBtn = document.getElementById("addUserBtn");

addUserBtn.addEventListener("click", () => {
  document.getElementById("userModal").style.display = "flex";
});

window.closeModal = function () {
  document.getElementById("userModal").style.display = "none";
  document.getElementById("usernameInput").value = "";
  document.getElementById("emailInput").value = "";
  document.getElementById("roleInput").value = "";
};

window.saveUser = async function () {
  const username = document.getElementById("usernameInput").value.trim();
  const email = document.getElementById("emailInput").value.trim();
  const role = document.getElementById("roleInput").value;

  if (!username || !email || !role) {
    alert("Fill in all fields.");
    return;
  }

  try {
    await addDoc(collection(db, "managed_users"), {
      username,
      email,
      role,
      createdAt: new Date()
    });
    closeModal();
    loadManagedUsers();
  } catch (err) {
    alert("Failed to save user: " + err.message);
  }
};

async function loadManagedUsers() {
  const tbody = document.getElementById("userManagementTable");
  tbody.innerHTML = "";

  const snapshot = await getDocs(collection(db, "managed_users"));
  snapshot.forEach(docSnap => {
    const u = docSnap.data();
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${u.username}</td>
      <td>${u.email}</td>
      <td>${u.role}</td>
      <td><button onclick="deleteManagedUser('${docSnap.id}')">Delete</button></td>
    `;
    tbody.appendChild(row);
  });
}

window.deleteManagedUser = async function (id) {
  if (!confirm("Delete this user?")) return;
  await deleteDoc(doc(db, "managed_users", id));
  loadManagedUsers();
};

// ==============================
// Chart Rendering
function updateChart(underweight, normal, overweight, obese) {
  const ctx = document.getElementById('bmiChart').getContext('2d');
  if (window.myChart) window.myChart.destroy();

  window.myChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Underweight','Normal','Overweight','Obese'],
      datasets: [{
        label: 'Employee Count',
        data: [underweight, normal, overweight, obese],
        backgroundColor: ['#fbbf24','#10b981','#3b82f6','#8b5cf6']
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } }
      }
    }
  });
}

// Populate Department Filter
window.populateDepartments = function () {
  const deptSet = new Set();
  document.querySelectorAll("#userTable tr td:nth-child(2)").forEach(td => {
    const dept = td.textContent.trim();
    if (dept) deptSet.add(dept);
  });

  const select = document.getElementById("deptFilter");
  select.innerHTML = '<option value="">All Departments</option>';
  [...deptSet].sort().forEach(dept => {
    const opt = document.createElement("option");
    opt.value = dept;
    opt.textContent = dept;
    select.appendChild(opt);
  });
};

// Filter Table
document.getElementById("searchInput").addEventListener("input", filterTable);
document.getElementById("statusFilter").addEventListener("input", filterTable);
document.getElementById("deptFilter").addEventListener("input", filterTable);

function filterTable() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const status = document.getElementById("statusFilter").value;
  const dept = document.getElementById("deptFilter").value;

  document.querySelectorAll("#userTable tr").forEach(row => {
    const cells = row.querySelectorAll("td");
    const match = row.innerText.toLowerCase().includes(search) &&
      (!status || cells[4].innerText === status) &&
      (!dept || cells[1].innerText === dept);
    row.style.display = match ? "" : "none";
  });
}
