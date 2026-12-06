<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StoreSettingController extends Controller
{
    /**
     * Retrieve the current store profile settings (creates default record if missing).
     */
    public function show(): JsonResponse
    {
        $setting = $this->resolveSetting();

        return $this->successResponse($setting, 'Store settings retrieved successfully.');
    }

    /**
     * Update store profile settings and optionally replace the store logo.
     */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'store_name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'phone' => ['nullable', 'string', 'max:50'],
            'receipt_footer' => ['nullable', 'string', 'max:255'],
            'tax_percentage' => ['required', 'numeric', 'min:0', 'max:100'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $setting = $this->resolveSetting();

        $logoUrl = $setting->logo_url;
        if ($request->hasFile('logo')) {
            $this->deleteStoredLogo($setting->logo_url);
            $path = $request->file('logo')->store('logos', 'public');
            $logoUrl = Storage::disk('public')->url($path);
        }

        $setting->update([
            'store_name' => trim($validated['store_name']),
            'address' => isset($validated['address']) && trim($validated['address']) !== ''
                ? trim($validated['address'])
                : null,
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== ''
                ? trim($validated['phone'])
                : null,
            'receipt_footer' => isset($validated['receipt_footer']) && trim($validated['receipt_footer']) !== ''
                ? trim($validated['receipt_footer'])
                : 'Terima kasih telah berbelanja!',
            'tax_percentage' => round((float) $validated['tax_percentage'], 2),
            'logo_url' => $logoUrl,
        ]);

        return $this->successResponse($setting->fresh(), 'Store settings updated successfully.');
    }

    /**
     * Fetch the singleton store setting record or initialize defaults.
     */
    private function resolveSetting(): StoreSetting
    {
        return StoreSetting::query()->firstOrCreate(
            [],
            [
                'store_name' => 'POS Wahyu Intan',
                'address' => null,
                'phone' => null,
                'receipt_footer' => 'Terima kasih telah berbelanja!',
                'tax_percentage' => 0,
                'logo_url' => null,
            ]
        );
    }

    /**
     * Delete a previously stored public logo if it belongs to public storage.
     */
    private function deleteStoredLogo(?string $logoUrl): void
    {
        if (! $logoUrl) {
            return;
        }

        $parsedPath = parse_url($logoUrl, PHP_URL_PATH);
        if (! is_string($parsedPath)) {
            return;
        }

        $prefix = '/storage/';
        $position = strpos($parsedPath, $prefix);
        if ($position === false) {
            return;
        }

        $relativePath = substr($parsedPath, $position + strlen($prefix));
        if ($relativePath !== '' && Storage::disk('public')->exists($relativePath)) {
            Storage::disk('public')->delete($relativePath);
        }
    }
}
