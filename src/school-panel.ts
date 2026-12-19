import { buildingCapacity, buildingName, type Building } from './definitions';
import { demolitionControls } from './demolition-controls';
import { DAYS_PER_YEAR } from './game-time';
import { buildingIcon } from './icons';
import type { Settlement } from './settlement';
import { isCarrier, type Settler } from './settlers';
import { canStudySkill, isSkill, SKILLS, SKILL_NAMES, skillProgress, studySpeed } from './skills';

function refreshStudyProgress(panel: HTMLElement, students: Settler[]) {
  for (const student of students) {
    const row = panel.querySelector(`[data-study-progress="${student.id}"]`);
    if (!row || !student.study) continue;
    const { level, days } = skillProgress(student, student.study);
    const description = row.querySelector('[data-study-level]')!;
    const progress = row.querySelector('progress')!;
    const count = row.querySelector('[data-study-days]')!;
    const label = `${SKILL_NAMES[student.study]} · úroveň ${level}`;
    const practice = `${days} / ${DAYS_PER_YEAR} dní praxe`;
    if (description.textContent !== label) description.textContent = label;
    if (progress.value !== days) progress.value = days;
    if (count.textContent !== practice) count.textContent = practice;
  }
}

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
      students.map((p) => [p.id, p.study, p.sheltered]),
    ]);
    if (panel?.dataset.stamp === stamp) {
      refreshStudyProgress(panel, students);
      return;
    }

    host.innerHTML = `<section id="building-detail"><h2 class="building-heading">${buildingIcon(building.upgraded ? 'academy' : 'school')}${buildingName(building)}</h2>
      <div id="school-detail"><p class="section-hint">${students.length} / ${capacity} žáků · ${studySpeed(building.upgraded)}× rychlejší získávání praxe</p>
        ${students
          .map((p) => {
            const studying = p.sheltered === building.id;
            return `<div class="school-student"><div class="school-study-info" ${studying ? `data-study-progress="${p.id}"` : ''}>
              <strong>${p.name}</strong><small data-study-level>${SKILL_NAMES[p.study!]} · na cestě</small>
              ${studying ? `<progress max="${DAYS_PER_YEAR}" value="0" aria-label="Postup k další úrovni · ${p.name}"></progress><small data-study-days></small>` : ''}
              </div><button type="button" data-stop-study="${p.id}" aria-label="Ukončit studium · ${p.name}">Ukončit</button></div>`;
          })
          .join('')}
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
    refreshStudyProgress(panel, students);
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
