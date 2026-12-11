// URL API PHP (Gunakan path relatif agar otomatis mengikuti domain/localhost)
const API_URL = "api.php";

const defaultCourts = [
    {
        id: 1,
        gorName: "GOR Cempaka Putih",
        location: "Cempaka Putih, Jakarta Pusat",
        phone: "081299998888",
        name: "LAPANGAN A",
        type: "Double",
        price: 75000,
        facilities: ["Full AC", "Kantin", "Free Wifi"],
        img: "lapangan 1.jpeg",
        owner: "Sistem"
    },
    {
        id: 2,
        gorName: "GOR Cempaka Putih",
        location: "Cempaka Putih, Jakarta Pusat",
        phone: "081299998888",
        name: "LAPANGAN B",
        type: "Double",
        price: 75000,
        facilities: ["Full AC", "Kantin", "Free Wifi"],
        img: "lapangan 2.jpeg",
        owner: "Sistem"
    },
    {
        id: 3,
        gorName: "GOR Cempaka Putih",
        location: "Cempaka Putih, Jakarta Pusat",
        phone: "081299998888",
        name: "LAPANGAN C",
        type: "Single",
        price: 55000,
        facilities: ["Full AC", "Parkir Luas", "Free Wifi"],
        img: "lapangan3.jpeg",
        owner: "Sistem"
    }
];

const fallbackCourtImg = "data:image/svg+xml;utf8," + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300" viewBox="0 0 600 300">
  <rect width="600" height="300" fill="#2eb88d"/>
  <rect x="40" y="30" width="520" height="240" fill="none" stroke="#ffffff" stroke-width="4"/>
  <line x1="300" y1="30" x2="300" y2="270" stroke="#ffffff" stroke-width="3" stroke-dasharray="8,6"/>
  <line x1="220" y1="30" x2="220" y2="270" stroke="#ffffff" stroke-width="2"/>
  <line x1="380" y1="30" x2="380" y2="270" stroke="#ffffff" stroke-width="2"/>
  <text x="300" y="155" font-family="sans-serif" font-size="22" font-weight="bold" fill="#0f2922" text-anchor="middle">SMASHGOO ARENA</text>
