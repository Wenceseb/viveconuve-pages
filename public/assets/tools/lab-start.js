import { $ } from './lab-view.js';

export function setupStart(state, changes) {
  const paceLabels = {
    pace: [
      'Ritmo (min:ss/km)',
      'Escribe tu ritmo, por ejemplo 5:30. Verás su velocidad equivalente en km/h.',
    ],
    speed: [
      'Velocidad (km/h)',
      'Escribe la velocidad que quieres convertir en ritmo por kilómetro.',
    ],
    percent: [
      'Porcentaje de VAM (%)',
      'Escribe el porcentaje de velocidad indicado en tu sesión. 90 significa el 90 % de tu VAM de trabajo.',
    ],
    offset: [
      'Segundos que sumas o restas por km',
      'Un valor positivo añade segundos y hace el ritmo más lento. Un valor negativo los resta.',
    ],
  };
  const updateLabels = () => {
    const [label, help] = paceLabels[$('pace-mode').value] || [
      'Valor de intensidad, segundos, ritmo o velocidad',
      'Elige el sistema e introduce sus datos. En distancia y duración, rellena los campos de metros y tiempo.',
    ];
    $('pace-value').closest('label').firstChild.textContent = label;
    $('pace-help').textContent = help;
  };
  $('pace-mode').addEventListener('input', updateLabels);
  changes.addEventListener('restore', updateLabels);
  const input = (id, value) => {
    $(id).value = value;
    $(id).dispatchEvent(new Event('input', { bubbles: true }));
  };
  const focus = (id, help) => {
    $('start-help').textContent = help;
    $(id).focus();
  };
  $('start-five').onclick = () => {
    input('protocol', 'five');
    input('duration', '5:00');
    focus(
      'distance',
      'Escribe los metros de tu test. La duración ya está en 5:00. Después pulsa Calcular mi referencia.',
    );
  };
  $('start-known').onclick = () => {
    input('protocol', 'known');
    focus(
      'known',
      'Escribe tu VAM en km/h y pulsa Calcular mi referencia. No necesitas la fecha ni los datos del test.',
    );
  };
  $('start-pace').onclick = () => {
    input('pace-mode', 'pace');
    focus(
      'pace-value',
      'Escribe tu ritmo en min:ss por kilómetro. El resultado se actualiza al escribir; no necesitas una VAM.',
    );
  };
  $('next-percent').onclick = () => {
    input('pace-mode', 'percent');
    input('pace-value', '');
    focus(
      'pace-value',
      'Introduce el porcentaje de velocidad que quieres convertir, según tu sesión.',
    );
  };
  $('next-offset').onclick = () => {
    input('pace-mode', 'offset');
    input('pace-value', '');
    focus(
      'pace-value',
      'Introduce los segundos por kilómetro: un número positivo hace el ritmo más lento; uno negativo, más rápido.',
    );
  };
  changes.addEventListener('change', () => {
    $('start-next').hidden = !state.working;
  });
}
