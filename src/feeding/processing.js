// Seconds and tooth strokes are animation controls, not measured rates.
export const INGESTION_TIME = 1.54
export const processing = {
  seize: { span: INGESTION_TIME, strokes: 2, mode: '입판으로 끌어들이기' },
  crack: { span: 2.03, strokes: 3, mode: '껍데기 다루기', chips: true },
  detach: { span: 1.75, strokes: 1, mode: '껍데기 물어 떼기' },
  press: { span: 2.03, strokes: 2, mode: '큰 껍데기 눌러 먹기' },
  slice: { span: 1.78, strokes: 2, mode: '턱판으로 잘라 먹기', cut: true },
  whorl: { span: 1.81, strokes: 3, mode: '이빨로 당겨 자르기', cut: true },
  draw: { span: 0.78, strokes: 1, mode: '먹이 끌어 삼키기' },
  bite: { span: 1.12, strokes: 2, mode: '먹이 물어 삼키기' },
  gulp: { span: 0.49, strokes: 0, mode: '먹이 삼키기' },
}
export function handlingProfile(a, b) {
  const { process } = a.profile.feeding
  if (process === 'seize' && b.profile.shellTrial) return processing.crack
  if (process === 'detach' && b.length > a.length * 0.4) return processing.press
  return processing[process]
}
