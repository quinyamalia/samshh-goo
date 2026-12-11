<?php
/**
 * =========================================================
 *  SMASHGOO — API DATABASE (MySQL / PDO)
 * =========================================================
 *  Endpoint yang dipakai smashgoo.js:
 *    POST api.php?action=login
 *    POST api.php?action=logout
 *    GET  api.php?action=session
 *    GET  api.php?action=get_all
 *    POST api.php?action=add_court        (admin)
 *    POST api.php?action=delete_court     (admin)
 *    POST api.php?action=add_booking      (login)
 *    POST api.php?action=update_booking_status
 *    POST api.php?action=delete_booking   (admin)
 *    POST api.php?action=save_profile     (login)
 *
 *  Ubah konstanta koneksi di bawah bila username/password
 *  MySQL Laragon Anda berbeda.
 * =========================================================
 */

declare(strict_types=1);

const DB_HOST = '127.0.0.1';
const DB_PORT = '3306';
const DB_NAME = 'db_smashgoo';
const DB_USER = 'root';
const DB_PASS = '';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

/** Akun yang sedang login (null bila belum masuk). */
function currentUser(): ?array
{
    if (empty($_SESSION['user_id'])) {
        return null;
    }
    return [
        'id'       => (int) $_SESSION['user_id'],
        'username' => (string) ($_SESSION['username'] ?? ''),
        'email'    => (string) ($_SESSION['email'] ?? ''),
        'role'     => (string) ($_SESSION['role'] ?? 'user'),
    ];
}

/** Wajib login; mengembalikan data akun. */
function requireLogin(): array
{
    $user = currentUser();
    if ($user === null) {
        fail('Anda harus masuk terlebih dahulu.', 401);
    }
    return $user;
}

/** Wajib login sebagai admin. */
function requireAdmin(): array
{
    $user = requireLogin();
    if ($user['role'] !== 'admin') {
        fail('Akses ditolak. Tindakan ini hanya untuk admin.', 403);
    }
    return $user;
}

