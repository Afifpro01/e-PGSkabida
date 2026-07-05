const STORAGE_KEY = 'skabida-presensi-data';
const defaultState = {
  adminPassword: '12345',
  currentUser: null,
  teachers: [],
  records: [],
  reports: [],
  schedules: [] // Array of {id, guru, jam, mataPelajaran}
};

let state = loadState();

const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const roleSelect = document.getElementById('roleSelect');
const passwordLabel = document.getElementById('passwordLabel');
const passwordInput = document.getElementById('passwordInput');
const emailLabel = document.getElementById('emailLabel');
const emailInput = document.getElementById('emailInput');
const logoutBtn = document.getElementById('logoutBtn');
const exportBtn = document.getElementById('exportBtn');
const pdfBtn = document.getElementById('pdfBtn');
const welcomeName = document.getElementById('welcomeName');
const panelTitle = document.getElementById('panelTitle');
const panelHint = document.getElementById('panelHint');
const passwordForm = document.getElementById('passwordForm');
const reportList = document.getElementById('reportList');
const attendanceTableBody = document.querySelector('#attendanceTable tbody');
const filterDateInput = document.getElementById('filterDateInput');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const clearFilterBtn = document.getElementById('clearFilterBtn');
const teacherForm = document.getElementById('teacherForm');
const editTeacherForm = document.getElementById('editTeacherForm');
const teacherReport = document.getElementById('teacherReport');
const printReportBtn = document.getElementById('printReportBtn');
const editTeacherNameInput = document.getElementById('editTeacherNameInput');
const teacherSelect = document.getElementById('teacherSelect');
const editTeacherBtn = document.getElementById('editTeacherBtn');
const deleteTeacherBtn = document.getElementById('deleteTeacherBtn');
const backupBtn = document.getElementById('backupBtn');
const importBtn = document.getElementById('importBtn');
const importFileInput = document.getElementById('importFileInput');
const resetBtn = document.getElementById('resetBtn');
const summaryCards = document.getElementById('summaryCards');
const barcodeInputForm = document.getElementById('barcodeInputForm');
const barcodeInput = document.getElementById('barcodeInput');
const barcodeResult = document.getElementById('barcodeResult');
const resultText = document.getElementById('resultText');
const scheduleForm = document.getElementById('scheduleForm');
const scheduleGuruSelect = document.getElementById('scheduleGuruSelect');
const scheduleTimeInput = document.getElementById('scheduleTimeInput');
const scheduleSubjectInput = document.getElementById('scheduleSubjectInput');
const scheduleList = document.getElementById('scheduleList');
const barcodeGeneratorForm = document.getElementById('barcodeGeneratorForm');
const genScheduleSelect = document.getElementById('genScheduleSelect');
const barcodeOutput = document.getElementById('barcodeOutput');
const qrcodeContainer = document.getElementById('qrcodeContainer');
const barcodeText = document.getElementById('barcodeText');
const printBarcodeBtn = document.getElementById('printBarcodeBtn');
const startCameraBtn = document.getElementById('startCameraBtn');
const stopCameraBtn = document.getElementById('stopCameraBtn');
const toggleManualBtn = document.getElementById('toggleManualBtn');
const cameraContainer = document.getElementById('cameraContainer');
const qrReader = document.getElementById('qrReader');
const adminPanel = document.querySelector('.admin-panel');

let html5QrcodeScanner = null;

// -- Firebase optional sync (inisialisasi hanya jika window.FIREBASE_CONFIG diisi di index.html) --
let firebaseEnabled = false;
let firebaseApp = null;
let firestore = null;
let firebaseAuth = null;

function initFirebase() {
  try {
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.projectId) return;
    firebaseApp = firebase.initializeApp(cfg);
    firebaseAuth = firebase.auth();
    firestore = firebase.firestore();
    // enable offline persistence where supported
    try { firestore.enablePersistence(); } catch (e) { console.warn('Persistence not enabled', e); }
    firebaseEnabled = true;
    firebaseAuth.signInAnonymously().catch((e) => console.warn('Firebase auth failed', e));
    startFirestoreListener();
    console.log('Firebase initialized');
  } catch (err) {
    console.warn('Firebase init error', err);
  }
}