</svg>`);

let courts = JSON.parse(localStorage.getItem('smashgoo_courts')) || defaultCourts;
let currentUser = null;
let currentUserRole = null;
let currentUserEmail = '';
let userProfiles = JSON.parse(localStorage.getItem('smashgoo_user_profiles')) || {};
let selectedCourt = null;
let selectedDate = "";
let selectedTimeSlot = "10:00";
let activeTypeFilter = "Semua";
let activeHistoryFilter = "Semua";
let bookings = JSON.parse(localStorage.getItem('smashgoo_bookings')) || [];

// Helper Format Tanggal Indonesia Otomatis
const namaHariPendek = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];
const namaHariPenuh = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const namaBulanPendek = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const namaBulanPenuh = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function getTodayFormatted() {
    const now = new Date();
    const hari = namaHariPenuh[now.getDay()];
    const tgl = now.getDate();
    const bulan = namaBulanPenuh[now.getMonth()];
    const tahun = now.getFullYear();
    return `${hari}, ${tgl} ${bulan} ${tahun}`;
}

function generateUpcomingDates(daysCount = 7) {
    const list = [];
    const today = new Date();
    for (let i = 0; i < daysCount; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        const dayShort = i === 0 ? "HARI INI" : namaHariPendek[d.getDay()];
        const dateNum = String(d.getDate()).padStart(2, '0');
        const monthShort = namaBulanPendek[d.getMonth()];
        const fullLabel = `${namaHariPenuh[d.getDay()]}, ${d.getDate()} ${namaBulanPenuh[d.getMonth()]} ${d.getFullYear()}`;
        list.push({ dayShort, dateNum, monthShort, fullLabel });
    }
    return list;
}

/* Navigasi Header & Topbar */
function focusLoginForm() {
    closeMobileNav();
    const input = document.getElementById('login-email');
    if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
    }
}

function setActiveNav(navId) {
    document.querySelectorAll('.top-nav-btn').forEach(btn => btn.classList.remove('active'));
    const target = typeof navId === 'string' ? document.getElementById(navId) : navId;
    if (target && target.classList.contains('top-nav-btn')) {
        target.classList.add('active');
    }
}

async function goToHomeNav(element) {
    closeMobileNav();
    if (!currentUser) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setActiveNav('nav-courts');
        return;
    }
    await switchToCustomerDashboard();
    switchTab('court-list-section', document.getElementById('nav-courts'));
    setActiveNav('nav-courts');
}

async function openScheduleNav(element) {
    closeMobileNav();
    if (!currentUser) {
        focusLoginForm();
        return;
    }

    await syncFromDatabase();
    if (!courts.length) {
        openModal('Belum Ada Lapangan', 'Belum ada lapangan yang dapat dijadwalkan saat ini. Silakan tambahkan lapangan terlebih dahulu.');
        return;
    }

    const targetId = selectedCourt && courts.some(c => c.id === selectedCourt.id)
        ? selectedCourt.id
        : courts[0].id;

    await openDetail(targetId);
    setActiveNav('nav-schedule');
    setTimeout(() => {
        document.getElementById('date-picker-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 220);
}

async function openBookingNav(element) {
    closeMobileNav();
    if (!currentUser) {
        focusLoginForm();
        return;
    }

    await syncFromDatabase();
    if (!courts.length) {
        openModal('Belum Ada Lapangan', 'Belum ada lapangan yang dapat dibooking saat ini. Silakan tambahkan lapangan terlebih dahulu.');
        return;
    }

    const targetId = selectedCourt && courts.some(c => c.id === selectedCourt.id)
        ? selectedCourt.id
        : courts[0].id;

    await openDetail(targetId);
    setActiveNav('nav-booking');
    setTimeout(() => {
        document.querySelector('.time-slots-grid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 220);
}

async function startBookingNow() {
    closeMobileNav();
    if (!currentUser) {
        focusLoginForm();
        return;
    }
    await openBookingNav();
}

function openHistoryNav(element) {
    closeMobileNav();
    if (!currentUser) {
        focusLoginForm();
        return;
    }
    const target = element && element.classList.contains('top-nav-btn')
        ? element
        : document.getElementById('nav-history');
    switchTab('history-section', target);
    setActiveNav('nav-history');
}

function openProfileNav(element) {
    closeMobileNav();
    if (!currentUser) {
        focusLoginForm();
        return;
    }
    const target = element && element.classList.contains('top-nav-btn')
        ? element
        : document.getElementById('nav-profile');
    switchTab('profile-section', target);
    setActiveNav('nav-profile');
}

function toggleMobileNav() {
    const topbar = document.getElementById('app-topbar');
    const toggle = document.getElementById('mobile-nav-toggle');
    if (!topbar || !toggle) return;

    const isOpen = topbar.classList.toggle('mobile-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Tutup menu' : 'Buka menu');
}

function closeMobileNav() {
    const topbar = document.getElementById('app-topbar');
    const toggle = document.getElementById('mobile-nav-toggle');
    if (!topbar || !topbar.classList.contains('mobile-open')) return;

    topbar.classList.remove('mobile-open');
    if (toggle) {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Buka menu');
    }
}

function togglePasswordVisibility() {
    const input = document.getElementById('login-password');
    const toggle = document.querySelector('.password-toggle');
    if (!input || !toggle) return;

    const showPassword = input.type === 'password';
    input.type = showPassword ? 'text' : 'password';
    toggle.classList.toggle('is-visible', showPassword);
    toggle.setAttribute('aria-pressed', String(showPassword));
    toggle.setAttribute('aria-label', showPassword ? 'Sembunyikan password' : 'Tampilkan password');
    input.focus();
}

async function goHomeOrDashboard() {
    closeMobileNav();
    if (!currentUser) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
    }
    if (isSuperAdmin(currentUser)) {
        await switchToSuperAdminDashboard();
        return;
    }
    await switchToCustomerDashboard();
    switchTab('court-list-section', document.getElementById('nav-courts'));
    setActiveNav('nav-courts');
}

function setHeaderSessionUI(isLoggedIn) {
    const topNav = document.getElementById('main-top-nav');
    const guestActions = document.getElementById('guest-top-actions');
    const loggedActions = document.getElementById('logged-top-actions');
    const navLogin = document.getElementById('nav-login');
    const navProfile = document.getElementById('nav-profile');

    closeMobileNav();

    topNav?.classList.remove('hidden');

    if (isLoggedIn) {
        navLogin?.classList.add('hidden');
        navProfile?.classList.remove('hidden');
        guestActions?.classList.add('hidden');
        loggedActions?.classList.remove('hidden');
    } else {
        navLogin?.classList.remove('hidden');
        navProfile?.classList.add('hidden');
        guestActions?.classList.add('hidden');
        loggedActions?.classList.add('hidden');
        setActiveNav('nav-courts');
    }
}

/* Komunikasi Database MySQL via api.php */
async function syncFromDatabase() {
    try {
        const response = await fetch(`${API_URL}?action=get_all`, { credentials: 'same-origin' });
        if (!response.ok) throw new Error("Gagal terhubung ke API");
        const data = await response.json();

        if (data.status === "success") {
            courts = Array.isArray(data.courts) && data.courts.length > 0 ? data.courts : defaultCourts;
            bookings = Array.isArray(data.bookings) ? data.bookings : [];
            userProfiles = data.user_profiles || {};

            localStorage.setItem('smashgoo_courts', JSON.stringify(courts));
            localStorage.setItem('smashgoo_bookings', JSON.stringify(bookings));
            localStorage.setItem('smashgoo_user_profiles', JSON.stringify(userProfiles));
        }
    } catch (error) {
        console.warn("Mode offline aktif (menggunakan data lokal sementara):", error);
    }
}

async function postToDatabase(action, payload) {
    localStorage.setItem('smashgoo_courts', JSON.stringify(courts));
    localStorage.setItem('smashgoo_bookings', JSON.stringify(bookings));
    localStorage.setItem('smashgoo_user_profiles', JSON.stringify(userProfiles));

    try {
        await fetch(`${API_URL}?action=${action}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });
    } catch (error) {
        console.error(`Gagal mengirim aksi [${action}] ke database:`, error);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    setHeaderSessionUI(false);
    syncFromDatabase();
    restoreSession();

    // Tutup menu mobile otomatis saat salah satu aksi/nav diklik.
    document.addEventListener('click', (event) => {
        if (event.target.closest('.top-nav-links button, .top-actions button')) {
            closeMobileNav();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeModal();
            closeMobileNav();
        }
    });
});

/* Cek Role: Admin & Pemilik GOR (role dari sesi login API) */
function isSuperAdmin(username) {
    return !!username && currentUserRole === 'admin';
}

function getOwnedCourts(username) {
    if (!username) return [];
    // Admin dapat mengelola seluruh lapangan lewat panel pemilik.
    if (isSuperAdmin(username)) return courts.slice();
    const normalized = username.toLowerCase();
    return courts.filter(c => {
        const ownerName = (c.owner || c.addedBy || "").toLowerCase();
        return ownerName === normalized;
    });
}

function isCurrentUserOwner() {
    return isSuperAdmin(currentUser) && getOwnedCourts(currentUser).length > 0;
}