/** Kirim respons JSON lalu berhenti. */
function respond(array $data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Kirim respons error. */
function fail(string $message, int $code = 400): void
{
    respond(['status' => 'error', 'message' => $message], $code);
}

/** Ambil body JSON dari request POST. */
function readPayload(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

/** Ubah teks fasilitas "AC,Kantin" menjadi array untuk JSON frontend. */
function facilitiesToArray(?string $raw): array
{
    if ($raw === null || trim($raw) === '') {
        return [];
    }
    return array_values(array_filter(
        array_map(static fn ($item) => trim($item), explode(',', $raw)),
        static fn ($item) => $item !== ''
    ));
}

/** Ubah array fasilitas dari frontend menjadi teks untuk kolom TEXT. */
function facilitiesToString($value): string
{
    if (is_array($value)) {
        return implode(',', array_values(array_filter(
            array_map(static fn ($item) => trim((string) $item), $value),
            static fn ($item) => $item !== ''
        )));
    }
    return trim((string) $value);
}

try {
    $pdo = new PDO(
        'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4',
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );
} catch (Throwable $e) {
    fail('Koneksi database gagal. Periksa konfigurasi api.php.', 500);
}

$action = isset($_GET['action']) ? trim((string) $_GET['action']) : '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

/* =========================================================
   AUTENTIKASI — login, logout, cek sesi
   ========================================================= */
if ($action === 'login') {
    if ($method !== 'POST') {
        fail('Gunakan POST untuk login.', 405);
    }

    $payload = readPayload();
    $email = strtolower(trim((string) ($payload['email'] ?? '')));
    $password = (string) ($payload['password'] ?? '');

    if ($email === '' || $password === '') {
        fail('Email dan password wajib diisi.', 400);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        fail('Format email tidak valid.', 400);
    }

    try {
        $stmt = $pdo->prepare(
            'SELECT id, username, email, password_hash, role
             FROM users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $account = $stmt->fetch();
    } catch (Throwable $e) {
        fail('Tabel akun belum siap. Import database.sql terlebih dahulu.', 500);
    }

    if (!$account || !password_verify($password, (string) $account['password_hash'])) {
        fail('Email atau password salah.', 401);
    }

    session_regenerate_id(true);
    $_SESSION['user_id']  = (int) $account['id'];
    $_SESSION['username'] = (string) $account['username'];
    $_SESSION['email']    = (string) $account['email'];
    $_SESSION['role']     = (string) $account['role'];

    respond([
        'status' => 'success',
        'user'   => currentUser(),
    ]);
}

if ($action === 'session') {
    respond([
        'status' => 'success',
        'user'   => currentUser(),
    ]);
}

if ($action === 'logout') {
    if ($method !== 'POST') {
        fail('Gunakan POST untuk logout.', 405);
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    respond(['status' => 'success', 'message' => 'Berhasil keluar.']);
}

/* =========================================================
   GET ALL — dipakai syncFromDatabase()
   ========================================================= */
if ($action === 'get_all') {
    try {
        $courts = [];
        $stmt = $pdo->query(
            'SELECT id, gorName, location, phone, name, type, price, facilities, img, owner
             FROM courts
             ORDER BY id ASC'
        );
        foreach ($stmt as $row) {
            $courts[] = [
                'id'         => (int) $row['id'],
                'gorName'    => (string) $row['gorName'],
                'location'   => (string) $row['location'],
                'phone'      => (string) $row['phone'],
                'name'       => (string) $row['name'],
                'type'       => (string) $row['type'],
                'price'      => (int) $row['price'],
                'facilities' => facilitiesToArray($row['facilities']),
                'img'        => (string) $row['img'],
                'owner'      => (string) $row['owner'],
            ];
        }

        $bookings = [];
        $stmt = $pdo->query(
            'SELECT id, courtId, `user`, gorName, location, court, `date`, time, price, status
             FROM bookings
             ORDER BY id DESC'
        );
        foreach ($stmt as $row) {
            $bookings[] = [
                'id'       => (int) $row['id'],
                'courtId'  => (int) $row['courtId'],
                'user'     => (string) $row['user'],
                'gorName'  => (string) ($row['gorName'] ?? ''),
                'location' => (string) ($row['location'] ?? ''),
                'court'    => (string) ($row['court'] ?? ''),
                'date'     => (string) $row['date'],
                'time'     => (string) $row['time'],
                'price'    => (int) $row['price'],
                'status'   => (string) $row['status'],
            ];
        }

        $profiles = [];
        $stmt = $pdo->query('SELECT username, email, phone FROM user_profiles ORDER BY username ASC');
        foreach ($stmt as $row) {
            $profiles[(string) $row['username']] = [
                'email' => (string) ($row['email'] ?? ''),
                'phone' => (string) ($row['phone'] ?? ''),
            ];
        }

        respond([
            'status'        => 'success',
            'courts'        => $courts,
            'bookings'      => $bookings,
            'user_profiles' => (object) $profiles,
        ]);
    } catch (Throwable $e) {
        fail('Gagal membaca data dari database.', 500);
    }
}

/* Semua aksi di bawah ini membutuhkan POST. */
if ($method !== 'POST') {
    fail('Metode tidak didukung. Gunakan POST untuk aksi ini.', 405);
}

$payload = readPayload();

switch ($action) {
    /* -----------------------------------------------------
       TAMBAH / PERBARUI LAPANGAN
       ----------------------------------------------------- */
    case 'add_court':
        $admin = requireAdmin();

        $id = (int) ($payload['id'] ?? 0);
        if ($id <= 0) {
            fail('ID lapangan tidak valid.');
        }

        $gorName = trim((string) ($payload['gorName'] ?? ''));
        $location = trim((string) ($payload['location'] ?? ''));
        $phone = trim((string) ($payload['phone'] ?? ''));
        $name = trim((string) ($payload['name'] ?? ''));
        $type = trim((string) ($payload['type'] ?? ''));
        $price = (int) ($payload['price'] ?? 0);
        $owner = trim((string) ($payload['owner'] ?? ''));
        $img = (string) ($payload['img'] ?? '');

        if ($gorName === '' || $name === '') {
            fail('Nama GOR dan nama lapangan wajib diisi.');
        }
        if (!in_array($type, ['Single', 'Double'], true)) {
            fail('Tipe lapangan harus Single atau Double.');
        }
        if ($price <= 0) {
            fail('Harga lapangan harus lebih dari 0.');
        }
        if ($owner === '') {
            $owner = $admin['username'];
        }

        try {
            $stmt = $pdo->prepare(
                'INSERT INTO courts
                    (id, gorName, location, phone, name, type, price, facilities, img, owner)
                 VALUES
                    (:id, :gorName, :location, :phone, :name, :type, :price, :facilities, :img, :owner)
                 ON DUPLICATE KEY UPDATE
                    gorName = VALUES(gorName),
                    location = VALUES(location),
                    phone = VALUES(phone),
                    name = VALUES(name),
                    type = VALUES(type),
                    price = VALUES(price),
                    facilities = VALUES(facilities),
                    img = VALUES(img),
                    owner = VALUES(owner)'
            );
            $stmt->execute([
                ':id'         => $id,
                ':gorName'    => $gorName,
                ':location'   => $location,
                ':phone'      => $phone,
                ':name'       => $name,
                ':type'       => $type,
                ':price'      => $price,
                ':facilities' => facilitiesToString($payload['facilities'] ?? []),
                ':img'        => $img,
                ':owner'      => $owner,
            ]);
            respond(['status' => 'success', 'message' => 'Lapangan berhasil disimpan.', 'id' => $id]);
        } catch (Throwable $e) {
            fail('Gagal menyimpan lapangan.', 500);
        }
        break;

    /* -----------------------------------------------------
       HAPUS LAPANGAN
       ----------------------------------------------------- */
    case 'delete_court':
        requireAdmin();

        $id = (int) ($payload['id'] ?? 0);
        if ($id <= 0) {
            fail('ID lapangan tidak valid.');
        }
        try {
            $stmt = $pdo->prepare('DELETE FROM courts WHERE id = :id');
            $stmt->execute([':id' => $id]);
            respond(['status' => 'success', 'message' => 'Lapangan dihapus.']);
        } catch (Throwable $e) {
            fail('Gagal menghapus lapangan.', 500);
        }
        break;

    /* -----------------------------------------------------
       TAMBAH BOOKING
       ----------------------------------------------------- */
    case 'add_booking':
        $me = requireLogin();

        $id = (int) ($payload['id'] ?? 0);
        $courtId = (int) ($payload['courtId'] ?? 0);
        $user = $me['username'];
        $date = trim((string) ($payload['date'] ?? ''));
        $time = trim((string) ($payload['time'] ?? ''));
        $price = (int) ($payload['price'] ?? 0);
        $status = trim((string) ($payload['status'] ?? 'Akan Datang'));

        if ($id <= 0 || $courtId <= 0 || $user === '' || $date === '' || $time === '') {
            fail('Data booking belum lengkap.');
        }
        if (!in_array($status, ['Akan Datang', 'Selesai', 'Dibatalkan'], true)) {
            $status = 'Akan Datang';
        }

        try {
            $stmt = $pdo->prepare(
                'INSERT INTO bookings
                    (id, courtId, `user`, gorName, location, court, `date`, time, price, status)
                 VALUES
                    (:id, :courtId, :user, :gorName, :location, :court, :date, :time, :price, :status)'
            );
            $stmt->execute([
                ':id'       => $id,
                ':courtId'  => $courtId,
                ':user'     => $user,
                ':gorName'  => trim((string) ($payload['gorName'] ?? '')),
                ':location' => trim((string) ($payload['location'] ?? '')),
                ':court'    => trim((string) ($payload['court'] ?? '')),
                ':date'     => $date,
                ':time'     => $time,
                ':price'    => $price,
                ':status'   => $status,
            ]);
            respond(['status' => 'success', 'message' => 'Booking berhasil disimpan.', 'id' => $id]);
        } catch (Throwable $e) {
            fail('Gagal menyimpan booking.', 500);
        }
        break;

    /* -----------------------------------------------------
       UBAH STATUS BOOKING (Batal / Selesai)
       ----------------------------------------------------- */
    case 'update_booking_status':
        $me = requireLogin();

        $id = (int) ($payload['id'] ?? 0);
        $status = trim((string) ($payload['status'] ?? ''));
        if ($id <= 0) {
            fail('ID booking tidak valid.');
        }
        if (!in_array($status, ['Akan Datang', 'Selesai', 'Dibatalkan'], true)) {
            fail('Status booking tidak valid.');
        }

        if ($me['role'] !== 'admin') {
            if ($status !== 'Dibatalkan') {
                fail('Hanya admin yang dapat menyelesaikan booking.', 403);
            }
            $check = $pdo->prepare('SELECT `user` FROM bookings WHERE id = :id LIMIT 1');
            $check->execute([':id' => $id]);
            $booking = $check->fetch();
            if (!$booking) {
                fail('Booking tidak ditemukan.', 404);
            }
            if (strcasecmp((string) $booking['user'], $me['username']) !== 0) {
                fail('Anda hanya dapat membatalkan booking milik sendiri.', 403);
            }
        }

        try {
            $stmt = $pdo->prepare('UPDATE bookings SET status = :status WHERE id = :id');
            $stmt->execute([':status' => $status, ':id' => $id]);
            respond(['status' => 'success', 'message' => 'Status booking diperbarui.']);
        } catch (Throwable $e) {
            fail('Gagal memperbarui status booking.', 500);
        }
        break;

    /* -----------------------------------------------------
       HAPUS BOOKING
       ----------------------------------------------------- */
    case 'delete_booking':
        requireAdmin();

        $id = (int) ($payload['id'] ?? 0);
        if ($id <= 0) {
            fail('ID booking tidak valid.');
        }
        try {
            $stmt = $pdo->prepare('DELETE FROM bookings WHERE id = :id');
            $stmt->execute([':id' => $id]);
            respond(['status' => 'success', 'message' => 'Booking dihapus.']);
        } catch (Throwable $e) {
            fail('Gagal menghapus booking.', 500);
        }
        break;

    /* -----------------------------------------------------
       SIMPAN PROFIL PENGGUNA
       ----------------------------------------------------- */
    case 'save_profile':
        $me = requireLogin();

        $username = $me['username'];
        $email = trim((string) ($payload['email'] ?? ''));
        $phone = trim((string) ($payload['phone'] ?? ''));

        if ($username === '') {
            fail('Username tidak valid.');
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            fail('Format email tidak valid.');
        }

        try {
            $stmt = $pdo->prepare(
                'INSERT INTO user_profiles (username, email, phone)
                 VALUES (:username, :email, :phone)
                 ON DUPLICATE KEY UPDATE email = VALUES(email), phone = VALUES(phone)'
            );
            $stmt->execute([
                ':username' => $username,
                ':email'    => $email,
                ':phone'    => $phone,
            ]);
            respond(['status' => 'success', 'message' => 'Profil berhasil disimpan.']);
        } catch (Throwable $e) {
            fail('Gagal menyimpan profil.', 500);
        }
        break;

    default:
        fail('Aksi tidak dikenal.', 404);
}
