import { buildingCapacity, buildingName, type Building } from './definitions';
import { demolitionControls } from './demolition-controls';
import { buildingIcon } from './icons';
import type { Settlement } from './settlement';
import { isCarrier, type Settler } from './settlers';
import { canStudySkill, isSkill, SKILLS, SKILL_NAMES, skillLevel, studySpeed } from './skills';

export function createSchoolPanel() {
  let schoolId = '';
  let selected = '';
  let error = '';

  function renderSchool(
    settlement: Settlement,
    people: Settler[],
    building: Building,
    upgrade: string,
  ) {
    const host = document.querySelector('#context-content')!;
    let panel = host.querySelector<HTMLElement>('#school-detail');
    if (schoolId !== building.id || !panel) {
      schoolId = building.id;
      selected = '';
      error = '';
    }

    const capacity = buildingCapacity('school', building.upgraded);
    const students = settlement.schoolStudents(building);
    const candidates = people.filter((p) => p.health > 0 && !isCarrier(p) && !p.tower && !p.study);
    const candidate = candidates.find((p) => p.id === selected);
    const stamp = JSON.stringify([
      building.id,
      building.upgraded,
      upgrade,
      selected,
      error,
      candidates.map((p) => p.id),
      students.map((p) => [p.id, p.study, p.sheltered, skillLevel(p, p.study!)]),
    ]);
    if (panel?.dataset.stamp === stamp) return;

    host.innerHTML = `<section id="building-detail"><h2 class="building-heading">${buildingIcon(building.upgraded ? 'academy' : 'school')}${buildingName(building)}</h2>
      <div id="school-detail"><p class="section-hint">${students.length} / ${capacity} žáků · ${studySpeed(building.upgraded)}× rychlejší získávání praxe</p>
        ${students.map((p) => `<div class="school-student"><span><strong>${p.name}</strong><small>${SKILL_NAMES[p.study!]} · ${p.sheltered ? `úroveň ${skillLevel(p, p.study!)}` : 'na cestě'}</small></span><button type="button" data-stop-study="${p.id}" aria-label="Ukončit studium · ${p.name}">Ukončit</button></div>`).join('')}
        ${
          students.length < capacity && candidates.length
            ? `
          <h3>Vyber postavu</h3><div class="school-roster">${candidates.map((p) => `<button type="button" data-study-person="${p.id}" aria-pressed="${p.id === selected}">${p.name}</button>`).join('')}</div>
          ${candidate ? `<h3>Dovednost pro ${candidate.name}</h3><div class="school-choices">${SKILLS.map((skill) => `<button type="button" data-study-skill="${skill}" ${canStudySkill(candidate, skill) ? '' : 'disabled'}>${SKILL_NAMES[skill]}</button>`).join('')}</div>` : ''}
        `
            : ''
        }
        ${error ? `<p class="section-hint" role="status">${error}</p>` : ''}
        ${upgrade}${demolitionControls(building, true)}</div></section>`;
    panel = host.querySelector<HTMLElement>('#school-detail')!;
    panel.dataset.stamp = stamp;
    panel.addEventListener('click', (event) => {
      const target = event.target as Element;
      const button = target.closest<HTMLButtonElement>(
        '[data-study-person], [data-study-skill], [data-stop-study]',
      );
      if (!button) return;
      error = '';
      const { studyPerson, studySkill, stopStudy } = button.dataset;
      if (studyPerson) selected = studyPerson;
      if (candidate && studySkill && isSkill(studySkill)) {
        if (settlement.sendToSchool(candidate, building, studySkill)) selected = '';
        else error = 'Postavu se nepodařilo poslat do školy.';
      }
      if (stopStudy) {
        const student = settlement.schoolStudents(building).find((p) => p.id === stopStudy);
        if (student) settlement.setAction(student, 'move');
      }
      renderSchool(settlement, people, building, upgrade);
    });
  }
  return renderSchool;
}