function syncRoleAccessUI() {
    const isAdmin = isSuperAdmin(currentUser);
    const isOwner = isCurrentUserOwner();

    const headerSaBtn = document.getElementById('btn-switch-superadmin');
    const profileSaCard = document.getElementById('superadmin-access-card');

    const headerOwnerBtn = document.getElementById('btn-switch-owner');
    const profileOwnerCard = document.getElementById('owner-access-card');

    const adminOnlyButtons = [
        document.getElementById('header-add-gor-btn'),
        document.getElementById('banner-add-gor-btn')
    ];
    adminOnlyButtons.forEach(btn => btn?.classList.toggle('hidden', !isAdmin));

    const roleBadge = document.getElementById('profile-role-badge');
    roleBadge.classList.remove('owner', 'superadmin');

    if (isAdmin) {
        headerSaBtn.classList.remove('hidden');
        profileSaCard.classList.remove('hidden');
        roleBadge.innerText = "Admin";
        roleBadge.classList.add('superadmin');
    } else {
        headerSaBtn.classList.add('hidden');
        profileSaCard.classList.add('hidden');
        roleBadge.innerText = "Pemain";
    }

    if (isOwner) {
        headerOwnerBtn.classList.remove('hidden');
        profileOwnerCard.classList.remove('hidden');
    } else {
        headerOwnerBtn.classList.add('hidden');
        profileOwnerCard.classList.add('hidden');
    }
}

/* Login & Profil */
function showLoginError(message) {
    const errorEl = document.getElementById('login-error');
    if (!errorEl) return;

    errorEl.innerText = message || '';
    errorEl.classList.remove('is-visible');

    if (message) {
        // restart animasi getar
        void errorEl.offsetWidth;
        errorEl.classList.add('is-visible');
    }
}

function resetPasswordField() {
    const input = document.getElementById('login-password');
    const toggle = document.querySelector('.password-toggle');
    if (input) {
        input.value = '';
        input.type = 'password';
    }
    if (toggle) {
        toggle.classList.remove('is-visible');
        toggle.setAttribute('aria-pressed', 'false');
        toggle.setAttribute('aria-label', 'Tampilkan password');
    }
}

/* Akun demo dipakai hanya bila API tidak dapat dihubungi (mode offline). */
const demoAccounts = [
    { email: 'admin@smashgoo.id', password: 'admin123', username: 'admin', role: 'admin' },
    { email: 'budi@email.com', password: 'user123', username: 'budi', role: 'user' }
];

function fillDemoLogin(type) {
    const account = demoAccounts.find(item => item.username === type);
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    if (!account || !emailInput || !passwordInput) return;

    emailInput.value = account.email;
    passwordInput.value = account.password;
    passwordInput.type = 'password';
    const toggle = document.querySelector('.password-toggle');
    if (toggle) {
        toggle.classList.remove('is-visible');
        toggle.setAttribute('aria-pressed', 'false');
        toggle.setAttribute('aria-label', 'Tampilkan password');
    }
    showLoginError('');
    emailInput.focus();
}

