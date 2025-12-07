import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import {
  getFirestore,
  doc,
  collection,
  getDocs,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBl6CcbrqhXdCNh8i6GJUtwo_0TTBiIQY4",
  authDomain: "pampsubmimonitoringapp.firebaseapp.com",
  projectId: "pampsubmimonitoringapp",
  storageBucket: "pampsubmimonitoringapp.appspot.com",
  messagingSenderId: "167997841246",
  appId: "1:167997841246:web:daccc58fae04ff609379cf"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const urlParams = new URLSearchParams(window.location.search);
const uid = urlParams.get("uid");
const name = decodeURIComponent(urlParams.get("name") || "");

const tbody = document.querySelector("tbody");
const title = document.getElementById("title");
const btnBack = document.getElementById("btnBack");
const btnExport = document.getElementById("exportBtn");

title.textContent = `${name}'s BMI History`;

btnBack.addEventListener("click", () => {
  window.location.href = "index.html";
});

btnExport.addEventListener("click", exportPDF);

function statusText(bmi) {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obese";
}

async function loadHistory() {
  const q = query(
    collection(db, "users", uid, "bmi_records"),
    orderBy("timestamp", "desc")
  );
  const snap = await getDocs(q);

  snap.forEach((doc) => {
    const data = doc.data();
    const date = data.timestamp?.toDate().toLocaleString() || "N/A";
    const bmi = data.bmi?.toFixed(2) || "N/A";
    const weight = data.weightKg || "N/A";
    const height = data.heightM?.toFixed(2) || "N/A";
    const status = statusText(data.bmi);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${date}</td>
      <td>${weight}</td>
      <td>${height}</td>
      <td>${bmi}</td>
      <td>${status}</td>
    `;
    tbody.appendChild(tr);
  });
}

async function exportPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const rows = [];

  document.querySelectorAll("tbody tr").forEach((tr) => {
    const cells = [...tr.children].map(td => td.textContent);
    rows.push(cells);
  });

  doc.setFontSize(16);
  doc.text(`${name}'s BMI History`, 14, 20);

  doc.autoTable({
    startY: 30,
    head: [["Date", "Weight", "Height", "BMI", "Status"]],
    body: rows,
    theme: 'grid',
    styles: { fontSize: 10 },
    headStyles: {
      fillColor: [41, 128, 185],
      textColor: 255,
    },
    alternateRowStyles: { fillColor: [240, 240, 240] },
  });

  doc.save(`${name}_BMI_History.pdf`);
}

loadHistory();
