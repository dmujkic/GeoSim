import { Component, computed, input } from '@angular/core';
import { MAP_NOTICE_URL } from '../config';
import { reportErrorUrl } from '../shared/report-url';

@Component({
  selector: 'app-about-panel',
  template: `
    <h3>About GeoSim</h3>
    <p>
      GeoSim is a free, non-commercial game for learning how the post-war world was shaped. You make the decisions of the people
      who really faced each crisis, see what happened instead, and compare your world with history.
    </p>

    <h3>About our research</h3>
    <p>
      Every event is researched and drafted by an AI model from cited sources: official histories such as the U.S. State
      Department's Office of the Historian, UN and archive documents, scholarly sources and reputable encyclopedias. A separate
      AI fact-check pass then opens each source again and checks each claim. Unsupported claims are corrected or removed, and claims
      historians disagree about move to the "Historians debate" section. Only events that pass this check reach this site.
      Events of 1950–1955 were checked by a separate AI agent that saw only the drafts and their sources. Events of 1945–1949 were
      checked by the same AI session that drafted them, not an independent reviewer; an independent re-check is planned.
    </p>
    <p>
      Every event lists its sources. Alternatives marked "What if" are speculative; the others were really debated at the time.
      When an error is reported, the correction is checked the same way and released as a new content version. You are playing
      content version {{ contentVersion() }}.
    </p>

    <h3>Map data</h3>
    <p>The country borders are derived from <strong>CShapes 2.0</strong> by the International Conflict Research group at ETH Zürich:</p>
    <p class="citation">
      Schvitz, Guy, Seraina Rüegger, Luc Girardin, Lars-Erik Cederman, Nils Weidmann, and Kristian Skrede Gleditsch. 2022.
      “Mapping The International System, 1886-2017: The CShapes 2.0 Dataset.” <em>Journal of Conflict Resolution</em> 66(1): 144–61.
      <a href="https://icr.ethz.ch/data/cshapes/" target="_blank" rel="noopener">https://icr.ethz.ch/data/cshapes/</a>
    </p>
    <p>
      Licence: Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0),
      <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">https://creativecommons.org/licenses/by-nc-sa/4.0/</a>.
      GeoSim makes one map per phase, keeping only the units that exist during that phase (from September 1945 onwards), reduces
      their dates to months, keeps only their code, name and dates, and simplifies the shapes. The derived maps are shared under the
      same licence; see the
      <a [href]="noticeUrl" target="_blank" rel="noopener">map data notice</a>.
    </p>

    <h3>Found a mistake?</h3>
    <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">Report an error</a> (opens a GitHub issue form; you need a free GitHub account).</p>
  `,
})
export class AboutPanel {
  readonly contentVersion = input.required<string>();

  protected readonly noticeUrl = MAP_NOTICE_URL;
  protected readonly reportUrl = computed(() => reportErrorUrl(this.contentVersion()));
}