async function authenticateUser(email, password) {
    try {
        const response = await fetch(`${API_URL}?action=login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ email, password })
        });
        const data = await response.json().catch(() => ({}));

        if (response.ok && data.status === 'success' && data.user) {
            return { ok: true, user: data.user };
        }
        if (response.status === 401) {
            return { ok: false, message: data.message || 'Email atau password salah.' };
        }
        throw new Error(data.message || 'Login API tidak tersedia.');
    } catch (error) {
        const demo = demoAccounts.find(
            account => account.email.toLowerCase() === email.toLowerCase() && account.password === password
        );
        if (demo) {
            return {
                ok: true,
                offline: true,
                user: { username: demo.username, email: demo.email, role: demo.role }
            };
        }
        return { ok: false, message: 'Tidak dapat terhubung ke server login. Periksa koneksi Anda.' };
    }
}

async function restoreSession() {
    try {
        const response = await fetch(`${API_URL}?action=session`, { credentials: 'same-origin' });
        if (!response.ok) return;
        const data = await response.json();
        if (data.status === 'success' && data.user) {
            await enterApplication(data.user);
        }
    } catch (error) {
        // Mode offline: pengguna dapat login manual dengan akun demo.
    }
}

async function enterApplication(user) {
    currentUser = user.username;
    currentUserRole = user.role === 'admin' ? 'admin' : 'user';
    currentUserEmail = user.email || '';

    await syncFromDatabase();

    setHeaderSessionUI(true);

    document.getElementById('login-section').classList.add('hidden');
    document.getElementById('owner-dashboard').classList.add('hidden');
    document.getElementById('superadmin-dashboard').classList.add('hidden');
    document.getElementById('customer-dashboard').classList.add('hidden');

    document.getElementById('header-today-date').innerText = getTodayFormatted();
    document.getElementById('user-display-name').innerText = `Halo, ${currentUser}`;
    document.getElementById('user-avatar').innerText = currentUser.charAt(0).toUpperCase();
    document.getElementById('prof-name').value = currentUser;

    const savedProfile = userProfiles[currentUser] || { email: '', phone: '' };
    document.getElementById('prof-email-input').value = savedProfile.email || currentUserEmail;
    document.getElementById('prof-phone-input').value = savedProfile.phone || '';

    syncRoleAccessUI();
    renderCourts();
    renderDatePicker();
    updateProfileStats();
    renderHistory();
    resetPasswordField();
    showLoginError('');

    if (isSuperAdmin(currentUser)) {
        await switchToSuperAdminDashboard();
    } else {
        document.getElementById('customer-dashboard').classList.remove('hidden');
        switchTab('court-list-section', document.getElementById('nav-courts'));
    }
}

async function handleLogin(e) {
    e.preventDefault();

    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const submitBtn = document.getElementById('login-submit');
    const email = emailInput ? emailInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    showLoginError('');

    if (!email) {
        showLoginError('Masukkan email terlebih dahulu.');
        emailInput?.focus();
        return;
    }

    if (!emailPattern.test(email)) {
        showLoginError('Format email belum valid. Contoh: nama@email.com');
        emailInput?.focus();
        return;
    }

    if (!password) {
        showLoginError('Masukkan password terlebih dahulu.');
        passwordInput?.focus();
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('is-loading');
        submitBtn.setAttribute('aria-busy', 'true');
    }

    try {
        const result = await authenticateUser(email, password);
        if (!result.ok) {
            showLoginError(result.message);
            passwordInput?.focus();
            return;
        }

        await enterApplication(result.user);

        if (result.offline) {
            console.warn('Login mode offline: data hanya tersimpan di perangkat ini.');
        }
    } catch (error) {
        console.error('Gagal memproses login:', error);
        showLoginError('Terjadi kendala saat masuk. Silakan coba lagi.');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove('is-loading');
            submitBtn.removeAttribute('aria-busy');
        }
    }
}

async function updateProfileInfo(e) {
    e.preventDefault();
    const email = document.getElementById('prof-email-input').value.trim();
    const phone = document.getElementById('prof-phone-input').value.trim();

    userProfiles[currentUser] = { email, phone };
    await postToDatabase('save_profile', { username: currentUser, email, phone });

    openModal("Profil Diperbarui", "Informasi email dan nomor telepon Anda berhasil disimpan.");
}

async function logout() {
    try {
        await fetch(`${API_URL}?action=logout`, {
            method: 'POST',
            credentials: 'same-origin'
        });
    } catch (error) {
        // Tetap keluar secara lokal walau server tidak terjangkau.
    }

    currentUser = null;
    currentUserRole = null;
    currentUserEmail = '';
    setHeaderSessionUI(false);
    closeMobileNav();

    document.getElementById('customer-dashboard').classList.add('hidden');
    document.getElementById('owner-dashboard').classList.add('hidden');
    document.getElementById('superadmin-dashboard').classList.add('hidden');
    document.getElementById('login-section').classList.remove('hidden');

    const emailEl = document.getElementById('login-email');
    if (emailEl) emailEl.value = '';
    resetPasswordField();
    showLoginError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Navigasi Panel */
async function switchToSuperAdminDashboard() {
    if (!isSuperAdmin(currentUser)) {
        openModal("Akses Ditolak", "Halaman ini hanya dapat diakses oleh Super Admin.");
        return;
    }
    closeMobileNav();
    await syncFromDatabase();
    document.getElementById('customer-dashboard').classList.add('hidden');
    document.getElementById('owner-dashboard').classList.add('hidden');
    document.getElementById('superadmin-dashboard').classList.remove('hidden');
    document.getElementById('sa-today-date').innerText = getTodayFormatted();
    renderSuperAdminDashboard();
}

async function switchToOwnerDashboard() {
    if (!isSuperAdmin(currentUser) || !isCurrentUserOwner()) {
        openModal("Akses Ditolak", "Panel pemilik hanya tersedia untuk akun admin.");
        return;
    }
    closeMobileNav();
    await syncFromDatabase();
    document.getElementById('customer-dashboard').classList.add('hidden');
    document.getElementById('superadmin-dashboard').classList.add('hidden');
    document.getElementById('owner-dashboard').classList.remove('hidden');
    document.getElementById('owner-today-date').innerText = getTodayFormatted();
    document.getElementById('owner-dashboard-title').innerText = `Panel Pemilik • ${currentUser}`;
    renderOwnerDashboard();
}

async function switchToCustomerDashboard() {
    closeMobileNav();
    await syncFromDatabase();
    document.getElementById('owner-dashboard').classList.add('hidden');
    document.getElementById('superadmin-dashboard').classList.add('hidden');
    document.getElementById('customer-dashboard').classList.remove('hidden');
    syncRoleAccessUI();
    renderCourts();
    updateProfileStats();
    renderHistory();
}

/* Daftar & Pencarian Lapangan */
function renderCourts() {
    const grid = document.getElementById('court-grid');
    const searchVal = document.getElementById('search-input').value.toLowerCase().trim();

    const filtered = courts.filter(c => {
        const matchesFilter = activeTypeFilter === "Semua" || c.type === activeTypeFilter;
        const matchesSearch =
            c.name.toLowerCase().includes(searchVal) ||
            (c.gorName && c.gorName.toLowerCase().includes(searchVal)) ||
            (c.location && c.location.toLowerCase().includes(searchVal)) ||
            c.type.toLowerCase().includes(searchVal);
        return matchesFilter && matchesSearch;
    });

    document.getElementById('court-count').innerText = `${filtered.length} lapangan tersedia`;
    document.getElementById('active-location-summary').innerText = searchVal
        ? `Pencarian: "${searchVal}"`
        : `${new Set(courts.map(c => c.gorName)).size} Lokasi GOR`;

    if (filtered.length === 0) {
        const emptyHint = isSuperAdmin(currentUser)
            ? 'Coba kata kunci lain atau klik <b>+ Tambah GOR</b> untuk menambahkan lapangan baru.'
            : 'Coba kata kunci lain atau pilih filter tipe lapangan yang berbeda.';
        grid.innerHTML = `<div style="text-align:center; padding: 2.5rem 1rem; color:#546e66; grid-column: 1 / -1;">
            <p style="font-size:1.3rem; margin-bottom:0.35rem; font-weight:800; color:#0f2922;">Lokasi atau lapangan tidak ditemukan</p>
            <small>${emptyHint}</small>
        </div>`;
        return;
    }

    grid.innerHTML = filtered.map(court => {
        const ownerLabel = court.owner || court.addedBy || "Sistem";
        const phoneFormatted = court.phone ? `Telp/WA: ${court.phone}` : '';
        return `
        <div class="court-card" onclick="openDetail(${court.id})">
            <div class="court-card-img-wrap">
                <img src="${court.img || fallbackCourtImg}" alt="${court.name}" onerror="this.onerror=null;this.src='${fallbackCourtImg}';">
                ${ownerLabel !== "Sistem" ? `<span class="court-card-user-tag">Pemilik: ${ownerLabel}</span>` : ''}
                <span class="court-card-badge">${court.type}</span>
            </div>
            <div class="court-info">
                <div class="court-gor-name">${court.gorName || 'GOR Badminton'}</div>
                <div class="court-header">
                    <h4>${court.name}</h4>
                    <span class="rating-badge">4.9</span>
                </div>
                <div class="court-location-line">${court.location || 'Indonesia'}</div>
                ${phoneFormatted ? `<div class="court-owner-phone-line">${phoneFormatted}</div>` : ''}
                <div class="court-price-row">
                    <span style="color:#546e66; font-size:0.78rem;">Karpet Standar BWF</span>
                    <p class="text-green"><b>Rp ${Number(court.price).toLocaleString('id-ID')}</b> <small style="color:#546e66">/ jam</small></p>
                </div>
            </div>
        </div>
    `}).join('');
}

function setCourtFilter(type, btn) {
    activeTypeFilter = type;
    document.querySelectorAll('#court-filters .chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    renderCourts();
}

function filterCourts() {
    renderCourts();
}

/* Tambah GOR / Lapangan Baru */
function openAddGorModal() {
    closeMobileNav();
    if (!isSuperAdmin(currentUser)) {
        openModal("Akses Ditolak", "Fitur tambah GOR hanya tersedia untuk akun admin.");
        return;
    }
    document.getElementById('add-gor-form').reset();
    document.getElementById('add-gor-modal').classList.remove('hidden');
}

function closeAddGorModal() {
    document.getElementById('add-gor-modal').classList.add('hidden');
}

function handleAddGorOutsideClick(e) {
    if (e.target.id === 'add-gor-modal') {
        closeAddGorModal();
    }
}

function handleAddGorSubmit(e) {
    e.preventDefault();

    const gorName = document.getElementById('gor-name').value.trim();
    const location = document.getElementById('gor-location').value.trim();
    const phone = document.getElementById('gor-phone').value.trim();
    const courtName = document.getElementById('gor-court-name').value.trim().toUpperCase();
    const type = document.getElementById('gor-type').value;
    const price = parseInt(document.getElementById('gor-price').value, 10) || 60000;
    const facilitiesRaw = document.getElementById('gor-facilities').value.trim();
    const fileInput = document.getElementById('gor-photo-file');

    const facilities = facilitiesRaw
        ? facilitiesRaw.split(',').map(f => f.trim()).filter(Boolean)
        : ["Parkir Luas", "Toilet", "Kantin"];

    const finalizeSave = async (imageDataUrl) => {
        const newCourt = {
            id: Date.now(),
            gorName,
            location,
            phone,
            name: courtName,
            type,
            price,
            facilities,
            img: imageDataUrl || fallbackCourtImg,
            owner: currentUser
        };

        courts.unshift(newCourt);
        await postToDatabase('add_court', newCourt);
        closeAddGorModal();
        syncRoleAccessUI();

        if (!document.getElementById('superadmin-dashboard').classList.contains('hidden')) {
            renderSuperAdminDashboard();
        } else if (!document.getElementById('owner-dashboard').classList.contains('hidden')) {
            renderOwnerDashboard();
        } else {
            switchTab('court-list-section', document.getElementById('nav-courts'));
            renderCourts();
        }

        openModal(
            "Lapangan Berhasil Ditambahkan",
            `<b>${gorName}</b> (${courtName}) di <b>${location}</b> telah berhasil disimpan.`,
            `<button class="btn btn-secondary" onclick="closeModal()">Tutup</button>
             <button class="btn btn-primary" onclick="closeModal(); switchToOwnerDashboard();">Buka Panel Pemilik</button>`
        );
    };

    if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = function(event) {
            finalizeSave(event.target.result);
        };
        reader.readAsDataURL(fileInput.files[0]);
    } else {
        finalizeSave(fallbackCourtImg);
    }
}

/* Hapus Lapangan */
function promptDeleteCourt(courtId) {
    const targetCourt = courts.find(c => c.id === courtId);
    if (!targetCourt) return;

    openModal(
        "Hapus Lapangan?",
        `Apakah Anda yakin ingin menghapus <b>${targetCourt.gorName} - ${targetCourt.name}</b>? Lapangan akan hilang dari daftar pencarian.`,
        `<button class="btn btn-secondary" onclick="closeModal()">Batal</button>
         <button class="btn btn-danger" onclick="confirmDeleteCourt(${courtId})">Ya, Hapus Lapangan</button>`
    );
}

async function confirmDeleteCourt(courtId) {
    courts = courts.filter(c => c.id !== courtId);
    await postToDatabase('delete_court', { id: courtId });
    closeModal();
    syncRoleAccessUI();

    if (!document.getElementById('superadmin-dashboard').classList.contains('hidden')) {
        renderSuperAdminDashboard();
    } else if (!document.getElementById('owner-dashboard').classList.contains('hidden')) {
        renderOwnerDashboard();
        if (!isCurrentUserOwner()) {
            switchToCustomerDashboard();
        }
    } else {
        renderCourts();
    }
}

/* Date & Time Picker */
function renderDatePicker() {
    const dates = generateUpcomingDates(7);
    const container = document.getElementById('date-picker-list');

    if (dates.length > 0) {
        selectedDate = dates[0].fullLabel;
        document.getElementById('selected-full-date-label').innerText = selectedDate;
    }

    container.innerHTML = dates.map((d, index) => `
        <div class="date-card ${index === 0 ? 'active' : ''}" onclick="selectDate(this, '${d.fullLabel}')">
            <span class="day-name">${d.dayShort}</span>
            <strong>${d.dateNum}</strong>
            <span class="month-name">${d.monthShort}</span>
        </div>
    `).join('');
}

function selectDate(element, fullDateStr) {
    document.querySelectorAll('.date-card').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    selectedDate = fullDateStr;
    document.getElementById('selected-full-date-label').innerText = selectedDate;
    refreshAvailableTimeSlots();
}

function selectTime(element) {
    if (element.classList.contains('booked')) return;
    document.querySelectorAll('.time-slot').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    selectedTimeSlot = element.dataset.time || element.innerText;
}

function refreshAvailableTimeSlots() {
    if (!selectedCourt) return;
    const slots = document.querySelectorAll('.time-slot');
    let firstAvailable = null;

    const todayStr = getTodayFormatted();
    const isToday = (selectedDate === todayStr);

    const now = new Date();
    const currentTimeMinutes = now.getHours() * 60 + now.getMinutes();

    slots.forEach(slot => {
        const timeVal = slot.dataset.time;

        const isTakenByBooking = bookings.some(b =>
            b.courtId === selectedCourt.id &&
            b.date === selectedDate &&
            b.time === timeVal &&
            b.status === 'Akan Datang'
        );

        let isTimePassed = false;
        if (isToday) {
            const [slotHour, slotMinute] = timeVal.split(':').map(Number);
            const slotTimeMinutes = slotHour * 60 + slotMinute;
            if (slotTimeMinutes <= currentTimeMinutes) {
                isTimePassed = true;
            }
        }

        slot.classList.remove('booked', 'active');

        if (isTakenByBooking || isTimePassed) {
            slot.classList.add('booked');
        } else if (!firstAvailable) {
            firstAvailable = slot;
        }
    });

    const currentSlotEl = Array.from(slots).find(s => s.dataset.time === selectedTimeSlot && !s.classList.contains('booked'));
    if (currentSlotEl) {
        currentSlotEl.classList.add('active');
    } else if (firstAvailable) {
        firstAvailable.classList.add('active');
        selectedTimeSlot = firstAvailable.dataset.time;
    } else {
        selectedTimeSlot = "";
    }
}

async function openDetail(courtId) {
    await syncFromDatabase();
    selectedCourt = courts.find(c => c.id === courtId);
    if (!selectedCourt) return;
    showSection('court-detail-section');

    const imgEl = document.getElementById('detail-img');
    imgEl.src = selectedCourt.img || fallbackCourtImg;
    imgEl.onerror = function() { this.onerror = null; this.src = fallbackCourtImg; };

    document.getElementById('detail-gor-name').innerText = selectedCourt.gorName || "GOR Badminton";
    document.getElementById('detail-title').innerText = selectedCourt.name;
    document.getElementById('detail-location').innerText = selectedCourt.location || "Lokasi GOR";

    const ownerContactBox = document.getElementById('detail-owner-contact');
    if (selectedCourt.phone) {
        document.getElementById('detail-owner-phone').innerText = selectedCourt.phone;
        document.getElementById('detail-owner-phone-link').href = `https://wa.me/${selectedCourt.phone.replace(/^0/, '62')}?text=Halo%20Admin%20GOR,%20saya%20ingin%20bertanya%20mengenai%20${encodeURIComponent(selectedCourt.gorName)}`;
        ownerContactBox.classList.remove('hidden');
    } else {
        ownerContactBox.classList.add('hidden');
    }

    document.getElementById('detail-type-badge').innerText = `Tipe ${selectedCourt.type}`;
    document.getElementById('detail-price').innerText = `Rp ${Number(selectedCourt.price).toLocaleString('id-ID')}`;

    const facList = selectedCourt.facilities || ["Full AC", "Kantin", "Free Wifi"];
    document.getElementById('detail-facilities').innerHTML = facList
        .map(f => `<span class="tag-badge">${f}</span>`)
        .join('');

    refreshAvailableTimeSlots();
}

function showSection(sectionId) {
    document.getElementById('court-list-section').classList.add('hidden');
    document.getElementById('court-detail-section').classList.add('hidden');
    document.getElementById('history-section').classList.add('hidden');
    document.getElementById('profile-section').classList.add('hidden');

    const target = document.getElementById(sectionId);
    target.classList.remove('hidden', 'section-enter');
    void target.offsetWidth;
    target.classList.add('section-enter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function switchTab(tabId, element) {
    closeMobileNav();
    await syncFromDatabase();
    showSection(tabId);
    document.querySelectorAll('.top-nav-btn').forEach(item => item.classList.remove('active'));
    if (element && element.classList.contains('top-nav-btn')) {
        element.classList.add('active');
    } else if (tabId === 'court-list-section' || tabId === 'court-detail-section') {
        document.getElementById('nav-courts')?.classList.add('active');
    }

    if (tabId === 'history-section') renderHistory();
    if (tabId === 'profile-section') updateProfileStats();
    if (tabId === 'court-list-section') renderCourts();
}

/* Booking & Riwayat */
async function processBooking() {
    if (!selectedCourt) return;
    if (!selectedTimeSlot) {
        openModal("Jadwal Penuh", "Semua jam pada tanggal ini sudah terisi atau sudah terlewat. Silakan pilih tanggal atau jam lain.");
        return;
    }

    const newBooking = {
        id: Date.now(),
        courtId: selectedCourt.id,
        user: currentUser,
        gorName: selectedCourt.gorName || "GOR Badminton",
        location: selectedCourt.location || "",
        court: selectedCourt.name,
        date: selectedDate,
        time: selectedTimeSlot,
        price: Number(selectedCourt.price),
        status: 'Akan Datang'
    };

    bookings.unshift(newBooking);
    await postToDatabase('add_booking', newBooking);

    openModal(
        'Booking Berhasil',
        `Jadwal bermain Anda telah dikonfirmasi:<br><br>
        • <b>GOR:</b> ${newBooking.gorName}<br>
        • <b>Lapangan:</b> ${selectedCourt.name}<br>
        • <b>Tanggal:</b> ${selectedDate}<br>
        • <b>Jam:</b> ${selectedTimeSlot} WIB<br>
        • <b>Total:</b> Rp ${Number(selectedCourt.price).toLocaleString('id-ID')}`
    );

    updateProfileStats();
    renderHistory();
    switchTab('history-section', document.getElementById('nav-history'));
}

function promptCancelBooking(id) {
    openModal(
        "Batalkan Pesanan?",
        "Apakah Anda yakin ingin membatalkan jadwal booking lapangan ini?",
        `<button class="btn btn-secondary" onclick="closeModal()">Tidak</button>
         <button class="btn btn-danger" onclick="confirmCancelBooking(${id})">Ya, Batalkan</button>`
    );
}

async function confirmCancelBooking(id) {
    const item = bookings.find(b => b.id === id);
    if (item) {
        item.status = 'Dibatalkan';
        await postToDatabase('update_booking_status', { id, status: 'Dibatalkan' });
    }
    closeModal();
    updateProfileStats();
    renderHistory();
    if (!document.getElementById('owner-dashboard').classList.contains('hidden')) {
        renderOwnerDashboard();
    }
    if (!document.getElementById('superadmin-dashboard').classList.contains('hidden')) {
        renderSuperAdminDashboard();
    }
}

async function completeBookingAdmin(id) {
    const item = bookings.find(b => b.id === id);
    if (item) {
        item.status = 'Selesai';
        await postToDatabase('update_booking_status', { id, status: 'Selesai' });
        if (!document.getElementById('owner-dashboard').classList.contains('hidden')) {
            renderOwnerDashboard();
        }
        if (!document.getElementById('superadmin-dashboard').classList.contains('hidden')) {
            renderSuperAdminDashboard();
        }
    }
}

function promptDeleteBookingAdmin(id) {
    openModal(
        "Hapus Data Pesanan?",
        "Data riwayat pemesanan ini akan dihapus secara permanen dari sistem.",
        `<button class="btn btn-secondary" onclick="closeModal()">Batal</button>
         <button class="btn btn-danger" onclick="confirmDeleteBookingAdmin(${id})">Ya, Hapus</button>`
    );
}

async function confirmDeleteBookingAdmin(id) {
    bookings = bookings.filter(b => b.id !== id);
    await postToDatabase('delete_booking', { id });
    closeModal();
    if (!document.getElementById('owner-dashboard').classList.contains('hidden')) {
        renderOwnerDashboard();
    }
    if (!document.getElementById('superadmin-dashboard').classList.contains('hidden')) {
        renderSuperAdminDashboard();
    }
}

function filterHistory(status, btn) {
    activeHistoryFilter = status;
    document.querySelectorAll('#history-filters .chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    renderHistory();
}

function updateProfileStats() {
    const userBookings = bookings.filter(b => b.user === currentUser);
    const upcoming = userBookings.filter(b => b.status === 'Akan Datang').length;
    const done = userBookings.filter(b => b.status === 'Selesai').length;

    document.getElementById('stat-total').innerText = userBookings.length;
    document.getElementById('stat-upcoming').innerText = upcoming;
    document.getElementById('stat-done').innerText = done;
}

function getStatusBadgeClass(status) {
    if (status === 'Akan Datang') return 'status-upcoming';
    if (status === 'Selesai') return 'status-done';
    return 'status-cancelled';
}

function renderHistory() {
    const list = document.getElementById('history-list');
    let userBookings = bookings.filter(b => b.user === currentUser);

    if (activeHistoryFilter !== "Semua") {
        userBookings = userBookings.filter(b => b.status === activeHistoryFilter);
    }

    if (userBookings.length === 0) {
        list.innerHTML = `<div style="text-align:center; padding: 3rem 1rem; color: #546e66;">
            <p style="color:#0f2922; font-size:1.1rem; margin-bottom:0.25rem;"><b>Belum Ada Booking</b></p>
            <small>Pilih lapangan favoritmu dan mulai bermain di SmashGoo.</small>
        </div>`;
        return;
    }

    list.innerHTML = userBookings.map(b => `
        <div class="booking-card">
            <div class="booking-card-top">
                <div>
                    <small style="color:#16a34a; font-weight:800; display:block;">${b.gorName || 'GOR Badminton'}</small>
                    <h4>${b.court}</h4>
                </div>
                <span class="status-pill ${getStatusBadgeClass(b.status)}">${b.status}</span>
            </div>
            ${b.location ? `<p>${b.location}</p>` : ''}
            <p>Tanggal: ${b.date}</p>
            <p>Jam: ${b.time} WIB (1 Jam)</p>
            <div class="booking-card-footer">
                <span class="text-green"><b>Rp ${Number(b.price).toLocaleString('id-ID')}</b></span>
                ${b.status === 'Akan Datang' ? `<button class="btn-sm btn-danger" onclick="promptCancelBooking(${b.id})">Batalkan</button>` : ''}
            </div>
        </div>
    `).join('');
}

/* Render Dashboard Pemilik GOR */
function renderOwnerDashboard() {
    const myCourts = getOwnedCourts(currentUser);
    const myCourtIds = myCourts.map(c => c.id);
    const myGorNames = myCourts.map(c => c.gorName.toLowerCase());

    document.getElementById('owner-courts-count').innerText = myCourts.length;
    const myCourtsContainer = document.getElementById('owner-my-courts');

    if (myCourts.length === 0) {
        myCourtsContainer.innerHTML = "<p style='color:#546e66; font-size:0.85rem;'>Belum ada lapangan yang terdaftar.</p>";
    } else {
        myCourtsContainer.innerHTML = myCourts.map(c => `
            <div class="owner-mini-court">
                <div>
                    <small>${c.gorName}</small>
                    <strong>${c.name} (${c.type})</strong>
                    <span>Rp ${Number(c.price).toLocaleString('id-ID')} / jam</span>
                </div>
                <button class="btn-sm btn-danger" style="width:100%; margin-top:0.45rem;" onclick="promptDeleteCourt(${c.id})">Hapus Lapangan</button>
            </div>
        `).join('');
    }

    const ownerBookings = bookings.filter(b =>
        myCourtIds.includes(b.courtId) ||
        (b.gorName && myGorNames.includes(b.gorName.toLowerCase()))
    );

    const activeOrders = ownerBookings.filter(b => b.status !== 'Dibatalkan');
    const totalRevenue = activeOrders.reduce((sum, b) => sum + Number(b.price), 0);

    document.getElementById('owner-total-orders').innerText = ownerBookings.length;
    document.getElementById('owner-total-revenue').innerText = `Rp ${totalRevenue.toLocaleString('id-ID')}`;

    const list = document.getElementById('owner-booking-list');
    if (ownerBookings.length === 0) {
        list.innerHTML = "<p style='color:#546e66; padding-top: 1.25rem; text-align:center;'>Belum ada pesanan masuk untuk GOR Anda.</p>";
        return;
    }

    list.innerHTML = ownerBookings.map(b => `
        <div class="booking-card">
            <div class="booking-card-top">
                <div>
                    <small style="color:#16a34a; font-weight:800; display:block;">${b.gorName || 'GOR Anda'}</small>
                    <h4>${b.court} — <span style="color:#546e66; font-weight:600;">${b.user}</span></h4>
                </div>
                <span class="status-pill ${getStatusBadgeClass(b.status)}">${b.status}</span>
            </div>
            <p>${b.date} • Jam ${b.time} WIB</p>
            <div class="booking-card-footer">
                <span class="text-green"><strong>Rp ${Number(b.price).toLocaleString('id-ID')}</strong></span>
                <div style="display:flex; gap:0.4rem;">
                    ${b.status === 'Akan Datang' ? `<button class="btn-sm btn-primary" onclick="completeBookingAdmin(${b.id})">Selesai</button>` : ''}
                    <button class="btn-sm btn-danger" onclick="promptDeleteBookingAdmin(${b.id})">Hapus</button>
                </div>
            </div>
        </div>
    `).join('');
}

/* Render Dashboard Super Admin */
function renderSuperAdminDashboard() {
    const uniqueGors = new Set(courts.map(c => (c.gorName || "").toLowerCase())).size;
    const validBookings = bookings.filter(b => b.status !== 'Dibatalkan');
    const totalSystemRevenue = validBookings.reduce((sum, b) => sum + Number(b.price), 0);

    document.getElementById('sa-total-gors').innerText = uniqueGors;
    document.getElementById('sa-total-courts').innerText = courts.length;
    document.getElementById('sa-total-orders').innerText = bookings.length;
    document.getElementById('sa-total-revenue').innerText = `Rp ${totalSystemRevenue.toLocaleString('id-ID')}`;
    document.getElementById('sa-courts-count').innerText = courts.length;

    const allCourtsContainer = document.getElementById('sa-all-courts');
    if (courts.length === 0) {
        allCourtsContainer.innerHTML = "<p style='color:#546e66; font-size:0.85rem;'>Belum ada lapangan di dalam sistem.</p>";
    } else {
        allCourtsContainer.innerHTML = courts.map(c => `
            <div class="owner-mini-court">
                <div>
                    <small>${c.gorName}</small>
                    <strong>${c.name} (${c.type})</strong>
                    <span>Rp ${Number(c.price).toLocaleString('id-ID')} / jam</span>
                    <div class="owner-tag">Pemilik: ${c.owner || c.addedBy || 'Sistem'}</div>
                </div>
                <button class="btn-sm btn-danger" style="width:100%; margin-top:0.35rem;" onclick="promptDeleteCourt(${c.id})">Hapus Lapangan</button>
            </div>
        `).join('');
    }

    const statusFilter = document.getElementById('sa-booking-filter').value;
    const filteredBookings = statusFilter === "Semua"
        ? bookings
        : bookings.filter(b => b.status === statusFilter);

    const saBookingList = document.getElementById('sa-all-bookings');
    if (filteredBookings.length === 0) {
        saBookingList.innerHTML = "<p style='color:#546e66; padding-top: 1.25rem; text-align:center;'>Tidak ada data transaksi.</p>";
        return;
    }

    saBookingList.innerHTML = filteredBookings.map(b => `
        <div class="booking-card">
            <div class="booking-card-top">
                <div>
                    <small style="color:#6b21a8; font-weight:800; display:block;">${b.gorName || 'GOR Badminton'}</small>
                    <h4>${b.court} — <span style="color:#546e66; font-weight:600;">Pemain: ${b.user}</span></h4>
                </div>
                <span class="status-pill ${getStatusBadgeClass(b.status)}">${b.status}</span>
            </div>
            <p>${b.date} • Jam ${b.time} WIB</p>
            <div class="booking-card-footer">
                <span class="text-green"><strong>Rp ${Number(b.price).toLocaleString('id-ID')}</strong></span>
                <div style="display:flex; gap:0.4rem;">
                    ${b.status === 'Akan Datang' ? `<button class="btn-sm btn-primary" onclick="completeBookingAdmin(${b.id})">Selesai</button>` : ''}
                    <button class="btn-sm btn-danger" onclick="promptDeleteBookingAdmin(${b.id})">Hapus</button>
                </div>
            </div>
        </div>
    `).join('');
}

/* Modal Helper */
function openModal(title, body, customActionsHtml = null) {
    document.getElementById('modal-title').innerText = title;
    document.getElementById('modal-body').innerHTML = body;
    document.getElementById('modal-actions').innerHTML = customActionsHtml || `<button class="btn btn-primary" onclick="closeModal()">Mengerti</button>`;
    document.getElementById('info-modal').classList.remove('hidden');
}

function closeModal() {
    document.getElementById('info-modal').classList.add('hidden');
}

function handleModalOutsideClick(e) {
    if (e.target.id === 'info-modal') {
        closeModal();
    }
}