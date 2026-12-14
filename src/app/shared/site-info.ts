import { Component, ElementRef, viewChild } from '@angular/core';
import { TranslatePipe } from '../core/i18n/translate.pipe';

@Component({
  selector: 'app-site-info',
  imports: [TranslatePipe],
  templateUrl: './site-info.html',
  styleUrl: './site-info.scss',
})
export class SiteInfo {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('siteInfo');

  showModal() {
    this.dialog().nativeElement.showModal();
  }
}