function sendRecordToCloud(record) {
  if (!firebaseEnabled || !firestore) return;
  try {
    const doc = {
      id: record.id,
      userId: (firebaseAuth && firebaseAuth.currentUser) ? firebaseAuth.currentUser.uid : null,
      tanggal: record.tanggal,
      jam: record.jam,
      namaGuru: record.namaGuru,
      mataPelajaran: record.mataPelajaran,
      status: record.status,
      catatan: record.catatan || ''
    };
    firestore.collection('presences').add(doc).catch((e) => console.warn('Failed to send presence', e));
  } catch (e) { console.warn(e); }
}

function startFirestoreListener() {
  if (!firebaseEnabled || !firestore) return;
  try {
    firestore.collection('presences').orderBy('jam', 'desc').limit(200).onSnapshot((snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data();
          // Jika admin, tambahkan ke daftar lokal bila belum ada
          if (state.currentUser?.role === 'admin') {
            const exists = state.records.find(r => String(r.id) === String(data.id));
            if (!exists) {
              const rec = {
                id: data.id || Date.now(),
                tanggal: data.tanggal || (data.createdAt && data.createdAt.toDate ? data.createdAt.toDate().toISOString().slice(0,10) : new Date().toISOString().slice(0,10)),
                jam: data.jam || '',
                namaGuru: data.namaGuru || '',
                mataPelajaran: data.mataPelajaran || '-',
                status: data.status || 'Hadir',
                catatan: data.catatan || ''
              };
              state.records.unshift(rec);
              saveState();
              render();
            }
          }
        }
      });
    });
  } catch (e) { console.warn('Listener error', e); }
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultState;

    const parsed = JSON.parse(saved);
    return {
      ...defaultState,
      ...parsed,
      adminPassword: typeof parsed.adminPassword === 'string'
        ? parsed.adminPassword
        : (Array.isArray(parsed.adminPasswords) && parsed.adminPasswords.length ? parsed.adminPasswords[0] : defaultState.adminPassword)
    };
  } catch (error) {
    console.error('Gagal memuat data', error);
    return defaultState;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  if (!state.currentUser) {
    loginSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
    updatePasswordVisibility();
    return;
  }

  loginSection.classList.add('hidden');
  dashboardSection.classList.remove('hidden');

  welcomeName.textContent = `${state.currentUser.name} (${state.currentUser.role === 'admin' ? 'Admin' : 'Guru'})`;
  panelTitle.textContent = state.currentUser.role === 'admin' ? 'Panel admin' : 'Panel guru';
  panelHint.textContent = state.currentUser.role === 'admin'
    ? 'Admin bisa mengatur jadwal dan merekam presensi.'
    : 'Guru dapat melaporkan keterlambatan ke admin.';

  adminPanel.classList.toggle('hidden', state.currentUser.role !== 'admin');
  passwordForm.classList.toggle('hidden', state.currentUser.role !== 'admin');
  scheduleForm.classList.toggle('hidden', state.currentUser.role !== 'admin');
  barcodeGeneratorForm.classList.toggle('hidden', state.currentUser.role !== 'admin');
  exportBtn.classList.toggle('hidden', state.currentUser.role !== 'admin');
  pdfBtn.classList.toggle('hidden', state.currentUser.role !== 'admin');
  printReportBtn.classList.toggle('hidden', state.currentUser.role !== 'admin');
  document.getElementById('adminSummarySection').classList.toggle('hidden', state.currentUser.role !== 'admin');
  document.getElementById('adminTeacherReportSection').classList.toggle('hidden', state.currentUser.role !== 'admin');
  document.getElementById('adminAttendanceSection').classList.toggle('hidden', state.currentUser.role !== 'admin');
  document.getElementById('adminReportsSection').classList.toggle('hidden', state.currentUser.role !== 'admin');
  document.getElementById('scanSection').classList.toggle('hidden', state.currentUser.role !== 'guru');
  exportBtn.disabled = state.currentUser.role !== 'admin';
  pdfBtn.disabled = state.currentUser.role !== 'admin';
  genScheduleSelect.disabled = state.currentUser.role !== 'admin';
  scheduleGuruSelect.disabled = state.currentUser.role !== 'admin';
  scheduleTimeInput.disabled = state.currentUser.role !== 'admin';
  scheduleSubjectInput.disabled = state.currentUser.role !== 'admin';

  renderTeacherOptions();
  renderSummary();
  renderTeacherReport();
  renderScheduleList();
  renderTable();
  renderReports();
}

