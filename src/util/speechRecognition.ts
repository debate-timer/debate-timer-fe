// 속기 녹음의 인식 언어. 서버가 전사할 때 언어 힌트로 쓴다.
export function toRecognitionLang(language: string | undefined): string {
  return language?.startsWith('en') ? 'en-US' : 'ko-KR';
}
