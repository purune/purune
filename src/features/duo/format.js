export const powerText = (character) => {
  const maximum = character.max_combat_power ?? character.combat_power;
  return maximum == null
    ? '최대 전투력 —'
    : '최대 전투력 ' + Number(maximum).toLocaleString('ko-KR');
};
