import { http, HttpResponse } from 'msw';
import { ApiUrl } from '../../../apis/endpoints';
import { server } from '../../../mocks/server';
import {
  DEFAULT_TIMER_CONTROL_SETTINGS,
  TimerControlLayout,
} from '../../../types/timerControl';

/**
 * 테스트에서 타이머 조작부 레이아웃을 고정함.
 * 비회원은 브라우저 저장소, 회원은 설정 조회 응답으로 같은 레이아웃을 받게 함.
 * `localStorage.clear()` 뒤에 호출해야 함.
 */
export function setTimerControlLayoutForTest(layout: TimerControlLayout) {
  localStorage.setItem('guest-settings-timer-control-layout', layout);
  server.use(
    http.get(`${ApiUrl.member}/settings`, () =>
      HttpResponse.json({
        language: null,
        volume: 0.5,
        timerControl: { ...DEFAULT_TIMER_CONTROL_SETTINGS, layout },
      }),
    ),
  );
}
