import { useState } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetTooltipCoordinator } from '../../../components/Tooltip/tooltipCoordinator';
import { GlobalPortal } from '../../../util/GlobalPortal';
import shouldIgnoreTimerHotkey from '../hooks/shouldIgnoreTimerHotkey';
import { createEmptyTimeoutUsage } from '../../../util/timeoutUsage';
import TimeoutTimerModal, { TimeoutTimerModalProps } from './TimeoutTimerModal';

type UsageProps = Pick<
  TimeoutTimerModalProps,
  'usage' | 'teamNames' | 'onUsageStart' | 'onUsageElapse' | 'onUsageEdit'
>;

function createUsageProps(overrides: Partial<UsageProps> = {}): UsageProps {
  return {
    usage: createEmptyTimeoutUsage(),
    teamNames: { PROS: '찬성', CONS: '반대' },
    onUsageStart: vi.fn(),
    onUsageElapse: vi.fn(),
    onUsageEdit: vi.fn(),
    ...overrides,
  };
}

function renderWithPortal(
  props: Omit<TimeoutTimerModalProps, keyof UsageProps> & Partial<UsageProps>,
) {
  return render(
    <GlobalPortal.Provider>
      <TimeoutTimerModal {...createUsageProps()} {...props} />
    </GlobalPortal.Provider>,
  );
}