function renderTeacherOptions() {
  teacherSelect.innerHTML = '';
  scheduleGuruSelect.innerHTML = '';
  genScheduleSelect.innerHTML = '';

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Pilih guru';
  teacherSelect.appendChild(placeholder);
  scheduleGuruSelect.appendChild(placeholder.cloneNode(true));

  state.teachers.forEach((teacher) => {
    const option = document.createElement('option');
    option.value = teacher;
    option.textContent = teacher;
    teacherSelect.appendChild(option.cloneNode(true));
    scheduleGuruSelect.appendChild(option.cloneNode(true));
  });

  const schedulePlaceholder = document.createElement('option');
  schedulePlaceholder.value = '';
  schedulePlaceholder.textContent = 'Pilih guru';
  genScheduleSelect.appendChild(schedulePlaceholder);

  state.teachers.forEach((teacher) => {
    const option = document.createElement('option');
    option.value = teacher;
    option.textContent = teacher;
    genScheduleSelect.appendChild(option);
  });
}

function renderScheduleList() {
  scheduleList.innerHTML = '';
  if (!state.schedules.length) {
    scheduleList.innerHTML = '<p>Tidak ada jadwal presensi.</p>';
    return;
  }

  state.schedules.forEach((schedule) => {
    const div = document.createElement('div');
    div.className = 'teacher-report-item';
    div.innerHTML = `
      <div>
        <strong>${schedule.guru}</strong><br />
        Jam: ${schedule.jam} | Mapel: ${schedule.mataPelajaran}
      </div>
      <button class="secondary-btn action-btn" data-action="delete-schedule" data-id="${schedule.id}">Hapus Jadwal</button>
    `;
    scheduleList.appendChild(div);
  });
}


function renderSummary() {
  const totalRecords = state.records.length;
  const hadirCount = state.records.filter((item) => item.status === 'Hadir').length;
  const terlambatCount = state.records.filter((item) => item.status === 'Terlambat' || item.status === 'Lapor Admin').length;
  const teacherCount = state.teachers.length;

  summaryCards.innerHTML = `
    <div class="summary-card">
      <span>Total data</span>
      <strong>${totalRecords}</strong>
    </div>
    <div class="summary-card">
      <span>Hadir</span>
      <strong>${hadirCount}</strong>
    </div>
    <div class="summary-card">
      <span>Terlambat / Lapor</span>
      <strong>${terlambatCount}</strong>
    </div>
    <div class="summary-card">
      <span>Guru tercatat</span>
      <strong>${teacherCount}</strong>
    </div>
  `;
}

function renderTeacherReport() {
  const reportByTeacher = state.teachers.map((teacher) => {
    const records = state.records.filter((item) => item.namaGuru === teacher);
    const hadir = records.filter((item) => item.status === 'Hadir').length;
    const terlambat = records.filter((item) => item.status === 'Terlambat' || item.status === 'Lapor Admin').length;
    return { teacher, hadir, terlambat, total: records.length };
  });

  teacherReport.innerHTML = reportByTeacher.map((item) => `
    <div class="teacher-report-item">
      <strong>${item.teacher}</strong>
      Total: ${item.total} | Hadir: ${item.hadir} | Terlambat/Lapor: ${item.terlambat}
    </div>
  `).join('');
}

function renderTable() {
  attendanceTableBody.innerHTML = '';

  const filteredRecords = state.records.filter((record) => {
    const matchesDate = !filterDateInput.value || record.tanggal === filterDateInput.value;
    const matchesSearch = !searchInput.value || record.namaGuru.toLowerCase().includes(searchInput.value.toLowerCase());
    const matchesStatus = !statusFilter.value || record.status === statusFilter.value;
    return matchesDate && matchesSearch && matchesStatus;
  });

  filteredRecords.forEach((record) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${record.tanggal || '-'}</td>
      <td>${record.jam}</td>
      <td>${record.namaGuru}</td>
      <td>${record.mataPelajaran}</td>
      <td><span class="status-pill ${record.status === 'Terlambat' ? 'late' : record.status === 'Lapor Admin' ? 'admin' : ''}">${record.status}</span></td>
      <td>
        ${state.currentUser?.role === 'guru'
          ? `<button class="secondary-btn action-btn" data-action="report" data-id="${record.id}">Laporkan terlambat</button>`
          : `<button class="secondary-btn action-btn" data-action="update" data-id="${record.id}">Tandai hadir</button>`}
        ${state.currentUser?.role === 'admin'
          ? `<button class="secondary-btn action-btn" data-action="delete" data-id="${record.id}">Hapus</button>`
          : ''}
      </td>
    `;

    attendanceTableBody.appendChild(row);
  });
}

function renderReports() {
  if (!state.reports.length) {
    reportList.innerHTML = '<li>Belum ada laporan keterlambatan.</li>';
    return;
  }

  reportList.innerHTML = '';
  state.reports.forEach((item) => {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${item.nama}</strong> melaporkan keterlambatan untuk jam ${item.jam}. Catatan: ${item.catatan || 'Tidak ada catatan'}`;
    reportList.appendChild(li);
  });
}

