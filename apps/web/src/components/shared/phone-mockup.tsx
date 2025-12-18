'use client';

import React from 'react';

interface PhoneMockupProps {
  type: 'sms' | 'whatsapp';
  content: string;
  className?: string;
}

/**
 * Shared Phone Mockup Component
 * Displays SMS or WhatsApp message in a realistic phone UI
 */
export function PhoneMockup({ type, content, className = '' }: PhoneMockupProps) {
  if (type === 'sms') {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <div className="relative w-full max-w-sm">
          <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-[3rem] p-3 shadow-2xl">
            {/* Phone Screen */}
            <div className="bg-white rounded-[2.5rem] overflow-hidden">
              {/* Status Bar */}
              <div className="bg-gray-100 px-6 py-3 flex items-center justify-between text-xs">
                <span className="font-medium">9:41 AM</span>
                <div className="flex items-center gap-1">
                  <div className="w-4 h-3 bg-gray-400 rounded-sm"></div>
                  <div className="w-4 h-3 bg-gray-400 rounded-sm"></div>
                  <div className="w-4 h-3 bg-gray-400 rounded-sm"></div>
                </div>
              </div>

              {/* Message */}
              <div className="p-4 min-h-[400px] bg-gray-50">
                <div className="flex justify-start mb-4">
                  <div className="bg-white rounded-2xl rounded-tl-none px-4 py-3 shadow-sm max-w-[85%]">
                    <p className="text-sm whitespace-pre-wrap break-words">{content || 'No content'}</p>
                    <p className="text-xs text-gray-400 mt-1">Just now</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (type === 'whatsapp') {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <div className="relative w-full max-w-sm">
          <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-[3rem] p-3 shadow-2xl">
            {/* Phone Screen */}
            <div className="bg-[#e5ddd5] rounded-[2.5rem] overflow-hidden">
              {/* WhatsApp Header */}
              <div className="bg-[#128C7E] px-4 py-3 flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-300 rounded-full"></div>
                <div className="flex-1">
                  <p className="text-white font-medium text-sm">Contact Name</p>
                  <p className="text-green-100 text-xs">Online</p>
                </div>
              </div>

              {/* Chat Background */}
              <div 
                className="p-4 min-h-[400px]"
                style={{
                  backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'100\' height=\'100\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M0 0h100v100H0z\' fill=\'%23e5ddd5\'/%3E%3Cpath d=\'M20 20h10v10H20zM40 40h10v10H40z\' fill=\'%23d9d9d9\' fill-opacity=\'.1\'/%3E%3C/svg%3E")',
                }}
              >
                <div className="flex justify-start mb-4">
                  <div className="bg-white rounded-lg rounded-tl-none px-3 py-2 shadow-sm max-w-[85%]">
                    <p className="text-sm whitespace-pre-wrap break-words">{content || 'No content'}</p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <p className="text-xs text-gray-400">Just now</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

