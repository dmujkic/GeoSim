import { Component, computed, input } from '@angular/core';
import { MAP_NOTICE_URL } from '../config';
import { reportErrorUrl } from '../shared/report-url';
import { t } from '../i18n/language';

@Component({
  selector: 'app-about-panel',
  template: `
    <h3>{{ t().about.title }}</h3>
    <p>{{ t().about.what }}</p>

    <h3>{{ t().about.research }}</h3>
    <p>{{ t().about.researchHow }}</p>
    <p>{{ t().about.researchSources(contentVersion()) }}</p>
    @if (t().about.translation; as translation) {
      <p>{{ translation }}</p>
    }

    <h3>{{ t().about.map }}</h3>
    <p>{{ t().about.mapFrom[0] }}<strong>CShapes 2.0</strong>{{ t().about.mapFrom[1] }}</p>
    <p class="citation">
      Schvitz, Guy, Seraina Rüegger, Luc Girardin, Lars-Erik Cederman, Nils Weidmann, and Kristian Skrede Gleditsch. 2022.
      “Mapping The International System, 1886-2017: The CShapes 2.0 Dataset.” <em>Journal of Conflict Resolution</em> 66(1): 144–61.
      <a href="https://icr.ethz.ch/data/cshapes/" target="_blank" rel="noopener">https://icr.ethz.ch/data/cshapes/</a>
    </p>
    <p>
      {{ t().about.licence }}<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">https://creativecommons.org/licenses/by-nc-sa/4.0/</a>.{{ t().about.mapHow }}<a [href]="noticeUrl" target="_blank" rel="noopener">{{ t().about.mapNotice }}</a>.
    </p>

    <h3>{{ t().about.mistake }}</h3>
    <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">{{ t().common.reportError }}</a> {{ t().about.mistakeHow }}</p>
  `,
})
export class AboutPanel {
  protected readonly t = t;
  readonly contentVersion = input.required<string>();

  protected readonly noticeUrl = MAP_NOTICE_URL;
  protected readonly reportUrl = computed(() => reportErrorUrl(this.contentVersion()));
}
