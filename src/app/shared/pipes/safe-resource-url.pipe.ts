import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

const ALLOWED_ORIGIN = 'https://w.soundcloud.com';

function originOf(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

@Pipe({ name: 'safeResourceUrl', standalone: true })
export class SafeResourceUrlPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(value: string): SafeResourceUrl | null {
    // Compare parsed origins: a prefix check would also accept `https://w.soundcloud.com.evil.example`.
    if (originOf(value) !== ALLOWED_ORIGIN) {
      console.warn('[SafeResourceUrlPipe] blocked non-allowlisted URL', value);
      return null;
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(value);
  }
}
