// 每个汉字计一字，连续的英文或数字计一词。
export function countWords(text: string) {
  return text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{N}]+|[\p{L}]/gu)?.length ?? 0;
}

export function minutes(words: number) {
  return Math.ceil(words / 300);
}
