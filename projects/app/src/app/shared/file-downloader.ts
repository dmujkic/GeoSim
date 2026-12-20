import { Injectable } from '@angular/core';

/** Offers text to the player as a file download. A service so tests can replace it. */
@Injectable({ providedIn: 'root' })
export class FileDownloader {
  save(filename: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