function updatePasswordVisibility() {
  const isAdmin = roleSelect.value === 'admin';
  passwordLabel.classList.toggle('hidden', !isAdmin);
  passwordInput.required = isAdmin;
  if (emailLabel && emailInput) {
    emailLabel.classList.toggle('hidden', !isAdmin);
    emailInput.required = isAdmin;
  }
}

roleSelect.addEventListener('change', updatePasswordVisibility);

// Set initial visibility
updatePasswordVisibility();

loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const role = roleSelect.value;
  const name = document.getElementById('nameInput').value.trim();
  const email = (emailInput && emailInput.value) ? emailInput.value.trim() : '';
  const password = passwordInput.value;

  if (!name) return;

  // If Firebase enabled, use Firebase Auth
  if (firebaseEnabled && firebaseAuth) {
    if (role === 'admin') {
      // Expect admin to enter email in the email field
      if (!email || !password) {
        alert('Masukkan email dan password admin.');
        return;
      }
      firebaseAuth.signInWithEmailAndPassword(email, password)
        .then((res) => {
          const user = res.user || firebaseAuth.currentUser;
          state.currentUser = { role: 'admin', name: user.email || email, uid: user.uid };
          saveState();
          render();
        })
        .catch((err) => {
          alert('Login admin gagal: ' + (err.message || err));
        });
      return;
    }

    // guru -> anonymous sign-in, then set profile displayName
    firebaseAuth.signInAnonymously()
      .then((res) => {
        const user = firebaseAuth.currentUser;
        if (user && name) {
          user.updateProfile({ displayName: name }).catch(() => {});
        }
        state.currentUser = { role: 'guru', name: name, uid: user ? user.uid : null };
        saveState();
        render();
      })
      .catch((err) => {
        console.warn('Anon sign-in failed', err);
        // fallback to local auth
        state.currentUser = { role, name };
        saveState();
        render();
      });
    return;
  }

  // Fallback: local-only auth
  if (role === 'admin' && password !== state.adminPassword) {
    alert('Password admin salah.');
    return;
  }

  state.currentUser = { role, name };
  saveState();
  render();
});

printReportBtn.addEventListener('click', () => {

  window.print();
});

logoutBtn.addEventListener('click', () => {
  if (firebaseEnabled && firebaseAuth) {
    firebaseAuth.signOut().catch(() => {});
  }
  state.currentUser = null;
  saveState();
  render();
});

filterDateInput.addEventListener('change', renderTable);
searchInput.addEventListener('input', renderTable);
statusFilter.addEventListener('change', renderTable);
clearFilterBtn.addEventListener('click', () => {
  filterDateInput.value = '';
  searchInput.value = '';
  statusFilter.value = '';
  renderTable();
});

teacherForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.currentUser?.role !== 'admin') return;

  const teacherName = document.getElementById('teacherNameInput').value.trim();
  if (!teacherName) return;

  if (!state.teachers.includes(teacherName)) {
    state.teachers.push(teacherName);
    saveState();
    render();
  }

  teacherForm.reset();
});

scheduleForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.currentUser?.role !== 'admin') return;

  const guru = scheduleGuruSelect.value.trim();
  const jam = scheduleTimeInput.value.trim();
  const mataPelajaran = scheduleSubjectInput.value.trim();

  if (!guru || !jam || !mataPelajaran) {
    alert('Semua field jadwal harus diisi.');
    return;
  }

  state.schedules.push({
    id: Date.now(),
    guru,
    jam,
    mataPelajaran
  });
  saveState();
  scheduleForm.reset();
  render();
});

