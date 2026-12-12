import type { Contact } from './voiceCommand';

// Parse standard .vcf (vCard 2.1 / 3.0 / 4.0) exported from Android / Google Contacts / iPhone
export function parseVCardFile(vcfText: string): Array<{ name: string; number: string; label?: string }> {
  const unfolded = vcfText.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const cards = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const imported: Array<{ name: string; number: string; label?: string }> = [];

  for (const rawCard of cards) {
    const lines = rawCard.split(/\r?\n/);
    let fullName = '';
    const numbers: Array<{ number: string; label?: string }> = [];

    for (const line of lines) {
      const upper = line.toUpperCase();
      if (upper.startsWith('FN')) {
        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1) {
          fullName = decodeVCardValue(line.slice(0, colonIdx), line.slice(colonIdx + 1)).trim();
        }
      } else if (!fullName && upper.startsWith('N:') || upper.startsWith('N;')) {
        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1) {
          const parts = line
            .slice(colonIdx + 1)
            .split(';')
            .map((p) => p.trim())
            .filter(Boolean);
          if (parts.length >= 2) {
            fullName = `${parts[1]} ${parts[0]}`.trim();
          } else if (parts.length === 1) {
            fullName = parts[0];
          }
        }
      } else if (upper.startsWith('TEL')) {
        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1) {
          const meta = line.slice(0, colonIdx).toUpperCase();
          const num = line.slice(colonIdx + 1).trim();
          if (num) {
            let label = 'mobile';
            if (meta.includes('HOME')) label = 'home';
            else if (meta.includes('WORK')) label = 'work';
            numbers.push({ number: num, label });
          }
        }
      }
    }

    for (const entry of numbers) {
      const cleanName = fullName || entry.number;
      imported.push({
        name: cleanName,
        number: entry.number,
        label: entry.label,
      });
    }
  }

  return imported;
}

function decodeVCardValue(header: string, value: string): string {
  if (!header.toUpperCase().includes('QUOTED-PRINTABLE')) {
    return value.replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/gi, ' ');
  }
  try {
    const cleaned = value.replace(/=\r?\n/g, '');
    const bytes: number[] = [];
    for (let i = 0; i < cleaned.length; i++) {
      if (cleaned[i] === '=' && i + 2 < cleaned.length) {
        const hex = cleaned.slice(i + 1, i + 3);
        const parsed = parseInt(hex, 16);
        if (!Number.isNaN(parsed)) {
          bytes.push(parsed);
          i += 2;
          continue;
        }
      }
      bytes.push(cleaned.charCodeAt(i));
    }
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return value;
  }
}

export function exportContactsToVCard(contacts: Contact[]): void {
  const lines: string[] = [];
  for (const c of contacts) {
    lines.push('BEGIN:VCARD');
    lines.push('VERSION:3.0');
    lines.push(`FN:${c.name}`);
    lines.push(`TEL;TYPE=${(c.label || 'CELL').toUpperCase()}:${c.number}`);
    lines.push('END:VCARD');
  }
  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'iDialer-contacts.vcf';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Native Android Chrome Contact Picker API (lets users pick real phone contacts directly)
export function supportsDeviceContactPicker(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as unknown as {
    contacts?: { select?: (props: string[], opts?: { multiple?: boolean }) => Promise<unknown[]> };
  };
  return typeof nav.contacts?.select === 'function';
}

export async function pickContactsFromDevice(): Promise<Array<{ name: string; number: string }>> {
  const nav = navigator as unknown as {
    contacts?: {
      select?: (
        props: string[],
        opts?: { multiple?: boolean }
      ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
    };
  };
  if (!nav.contacts?.select) return [];

  const picked = await nav.contacts.select(['name', 'tel'], { multiple: true });
  const results: Array<{ name: string; number: string }> = [];
  for (const item of picked) {
    const name = item.name?.[0]?.trim() || '';
    for (const tel of item.tel ?? []) {
      const cleanTel = tel.trim();
      if (cleanTel) {
        results.push({ name: name || cleanTel, number: cleanTel });
      }
    }
  }
  return results;
}

// Real system dial trigger via tel: URI (opens phone dialer / SIM call directly on mobile)
export function triggerSystemPhoneCall(rawNumber: string): void {
  const sanitized = rawNumber.replace(/[^\d+*#]/g, '');
  if (!sanitized) return;
  const link = document.createElement('a');
  link.href = `tel:${sanitized}`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function triggerSystemSms(rawNumber: string): void {
  const sanitized = rawNumber.replace(/[^\d+]/g, '');
  if (!sanitized) return;
  const link = document.createElement('a');
  link.href = `sms:${sanitized}`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildWhatsAppUrl(rawNumber: string): string {
  const digits = rawNumber.replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountry}`;
}
