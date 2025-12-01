// Debug utility to check token in browser console
// Usage: import { debugToken } from '@/lib/debug-token'; debugToken();

export function debugToken() {
  if (typeof window === 'undefined') {
    console.log('This function only works in the browser');
    return;
  }

  const token = localStorage.getItem('accessToken');
  
  if (!token) {
    console.log('❌ No access token found in localStorage');
    return;
  }

  console.log('✅ Token found:', token.substring(0, 20) + '...');
  
  try {
    // Decode JWT payload (without verification)
    const parts = token.split('.');
    if (parts.length !== 3) {
      console.log('❌ Invalid token format');
      return;
    }

    const payload = JSON.parse(atob(parts[1]));
    const exp = payload.exp;
    const now = Math.floor(Date.now() / 1000);
    const isExpired = exp < now;
    const expiresIn = exp - now;

    console.log('📋 Token Payload:', {
      userId: payload.sub,
      email: payload.email,
      tenantId: payload.tenantId,
      role: payload.role,
      expiresAt: new Date(exp * 1000).toLocaleString(),
      isExpired,
      expiresInSeconds: expiresIn,
      expiresInMinutes: Math.floor(expiresIn / 60),
    });

    if (isExpired) {
      console.log('⚠️ Token is EXPIRED! You need to log in again.');
    } else {
      console.log(`✅ Token is valid for ${Math.floor(expiresIn / 60)} more minutes`);
    }
  } catch (error) {
    console.error('❌ Error decoding token:', error);
  }
}