scheduleList.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;

  const id = Number(button.dataset.id);
  if (button.dataset.action === 'delete-schedule') {
    state.schedules = state.schedules.filter((schedule) => schedule.id !== id);
    saveState();
    render();
  }
});

editTeacherBtn.addEventListener('click', () => {
  const selectedTeacher = teacherSelect.value;
  if (!selectedTeacher) {
    alert('Pilih guru terlebih dahulu.');
    return;
  }

  state.currentUser = { ...state.currentUser, editingTeacher: selectedTeacher };
  editTeacherNameInput.value = selectedTeacher;
  editTeacherForm.classList.remove('hidden');
  editTeacherForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

deleteTeacherBtn.addEventListener('click', () => {
  const selectedTeacher = teacherSelect.value;
  if (!selectedTeacher) {
    alert('Pilih guru terlebih dahulu.');
    return;
  }

  const confirmed = window.confirm(`Hapus guru "${selectedTeacher}"? Data presensi guru ini akan tetap tersimpan.`);
  if (!confirmed) return;

  state.teachers = state.teachers.filter((teacher) => teacher !== selectedTeacher);
  saveState();
  render();
});

editTeacherForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.currentUser?.role !== 'admin') return;

  const newName = editTeacherNameInput.value.trim();
  if (!newName) return;

  const oldName = state.currentUser?.editingTeacher;
  if (!oldName || !state.teachers.includes(oldName)) return;

  state.teachers = state.teachers.map((teacher) => teacher === oldName ? newName : teacher);
  state.records.forEach((record) => {
    if (record.namaGuru === oldName) record.namaGuru = newName;
  });
  delete state.currentUser.editingTeacher;
  saveState();
  editTeacherForm.classList.add('hidden');
  editTeacherForm.reset();
  render();
});

