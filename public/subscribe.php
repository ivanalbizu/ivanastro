<?php
declare(strict_types=1);

/**
 * Proxy de suscripción a la newsletter via Mailjet.
 *
 * Configuración — añade estas líneas a tu .htaccess en el servidor
 * (no subas credenciales reales al repositorio):
 *
 *   SetEnv MJ_API_KEY    tu_api_key
 *   SetEnv MJ_API_SECRET tu_api_secret
 *   SetEnv MJ_LIST_ID    123456
 */

$mj_key    = (string) getenv('MJ_API_KEY');
$mj_secret = (string) getenv('MJ_API_SECRET');
$mj_list   = (string) getenv('MJ_LIST_ID');

// ── CORS ──────────────────────────────────────────────────────────────────────
$allowed = 'https://ivanalbizu.eu';
$origin  = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin === $allowed) {
    header("Access-Control-Allow-Origin: $origin");
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

header('Content-Type: application/json; charset=utf-8');

// ── Validaciones básicas ───────────────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Método no permitido']);
    exit;
}

if (!$mj_key || !$mj_secret || !$mj_list) {
    http_response_code(503);
    echo json_encode(['error' => 'Servicio temporalmente no disponible']);
    exit;
}

$body  = json_decode(file_get_contents('php://input'), true) ?? [];
$email = trim((string) ($body['email'] ?? ''));

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(422);
    echo json_encode(['error' => 'Introduce un email válido']);
    exit;
}

// ── Llamada a Mailjet ──────────────────────────────────────────────────────────
$payload = json_encode(['Email' => $email, 'Action' => 'addnoforce']);
$url     = 'https://api.mailjet.com/v3/REST/contactslist/' . urlencode($mj_list) . '/managecontact';

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => $payload,
    CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    CURLOPT_USERPWD        => $mj_key . ':' . $mj_secret,
    CURLOPT_TIMEOUT        => 10,
]);

$response = curl_exec($ch);
$status   = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($status >= 200 && $status < 300) {
    echo json_encode(['ok' => true, 'message' => '¡Suscrito! Revisa tu email para confirmar.']);
} else {
    http_response_code(502);
    echo json_encode(['error' => 'No se pudo registrar la suscripción. Inténtalo de nuevo.']);
}
