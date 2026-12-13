import React from 'react';
import { QrCode } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { QrScannerView } from '../components/QrScannerModal.tsx';

export const ScanQrPage: React.FC = () => {
  return (
    <PublicLayout>
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="text-center space-y-2 mb-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#123D32]">
            <QrCode className="w-4 h-4" />
            PAHUNO Guest Room Access
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#171717]">
            Scan Your Room QR Code
          </h1>
          <p className="text-sm text-neutral-600">
            Scan the QR card inside your room with your camera—or upload a saved QR photo—to open in-room dining, housekeeping, Wi-Fi, and multilingual AI concierge.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E7E3DB] p-5 sm:p-6 shadow-sm">
          <QrScannerView embedded />
        </div>
      </div>
    </PublicLayout>
  );
};