describe('작전 시간 모달(TimeoutTimerModal)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    resetTooltipCoordinator();
  });

  it('모달이 열리면 00:00 원형 타이머와 제어 버튼을 렌더링한다', () => {
    renderWithPortal({
      isOpen: true,
      onClose: vi.fn(),
    });

    const dialog = screen.getByRole('dialog', { name: '작전 시간' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '00:00',
    );

    expect(
      within(dialog).getByRole('button', { name: '작전 시간 닫기' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: '-1분' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: '-30초' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: '작전 시간 재생' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: '+30초' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: '+1분' }),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByTestId('timeout-circular-timer'),
    ).toContainElement(screen.getByTestId('timeout-digital-display'));
  });

  it('0초일 때는 재생 버튼과 차감 버튼이 비활성화되며 +30초·+1분으로 시간을 추가하면 재생할 수 있다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));

    renderWithPortal({
      isOpen: true,
      onClose: vi.fn(),
    });

    const decreaseMinuteButton = screen.getByRole('button', { name: '-1분' });
    const decreaseHalfButton = screen.getByRole('button', { name: '-30초' });
    const playButton = screen.getByRole('button', { name: '작전 시간 재생' });
    const increaseHalfButton = screen.getByRole('button', { name: '+30초' });
    const increaseMinuteButton = screen.getByRole('button', { name: '+1분' });

    expect(decreaseMinuteButton).toBeDisabled();
    expect(decreaseHalfButton).toBeDisabled();
    expect(playButton).toBeDisabled();

    fireEvent.click(increaseHalfButton, { detail: 1 });
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '00:30',
    );
    expect(screen.getByRole('button', { name: '-1분' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '-30초' })).toBeEnabled();
    const enabledPlayButton = screen.getByRole('button', {
      name: '작전 시간 재생',
    });
    expect(enabledPlayButton).toBeEnabled();

    fireEvent.click(increaseMinuteButton, { detail: 1 });
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '01:30',
    );

    fireEvent.click(enabledPlayButton);
    const pauseButton = screen.getByRole('button', {
      name: '작전 시간 일시정지',
    });
    expect(pauseButton).toHaveAttribute('aria-pressed', 'true');

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '01:28',
    );
  });

  it('실행 중 0초에 도달하면 타이머만 정지하고 onClose를 호출하지 않은 채 모달 오픈 상태를 유지한다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
    const handleClose = vi.fn();

    renderWithPortal({
      isOpen: true,
      onClose: handleClose,
      initialSeconds: 2,
    });

    fireEvent.click(screen.getByRole('button', { name: '작전 시간 재생' }));

    act(() => {
      vi.advanceTimersByTime(2200);
    });

    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '00:00',
    );
    const playButton = screen.getByRole('button', { name: '작전 시간 재생' });
    expect(playButton).toBeDisabled();
    expect(playButton).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.getByRole('dialog', { name: '작전 시간' }),
    ).toBeInTheDocument();
    expect(handleClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(
      screen.getByRole('dialog', { name: '작전 시간' }),
    ).toBeInTheDocument();
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('모달이 열린 동안 Space·KeyR 단축키로 작전 시간 재생/일시정지·초기화가 동작하며 shouldIgnoreTimerHotkey가 true를 반환해 주 타이머 단축키 전달을 차단한다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
    const parentHotkeySpy = vi.fn();

    const handleParentKeyDown = (event: KeyboardEvent) => {
      if (!shouldIgnoreTimerHotkey(event)) {
        parentHotkeySpy(event.code);
      }
    };
    window.addEventListener('keydown', handleParentKeyDown);

    try {
      renderWithPortal({
        isOpen: true,
        onClose: vi.fn(),
        initialSeconds: 30,
      });

      // 마우스 클릭(detail > 0) 후 모달 본문으로 포커스가 이동해 직후 Space가 재생/일시정지로 동작함
      const increaseHalfButton = screen.getByRole('button', { name: '+30초' });
      act(() => {
        increaseHalfButton.focus();
      });
      fireEvent.click(increaseHalfButton, { detail: 1 });
      expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
        '01:00',
      );
      expect(increaseHalfButton).not.toHaveFocus();

      const activeTarget = document.activeElement ?? window;
      fireEvent.keyDown(activeTarget, { code: 'Space' });
      expect(
        screen.getByRole('button', { name: '작전 시간 일시정지' }),
      ).toHaveAttribute('aria-pressed', 'true');

      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
        '00:58',
      );

      fireEvent.keyDown(activeTarget, { code: 'Space' });
      expect(
        screen.getByRole('button', { name: '작전 시간 재생' }),
      ).toHaveAttribute('aria-pressed', 'false');

      fireEvent.keyDown(activeTarget, { code: 'KeyR' });
      expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
        '00:00',
      );
      expect(
        screen.getByRole('dialog', { name: '작전 시간' }),
      ).toBeInTheDocument();

      // 버튼에 포커스가 있을 때 Space는 모달 재생 단축키가 가로채지 않고 버튼 기본 동작에 위임함
      act(() => {
        increaseHalfButton.focus();
      });
      fireEvent.keyDown(increaseHalfButton, { code: 'Space' });
      expect(increaseHalfButton).toHaveFocus();
      expect(
        screen.getByRole('button', { name: '작전 시간 재생' }),
      ).toHaveAttribute('aria-pressed', 'false');

      expect(parentHotkeySpy).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', handleParentKeyDown);
    }
  });

  it('키보드 Enter로 시간 조절 버튼을 실행하면 버튼 포커스를 유지하고 마우스 클릭 시에만 본문으로 포커스를 옮긴다', async () => {
    const user = userEvent.setup();

    renderWithPortal({
      isOpen: true,
      onClose: vi.fn(),
    });

    const increaseHalfButton = screen.getByRole('button', { name: '+30초' });
    act(() => {
      increaseHalfButton.focus();
    });
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '00:30',
    );
    expect(increaseHalfButton).toHaveFocus();

    await user.click(increaseHalfButton);
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '01:00',
    );
    expect(increaseHalfButton).not.toHaveFocus();

    await user.keyboard(' ');
    expect(
      screen.getByRole('button', { name: '작전 시간 일시정지' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('닫기 버튼 클릭·Escape 입력·배경 클릭 시 onClose가 호출되고 다시 열었을 때 00:00 초기 상태로 시작한다', async () => {
    const user = userEvent.setup();
    const handleClose = vi.fn();

    function ControlledModal() {
      const [isOpen, setIsOpen] = useState(true);

      return (
        <GlobalPortal.Provider>
          <button type="button" onClick={() => setIsOpen(true)}>
            작전 시간 다시 열기
          </button>
          <TimeoutTimerModal
            {...createUsageProps()}
            isOpen={isOpen}
            onClose={() => {
              handleClose();
              setIsOpen(false);
            }}
          />
        </GlobalPortal.Provider>
      );
    }

    render(<ControlledModal />);

    await user.click(screen.getByRole('button', { name: '+1분' }));
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '01:00',
    );

    // 1. 닫기 버튼 클릭
    await user.click(screen.getByRole('button', { name: '작전 시간 닫기' }));
    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 다시 열었을 때 00:00으로 초기화됨
    await user.click(
      screen.getByRole('button', { name: '작전 시간 다시 열기' }),
    );
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '00:00',
    );

    // 2. Escape 입력
    await user.keyboard('{Escape}');
    expect(handleClose).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 3. 배경 오버레이 클릭
    await user.click(
      screen.getByRole('button', { name: '작전 시간 다시 열기' }),
    );
    const dialog = screen.getByRole('dialog', { name: '작전 시간' });
    const overlay = dialog.parentElement!;
    expect(overlay).toHaveAttribute('data-timer-overlay');
    fireEvent.click(overlay);
    expect(handleClose).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('pauseRevision이 증가하면 실행 중인 작전 시간 타이머를 일시정지한다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));

    const { rerender } = render(
      <GlobalPortal.Provider>
        <TimeoutTimerModal
          {...createUsageProps()}
          isOpen
          onClose={vi.fn()}
          initialSeconds={20}
          pauseRevision={0}
        />
      </GlobalPortal.Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '작전 시간 재생' }));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '00:18',
    );

    rerender(
      <GlobalPortal.Provider>
        <TimeoutTimerModal
          {...createUsageProps()}
          isOpen
          onClose={vi.fn()}
          initialSeconds={20}
          pauseRevision={1}
        />
      </GlobalPortal.Provider>,
    );

    expect(
      screen.getByRole('button', { name: '작전 시간 재생' }),
    ).toHaveAttribute('aria-pressed', 'false');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('timeout-digital-display')).toHaveTextContent(
      '00:18',
    );
  });

  describe('팀별 작전 시간 기록', () => {
    it('팀을 고르지 않고 재생하면 사용 기록을 남기지 않는다', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
      const usageProps = createUsageProps();
      renderWithPortal({ isOpen: true, onClose: vi.fn(), ...usageProps });

      fireEvent.click(screen.getByRole('button', { name: '+30초' }));
      fireEvent.click(screen.getByRole('button', { name: '작전 시간 재생' }));
      act(() => {
        vi.advanceTimersByTime(3000);
      });

      expect(usageProps.onUsageStart).not.toHaveBeenCalled();
      expect(usageProps.onUsageElapse).not.toHaveBeenCalled();
    });

    it('팀을 고르고 재생하면 모달을 연 동안 팀별 한 번만 횟수를 올리고 흐른 시간을 그 팀에 누적한다', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
      const usageProps = createUsageProps();
      renderWithPortal({ isOpen: true, onClose: vi.fn(), ...usageProps });

      const consSelect = screen.getByRole('button', {
        name: '반대 팀 작전 시간 선택',
      });
      fireEvent.click(consSelect);
      expect(consSelect).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(screen.getByRole('button', { name: '+1분' }));
      fireEvent.click(screen.getByRole('button', { name: '작전 시간 재생' }));
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      fireEvent.click(
        screen.getByRole('button', { name: '작전 시간 일시정지' }),
      );
      fireEvent.click(screen.getByRole('button', { name: '작전 시간 재생' }));
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      expect(usageProps.onUsageStart).toHaveBeenCalledTimes(1);
      expect(usageProps.onUsageStart).toHaveBeenCalledWith('CONS');
      const elapsed = vi
        .mocked(usageProps.onUsageElapse)
        .mock.calls.reduce((sum, [team, seconds]) => {
          expect(team).toBe('CONS');
          return sum + seconds;
        }, 0);
      expect(elapsed).toBe(3);
    });

    it('정지·재개를 반복해도 1초 미만 사용분을 모아 정수 초로 누적한다', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
      const usageProps = createUsageProps();
      renderWithPortal({ isOpen: true, onClose: vi.fn(), ...usageProps });

      fireEvent.click(
        screen.getByRole('button', { name: '찬성 팀 작전 시간 선택' }),
      );
      fireEvent.click(screen.getByRole('button', { name: '+1분' }));
      for (let i = 0; i < 2; i += 1) {
        fireEvent.click(screen.getByRole('button', { name: '작전 시간 재생' }));
        act(() => {
          vi.advanceTimersByTime(1900);
        });
        fireEvent.click(
          screen.getByRole('button', { name: '작전 시간 일시정지' }),
        );
      }

      const calls = vi.mocked(usageProps.onUsageElapse).mock.calls;
      expect(calls.every(([, seconds]) => Number.isInteger(seconds))).toBe(
        true,
      );
      expect(calls.reduce((sum, [, seconds]) => sum + seconds, 0)).toBe(3);
    });

    it('작전 시간이 흐르는 동안에는 팀 선택을 바꿀 수 없다', () => {
      vi.useFakeTimers();
      renderWithPortal({ isOpen: true, onClose: vi.fn() });

      fireEvent.click(
        screen.getByRole('button', { name: '찬성 팀 작전 시간 선택' }),
      );
      fireEvent.click(screen.getByRole('button', { name: '+30초' }));
      fireEvent.click(screen.getByRole('button', { name: '작전 시간 재생' }));

      expect(
        screen.getByRole('button', { name: '반대 팀 작전 시간 선택' }),
      ).toBeDisabled();
      expect(
        screen.getByRole('button', { name: '찬성 팀 작전 시간 선택' }),
      ).toBeDisabled();
    });

    it('시간표의 팀 이름을 표시하고 진영 이름과 다르면 진영을 함께 표시한다', () => {
      renderWithPortal({
        isOpen: true,
        onClose: vi.fn(),
        teamNames: { PROS: '한빛', CONS: '반대' },
      });

      const prosCard = screen
        .getByRole('button', { name: '한빛 팀 작전 시간 선택' })
        .closest('div') as HTMLElement;
      expect(within(prosCard).getByText('한빛 팀')).toBeInTheDocument();
      expect(within(prosCard).getByText('찬성')).toBeInTheDocument();

      const consCard = screen
        .getByRole('button', { name: '반대 팀 작전 시간 선택' })
        .closest('div') as HTMLElement;
      expect(within(consCard).queryByText(/^반대$/)).not.toBeInTheDocument();
    });

    it('기록된 사용 횟수와 누적 사용 시간을 팀별로 표시한다', () => {
      renderWithPortal({
        isOpen: true,
        onClose: vi.fn(),
        usage: {
          PROS: { count: 2, seconds: 75 },
          CONS: { count: 0, seconds: 0 },
        },
      });

      expect(
        screen.getByRole('button', { name: '찬성 팀 사용 횟수 2회 수정' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', {
          name: '찬성 팀 누적 사용 시간 1분 15초 수정',
        }),
      ).toBeInTheDocument();
    });

    it('사용 횟수를 눌러 수정하고 Enter로 저장하며 Escape는 모달을 닫지 않고 수정만 취소한다', async () => {
      const user = userEvent.setup();
      const handleClose = vi.fn();
      const usageProps = createUsageProps();
      renderWithPortal({ isOpen: true, onClose: handleClose, ...usageProps });

      await user.click(
        screen.getByRole('button', { name: '찬성 팀 사용 횟수 0회 수정' }),
      );
      const countInput = screen.getByRole('spinbutton', {
        name: '찬성 팀 사용 횟수',
      });
      expect(countInput).toHaveFocus();
      await user.clear(countInput);
      await user.type(countInput, '5{Enter}');

      expect(usageProps.onUsageEdit).toHaveBeenCalledWith('PROS', {
        count: 5,
      });

      await user.click(
        screen.getByRole('button', { name: '반대 팀 사용 횟수 0회 수정' }),
      );
      await user.type(
        screen.getByRole('spinbutton', { name: '반대 팀 사용 횟수' }),
        '9{Escape}',
      );

      expect(usageProps.onUsageEdit).toHaveBeenCalledTimes(1);
      expect(handleClose).not.toHaveBeenCalled();
      expect(
        screen.queryByRole('spinbutton', { name: '반대 팀 사용 횟수' }),
      ).not.toBeInTheDocument();
    });

    it('누적 사용 시간은 분·초로 수정하고 칸 밖으로 포커스가 나가면 초 단위로 저장한다', async () => {
      const user = userEvent.setup();
      const usageProps = createUsageProps();
      renderWithPortal({ isOpen: true, onClose: vi.fn(), ...usageProps });

      await user.click(
        screen.getByRole('button', {
          name: '반대 팀 누적 사용 시간 0분 0초 수정',
        }),
      );
      const minutes = screen.getByRole('spinbutton', {
        name: '반대 팀 누적 사용 시간 분',
      });
      const seconds = screen.getByRole('spinbutton', {
        name: '반대 팀 누적 사용 시간 초',
      });
      await user.clear(minutes);
      await user.type(minutes, '2');
      await user.tab();
      expect(seconds).toHaveFocus();
      expect(usageProps.onUsageEdit).not.toHaveBeenCalled();

      await user.clear(seconds);
      await user.type(seconds, '75');
      await user.click(screen.getByRole('heading', { name: '작전 시간' }));

      expect(usageProps.onUsageEdit).toHaveBeenCalledWith('CONS', {
        seconds: 179,
      });
    });
  });
});
