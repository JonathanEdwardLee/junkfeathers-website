<?php
declare(strict_types=1);

// Private configuration and supporter markers live outside the served document root.
header('Content-Type: application/json');
header('Cache-Control: no-store');
function finish(int $code, array $body = []): never {
    http_response_code($code);
    echo json_encode($body);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') finish(405);
$dir = dirname($_SERVER['DOCUMENT_ROOT']) . '/gdm-support';
if (!is_file($dir . '/config.php')) finish(503);
$config = require $dir . '/config.php';
if (empty($config['webhook_secret']) || empty($config['payment_link_id']) ||
    !is_bool($config['live'] ?? null) || !is_writable($dir)) finish(503);

$signature = $_SERVER['HTTP_STRIPE_SIGNATURE'] ?? '';
$limit = $signature === '' ? 64 : 1048576;
$raw = file_get_contents('php://input', false, null, 0, $limit + 1);
if ($raw === false || strlen($raw) > $limit) finish(400);
function validRef(mixed $ref): bool {
    return is_string($ref) && preg_match('/^[a-f0-9]{64}$/D', $ref) === 1;
}
if ($signature === '') {
    if (!validRef($raw)) finish(400);
    finish(200, ['supported' => is_file($dir . '/' . $raw . '.paid')]);
}

$parts = explode(',', $signature);
$timestamp = '';
$signatures = [];
foreach ($parts as $part) {
    [$name, $value] = array_pad(explode('=', trim($part), 2), 2, '');
    if ($name === 't') $timestamp = $value;
    if ($name === 'v1') $signatures[] = $value;
}
if (!ctype_digit($timestamp) || abs(time() - (int)$timestamp) > 300) finish(400);
$expected = hash_hmac('sha256', $timestamp . '.' . $raw, $config['webhook_secret']);
if (!array_filter($signatures, fn($sig) => hash_equals($expected, $sig))) finish(400);
$event = json_decode($raw, true);
$session = $event['data']['object'] ?? [];
if (in_array($event['type'] ?? '', ['checkout.session.completed', 'checkout.session.async_payment_succeeded'], true)
    && ($event['livemode'] ?? null) === $config['live']
    && ($session['payment_link'] ?? null) === $config['payment_link_id']
    && ($session['mode'] ?? null) === 'payment'
    && ($session['payment_status'] ?? null) === 'paid'
    && ($session['amount_total'] ?? 0) > 0
    && validRef($session['client_reference_id'] ?? null)) {
    if (!touch($dir . '/' . $session['client_reference_id'] . '.paid')) finish(503);
}
finish(200);
