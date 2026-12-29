<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class WhatsAppWebhookController extends Controller
{
    /**
     * Handle Meta WhatsApp Cloud API webhook verification (GET).
     * Meta sends hub.mode, hub.verify_token, and hub.challenge.
     */
    public function verify(Request $request)
    {
        $expectedToken = (string) config('services.whatsapp.verify_token');
        $mode = $request->query('hub_mode');
        $token = (string) $request->query('hub_verify_token');
        $challenge = $request->query('hub_challenge');

        if ($expectedToken !== '' && $mode === 'subscribe' && hash_equals($expectedToken, $token)) {
            return response((string) $challenge, 200)
                ->header('Content-Type', 'text/plain');
        }

        Log::warning('Meta WhatsApp webhook verification failed', [
            'mode' => $mode,
            'has_expected_token' => $expectedToken !== '',
        ]);

        return response()->json(['error' => 'Forbidden'], 403);
    }

    /**
     * Handle Meta WhatsApp Cloud API webhook events (POST).
     * Receives delivery status updates (sent, delivered, read, failed) and incoming messages.
     */
    public function handle(Request $request)
    {
        Log::info('Meta WhatsApp webhook received', [
            'payload' => $request->all(),
        ]);

        return response()->json(['status' => 'received'], 200);
    }
}
