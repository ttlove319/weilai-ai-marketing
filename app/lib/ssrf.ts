import ip from 'ip';
import { URL } from 'url';

export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    
    // Allow only http and https
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return false;
    }

    const hostname = parsed.hostname;

    // Check if it's an IP address
    if (ip.isV4Format(hostname) || ip.isV6Format(hostname)) {
      // Reject private IPs
      if (ip.isPrivate(hostname)) {
        return false;
      }
    } else {
        // For domain names, we can't easily resolve them synchronously to check IP without async DNS.
        // But preventing localhost/127.0.0.1 is a good start.
        if (hostname === 'localhost') return false;
        
        // Note: A robust SSRF protection requires DNS resolution of the hostname 
        // and checking the resolved IP. 
        // However, doing that for every request might be slow or complex to implement correctly 
        // (handling DNS rebinding attacks etc.).
        // For now, blocking obvious localhost and using a library if possible is good.
    }
    
    return true;
  } catch (e) {
    return false;
  }
}

// Enhanced version that resolves DNS (async) to prevent DNS Rebinding
import dns from 'dns/promises';

export async function validateUrl(url: string): Promise<boolean> {
  try {
    if (!isSafeUrl(url)) return false;

    const parsed = new URL(url);
    const hostname = parsed.hostname;

    // Skip DNS lookup if it's already an IP (checked in isSafeUrl)
    if (ip.isV4Format(hostname) || ip.isV6Format(hostname)) {
       return true; 
    }

    // Resolve DNS
    try {
      const addresses = await dns.resolve(hostname);
      for (const addr of addresses) {
        if (ip.isPrivate(addr)) {
          return false;
        }
      }
    } catch (e) {
      // If DNS resolution fails, it might be safe or broken. 
      // Let's assume broken means we can't fetch it anyway.
      return false;
    }

    return true;
  } catch (e) {
    return false;
  }
}
