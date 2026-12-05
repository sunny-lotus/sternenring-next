// 戦いの案内をどの戦いで出すか（2026-12-06 自動改善。台本 v07 CH1-04D「森で最初の戦闘なら、そこで一度だけ基本操作を案内する。
// ブックヌックに来る前に森で戦っていれば、このシンボル戦は通常戦闘として進める」）。
// 森ではじめての戦い（ランダムでも、ブックヌックの通せんぼの魔獣でも）が、魔獣1体の案内つきの戦い（2026-12-05 サニー「一番最初の戦闘は１体に」）。
// 一度出したら記録の旗 tut.first を立て、二度と出さない。男との戦い（erde-boss）は、はじめは全部、逃げて戦い直すときは短く（回復の一言だけ。旗 tut.boss。2026-12-06 キュー763「2回目からは短く」）。

/**
 * @param {{ id?: string, battle: string }} b これから始める戦い（ランダムで案内を出すときは battle を ch1first に書きかえる）
 * @param {Record<string, any>} flags 冒険の記録の旗（案内を出したら tut.first を立てる）
 * @param {boolean} forest 森の地図か
 * @returns {'first'|'boss'|'boss-short'|''} 戦いの案内の種類
 */
export function battleTut(b, flags, forest) {
  if (b.id === 'erde-boss') { if (flags['tut.boss']) return 'boss-short'; flags['tut.boss'] = true; return 'boss'; }
  if (flags['tut.first']) return '';
  if (b.id === 'erde-tutorial' || (b.id === 'random' && forest)) {
    if (b.id === 'random') b.battle = 'ch1first';
    flags['tut.first'] = true;
    return 'first';
  }
  return '';
}
