import { Stance, TimeBasedStance } from './type';

// 속기록을 만든 음성 인식 방식. 새 속기록은 모두 다기기 녹음(SONIOX)이고, RPC는 크롬 실시간 인식을 쓰던 이전 속기록이다.
export type SttMode = 'RPC' | 'SONIOX';

export type TranscriptStatus = 'PROCESSING' | 'DONE' | 'FAILED';

// 시간표 기준으로 화자가 구분된 속기록 한 줄
export interface TranscriptLine {
  index: number;
  timeBoxIndex: number;
  speechType: string;
  stance: Stance;
  speaker: string | null;
  offsetMs: number;
  text: string;
}

export type EvidenceType = 'SOURCED' | 'LOGICAL' | 'VAGUE' | 'NONE';

export interface ReportArgument {
  claim: string;
  evidences: { type: EvidenceType; content: string; lineIndex: number }[];
}

export interface ReportClash {
  title: string;
  prosPosition: string;
  consPosition: string;
  advantage: TimeBasedStance | 'EVEN';
  reason: string;
  lineIndices: number[];
}

export interface ReportKeyMoment {
  lineIndex: number;
  label: string;
  reason: string;
}

export interface ReportTeamFeedback {
  strengths: string[];
  weaknesses: string[];
}

export interface DebateReport {
  prosArguments: ReportArgument[];
  consArguments: ReportArgument[];
  clashes: ReportClash[];
  keyMoments: ReportKeyMoment[];
  teamFeedback: { pros: ReportTeamFeedback; cons: ReportTeamFeedback };
}