backupBtn.addEventListener('click', () => {
  if (state.currentUser?.role !== 'admin') return;

  const backupData = JSON.stringify({
    exportedAt: new Date().toISOString(),
    teachers: state.teachers,
    records: state.records,
    reports: state.reports
  }, null, 2);

  const blob = new Blob([backupData], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `presensi-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
});

importBtn.addEventListener('click', () => {
  if (state.currentUser?.role !== 'admin') return;
  importFileInput.click();
});

importFileInput.addEventListener('change', (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (imported.teachers) state.teachers = imported.teachers;
      if (imported.records) state.records = imported.records;
      if (imported.reports) state.reports = imported.reports;
      saveState();
      render();
      alert('Backup berhasil diimpor.');
    } catch (error) {
      alert('File backup tidak valid.');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
});

resetBtn.addEventListener('click', () => {
  if (state.currentUser?.role !== 'admin') return;

  const confirmed = window.confirm('Reset semua data presensi dan guru?');
  if (!confirmed) return;

  state.records = [];
  state.reports = [];
  state.teachers = [];
  saveState();
  render();
});

passwordForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.currentUser?.role !== 'admin') return;

  const newPassword = document.getElementById('newPasswordInput').value.trim();
  if (!newPassword) {
    alert('Password baru tidak boleh kosong.');
    return;
  }

  state.adminPassword = newPassword;
  saveState();
  passwordForm.reset();
  alert('Password admin berhasil diperbarui.');
});

barcodeInputForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!state.currentUser) return;

  const barcodeData = barcodeInput.value.trim();
  if (!barcodeData) return;

  const parts = barcodeData.split('|').map((part) => part.trim()).filter((part) => part !== '');

  let namaGuru = '';
  let jam = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  let mataPelajaran = '-';

  if (parts.length === 1) {
    namaGuru = parts[0];
  } else if (parts.length === 3) {
    [namaGuru, jam, mataPelajaran] = parts;
  } else {
    alert('Format barcode tidak valid. Gunakan: NamaGuru atau NamaGuru|Jam|MataPelajaran');
    if (state.currentUser.role === 'guru') {
      barcodeInput.focus();
    }
    return;
  }

  if (!namaGuru) {
    alert('Data barcode tidak lengkap.');
    barcodeInput.focus();
    return;
  }

  const record = {
    id: Date.now(),
    tanggal: new Date().toISOString().slice(0, 10),
    jam: jam,
    namaGuru: namaGuru,
    mataPelajaran: mataPelajaran,
    status: 'Hadir',
    catatan: ''
  };

  state.records.unshift(record);
  saveState();
  sendRecordToCloud(record);
  
  resultText.innerHTML = `<strong>${namaGuru}</strong> - ${jam} (${mataPelajaran}) <br/>Status: Hadir ✓`;
  barcodeResult.classList.remove('hidden');
  
  barcodeInput.value = '';
  barcodeInput.focus();
  
  render();
});

barcodeGeneratorForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.currentUser?.role !== 'admin') return;

  const teacherName = genScheduleSelect.value.trim();
  if (!teacherName) {
    alert('Pilih guru untuk membuat QR code.');
    return;
  }

  const barcodeData = teacherName;

  qrcodeContainer.innerHTML = '';
  barcodeText.textContent = barcodeData;
  qrcodeContainer.style.width = '200px';
  qrcodeContainer.style.height = '200px';
  barcodeOutput.style.display = 'block';

  if (window.QRCode) {
    try {
      new QRCode(qrcodeContainer, {
        text: barcodeData,
        width: 200,
        height: 200,
        correctLevel: QRCode.CorrectLevel.H
      });
      barcodeOutput.classList.remove('hidden');
      return;
    } catch (error) {
      console.error('QR Code generation error:', error);
    }
  }

  const qrImage = document.createElement('img');
  qrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(barcodeData)}`;
  qrImage.alt = `QR Code ${barcodeData}`;
  qrImage.style.width = '200px';
  qrImage.style.height = '200px';
  qrImage.style.objectFit = 'contain';
  qrcodeContainer.appendChild(qrImage);

  barcodeOutput.classList.remove('hidden');
});

printBarcodeBtn.addEventListener('click', () => {
  const printWindow = window.open('', '_blank');
  printWindow.document.write(`
    <html>
      <head>
        <title>QR Code Presensi</title>
        <style>
          body { font-family: Arial; text-align: center; margin: 2cm; }
          h2 { color: #1b5e20; }
          .qr-code { margin: 1cm 0; }
          .info { font-size: 14px; margin: 1cm 0; }
        </style>
      </head>
      <body>
        <h2>QR Code Presensi Guru</h2>
        <div class="qr-code">${qrcodeContainer.innerHTML}</div>
        <div class="info">
          <p><strong>${barcodeText.textContent}</strong></p>
          <p>Scan QR code di atas untuk absensi</p>
        </div>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.print();
});

function startCamera() {
  if (html5QrcodeScanner) return;
  
  cameraContainer.classList.remove('hidden');
  barcodeInput.blur();
  
  html5QrcodeScanner = new Html5Qrcode('qrReader');
  
  Html5Qrcode.getCameras().then(devices => {
    if (devices && devices.length) {
      const cameraId = devices[0].id;
      html5QrcodeScanner.start(
        cameraId,
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          barcodeInput.value = decodedText;
          barcodeInputForm.dispatchEvent(new Event('submit'));
          stopCamera();
        },
        (errorMessage) => {}
      ).catch((err) => {
        console.error('Camera error:', err);
        alert('Tidak bisa mengakses kamera. Pastikan aplikasi memiliki izin akses kamera.');
        stopCamera();
      });
    }
  }).catch((err) => {
    console.error('Camera devices error:', err);
    alert('Kamera tidak ditemukan di device ini.');
    stopCamera();
  });
}

function stopCamera() {
  if (html5QrcodeScanner) {
    html5QrcodeScanner.stop().then(() => {
      html5QrcodeScanner = null;
      cameraContainer.classList.add('hidden');
      barcodeInput.focus();
    }).catch((err) => {
      console.error('Stop camera error:', err);
      html5QrcodeScanner = null;
      cameraContainer.classList.add('hidden');
    });
  }
}

startCameraBtn.addEventListener('click', startCamera);
stopCameraBtn.addEventListener('click', stopCamera);

toggleManualBtn.addEventListener('click', () => {
  if (!cameraContainer.classList.contains('hidden')) {
    stopCamera();
  }
  barcodeInput.focus();
});

attendanceTableBody.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;

  const id = Number(button.dataset.id);
  const action = button.dataset.action;

  if (action === 'report') {
    const record = state.records.find((item) => item.id === id);
    if (!record) return;

    state.reports.unshift({
      id: Date.now(),
      nama: state.currentUser?.name,
      jam: record.jam,
      catatan: `Guru melaporkan keterlambatan pada jam ${record.jam}`
    });

    record.status = 'Lapor Admin';
    saveState();
    render();
    return;
  }

  if (action === 'update') {
    const record = state.records.find((item) => item.id === id);
    if (!record) return;

    record.status = 'Hadir';
    saveState();
    render();
    return;
  }

  if (action === 'delete') {
    state.records = state.records.filter((item) => item.id !== id);
    saveState();
    render();
  }
});

exportBtn.addEventListener('click', () => {
  const rows = state.records.map((record) => ({
    Tanggal: record.tanggal || '-',
    Jam: record.jam,
    'Nama Guru': record.namaGuru,
    'Mata Pelajaran': record.mataPelajaran,
    Status: record.status,
    Catatan: record.catatan || '-'
  }));

  if (window.XLSX) {
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Presensi');
    XLSX.writeFile(workbook, `presensi-guru-${new Date().toISOString().slice(0, 10)}.xlsx`);
    return;
  }

  const csv = [
    ['Tanggal', 'Jam', 'Nama Guru', 'Mata Pelajaran', 'Status', 'Catatan'],
    ...rows.map((row) => [row.Tanggal, row.Jam, row['Nama Guru'], row['Mata Pelajaran'], row.Status, row.Catatan])
  ]
    .map((line) => line.join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `presensi-guru-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});

pdfBtn.addEventListener('click', () => {
  const element = document.createElement('div');
  const currentMonth = new Date().toLocaleString('id-ID', { month: 'long', year: 'numeric' });
  const reportData = state.teachers.map((teacher) => {
    const records = state.records.filter((item) => item.namaGuru === teacher);
    return { teacher, total: records.length, hadir: records.filter(r => r.status === 'Hadir').length, terlambat: records.filter(r => r.status !== 'Hadir').length };
  });

  element.innerHTML = `
    <div style="font-family: Arial; padding: 20px; color: #1b5e20;">
      <div style="text-align: center; border-bottom: 2px solid #1b5e20; padding-bottom: 10px;">
        <h2 style="margin: 0; color: #1b5e20;">SMK BIDAYATUL HIDAYAH</h2>
        <p style="margin: 5px 0; font-size: 0.9em;">Jl. KH. Yahdi Ds. Mojogeneng Kec. Jatirejo Pos 61373 Kabupaten Mojokerto</p>
        <h3 style="margin: 10px 0 0; color: #2e7d32;">LAPORAN PRESENSI GURU</h3>
        <p style="margin: 5px 0; font-size: 0.9em;">Bulan: ${currentMonth}</p>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
        <thead>
          <tr style="background: #f1f8e9;">
            <th style="border: 1px solid #c8e6c9; padding: 10px; text-align: left;">No</th>
            <th style="border: 1px solid #c8e6c9; padding: 10px; text-align: left;">Nama Guru</th>
            <th style="border: 1px solid #c8e6c9; padding: 10px; text-align: center;">Total</th>
            <th style="border: 1px solid #c8e6c9; padding: 10px; text-align: center;">Hadir</th>
            <th style="border: 1px solid #c8e6c9; padding: 10px; text-align: center;">Terlambat/Lapor</th>
          </tr>
        </thead>
        <tbody>
          ${reportData.map((item, idx) => `
            <tr>
              <td style="border: 1px solid #c8e6c9; padding: 8px;">${idx + 1}</td>
              <td style="border: 1px solid #c8e6c9; padding: 8px;">${item.teacher}</td>
              <td style="border: 1px solid #c8e6c9; padding: 8px; text-align: center;">${item.total}</td>
              <td style="border: 1px solid #c8e6c9; padding: 8px; text-align: center;">${item.hadir}</td>
              <td style="border: 1px solid #c8e6c9; padding: 8px; text-align: center;">${item.terlambat}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div style="margin-top: 30px; text-align: right;">
        <p>Mojokerto, ${new Date().toLocaleDateString('id-ID')}</p>
        <p style="margin-top: 50px;">_______________________</p>
        <p>Kepala Sekolah</p>
      </div>
    </div>
  `;

  const opt = {
    margin: 10,
    filename: `Laporan_Presensi_${currentMonth.replace(' ', '_')}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' }
  };

  if (window.html2pdf) {
    window.html2pdf().set(opt).from(element).save();
  }
});

initFirebase();
render();
