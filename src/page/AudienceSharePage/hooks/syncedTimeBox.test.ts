import { describe, expect, it } from 'vitest';
import { TimeBoxInfo } from '../../../types/type';
import { applySyncedTimeBoxes, getSyncedTimeBox } from './syncedTimeBox';

describe('getSyncedTimeBox', () => {
  it('일반 타이머의 발언 시간을 꺼낸다', () => {
    expect(
      getSyncedTimeBox({
        timerType: 'NORMAL',
        sequence: 0,
        remainingTime: 10,
        isRunning: true,
        time: 120,
      }),
    ).toEqual({
      boxType: 'NORMAL',
      time: 120,
      timePerTeam: null,
      timePerSpeaking: null,
    });
  });

  it.each([60, null, undefined])(
    '자유토론 타이머의 팀별 시간과 1회 발언 시간(%s)을 꺼낸다',
    (timePerSpeaking) => {
      expect(
        getSyncedTimeBox({
          timerType: 'TIME_BASED',
          sequence: 0,
          currentTeam: 'PROS',
          remainingTime: 10,
          isRunning: true,
          timePerTeam: 300,
          timePerSpeaking,
        }),
      ).toEqual({
        boxType: 'TIME_BASED',
        time: null,
        timePerTeam: 300,
        timePerSpeaking: timePerSpeaking ?? null,
      });
    },
  );

  it('시간 설정이 없으면 null을 반환한다', () => {
    expect(
      getSyncedTimeBox({
        timerType: 'NORMAL',
        sequence: 0,
        remainingTime: 10,
        isRunning: true,
      }),
    ).toBeNull();
    expect(
      getSyncedTimeBox({
        timerType: 'TIME_BASED',
        sequence: 0,
        currentTeam: 'PROS',
        remainingTime: 10,
        isRunning: true,
        timePerSpeaking: 60,
      }),
    ).toBeNull();
  });

  it('양수가 아닌 시간 설정은 무시한다', () => {
    expect(
      getSyncedTimeBox({
        timerType: 'NORMAL',
        sequence: 0,
        remainingTime: 10,
        time: 0,
      }),
    ).toBeNull();
    expect(
      getSyncedTimeBox({
        timerType: 'TIME_BASED',
        sequence: 0,
        currentTeam: 'PROS',
        remainingTime: 10,
        timePerTeam: 300,
        timePerSpeaking: -1,
      }),
    ).toBeNull();
  });
});

describe('applySyncedTimeBoxes', () => {
  const table: TimeBoxInfo[] = [
    {
      stance: 'PROS',
      speechType: '입론',
      bell: null,
      boxType: 'NORMAL',
      time: 180,
      timePerTeam: null,
      timePerSpeaking: null,
      speaker: '홍길동',
    },
    {
      stance: 'NEUTRAL',
      speechType: '자유토론',
      bell: null,
      boxType: 'TIME_BASED',
      time: null,
      timePerTeam: 300,
      timePerSpeaking: 60,
      speaker: null,
    },
  ];

  it('알려 준 순서의 시간 설정만 덮어쓰고 발언 정보는 유지한다', () => {
    const result = applySyncedTimeBoxes(table, {
      0: {
        boxType: 'NORMAL',
        time: 120,
        timePerTeam: null,
        timePerSpeaking: null,
      },
    });

    expect(result?.[0]).toEqual({ ...table[0], time: 120 });
    expect(result?.[1]).toBe(table[1]);
  });

  it('청중 시간표에 없는 순서는 무시한다', () => {
    expect(
      applySyncedTimeBoxes(table, {
        5: {
          boxType: 'NORMAL',
          time: 120,
          timePerTeam: null,
          timePerSpeaking: null,
        },
      }),
    ).toHaveLength(2);
  });

  it('알려 준 시간 설정이 없으면 시간표를 그대로 반환한다', () => {
    expect(applySyncedTimeBoxes(table, {})).toBe(table);
    expect(applySyncedTimeBoxes(undefined, {})).toBeUndefined();
  });
});
