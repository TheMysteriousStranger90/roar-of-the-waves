import { Directive, ElementRef, inject } from '@angular/core';

/**
 * Keyboard part of the WAI-ARIA tabs pattern, for a `role="tablist"` element whose children are
 * `role="tab"` buttons: Left/Right (wrapping), Home and End move focus to another tab and activate
 * it by clicking it, so the component keeps handling selection in its `(click)` handler.
 *
 * The component still renders `aria-selected`, `aria-controls` and the roving `tabindex`
 * (0 on the selected tab, -1 on the others).
 */
@Directive({
  selector: '[rotwTablistKeyboard]',
  standalone: true,
  host: { '(keydown)': 'onKeydown($event)' },
})
export class TablistKeyboardDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected onKeydown(event: KeyboardEvent): void {
    const tabs = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[role="tab"]'));
    const current = tabs.findIndex((tab) => tab.contains(event.target as Node));
    if (current === -1) return;

    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = (current + 1) % tabs.length;
        break;
      case 'ArrowLeft':
        next = (current - 1 + tabs.length) % tabs.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = tabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const target = tabs[next];
    target?.focus();
    target?.click();
  }
}
