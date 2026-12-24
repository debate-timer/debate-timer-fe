import type { MouseEvent } from 'react';

/**
 * 마우스·터치로 누른 버튼의 포커스를 풀어, 이어서 누른 Space·Enter가 그 버튼을 다시 누르지 않고
 * 타이머 단축키로 가게 함. 키보드로 누른 클릭(`detail === 0`)은 포커스를 유지해 키보드 사용자의 위치를 지킴.
 */
export default function releasePointerFocus(event: MouseEvent<HTMLElement>) {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}
