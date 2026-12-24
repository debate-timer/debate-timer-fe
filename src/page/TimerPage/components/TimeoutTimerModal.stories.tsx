import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { createEmptyTimeoutUsage } from '../../../util/timeoutUsage';
import useTimeoutUsage from '../hooks/useTimeoutUsage';
import TimeoutTimerModal, {
  type TimeoutTimerModalProps,
} from './TimeoutTimerModal';

const STORY_USAGE_KEY = 'storybook-timeout-modal';

const STORY_I18N = createInstance();
void STORY_I18N.init({
  lng: 'ko',
  fallbackLng: 'ko',
  resources: {
    ko: { translation: {} },
    en: {
      translation: {
        '작전 시간': 'Prep Time',
        '작전 시간 닫기': 'Close Prep Time',
        '작전 시간 재생': 'Play Prep Time',
        '작전 시간 일시정지': 'Pause Prep Time',
        '작전 시간 초기화': 'Reset Prep Time',
        '-1분': '-1 min',
        '-30초': '-30 sec',
        '+30초': '+30 sec',
        '+1분': '+1 min',
        '1분 줄이기': 'Decrease by 1 minute',
        '30초 줄이기': 'Decrease by 30 seconds',
        '30초 늘리기': 'Increase by 30 seconds',
        '1분 늘리기': 'Increase by 1 minute',
        '{{team}} 팀': '{{team}} team',
        '{{team}} 팀 작전 시간 선택': 'Select {{team}} team for Prep Time',
        '사용 중': 'In use',
        선택: 'Select',
        '선택 해제': 'Deselect',
        '사용 횟수': 'Times used',
        '누적 사용 시간': 'Total time used',
        '{{value}}회': '{{value}}×',
        '{{minutes}}분 {{seconds}}초': '{{minutes}}m {{seconds}}s',
        '{{team}} 팀 사용 횟수 {{value}}회 수정':
          'Edit {{team}} team times used ({{value}})',
        '{{team}} 팀 누적 사용 시간 {{minutes}}분 {{seconds}}초 수정':
          'Edit {{team}} team total time used ({{minutes}}m {{seconds}}s)',
        '팀을 선택하면 사용 횟수와 누적 사용 시간이 기록됩니다 · 선택 없이도 사용할 수 있습니다':
          'Select a team to record its usage count and total time · You can also use it without selecting a team',
      },
    },
  },
});

interface ModalPreviewProps extends TimeoutTimerModalProps {
  language: 'ko' | 'en';
}

function ModalPreview(props: ModalPreviewProps) {
  const {
    language,
    isOpen: initialIsOpen,
    onClose,
    usage: initialUsage,
    onUsageStart,
    onUsageElapse,
    onUsageEdit,
    ...modalProps
  } = props;
  const [isOpen, setIsOpen] = useState(initialIsOpen);
  // Story에서도 실제 훅으로 기록을 누적·수정해 화면에 반영함 (args의 기록은 초기값으로만 사용)
  const timeoutUsage = useTimeoutUsage(STORY_USAGE_KEY);
  const { updateTeamUsage } = timeoutUsage;

  useEffect(() => {
    updateTeamUsage('PROS', initialUsage.PROS);
    updateTeamUsage('CONS', initialUsage.CONS);
  }, [initialUsage, updateTeamUsage]);
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  useEffect(() => {
    setIsOpen(initialIsOpen);
  }, [initialIsOpen]);

  const handleClose = () => {
    onClose();
    setIsOpen(false);
  };

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-6">
        <button
          type="button"
          aria-label={storyI18n.t('작전 시간')}
          onClick={() => setIsOpen(true)}
          className="rounded-xl bg-brand px-4 py-2 text-ui-label text-neutral-900 hover:bg-brand-hover"
        >
          {storyI18n.t('작전 시간')}
        </button>
        <TimeoutTimerModal
          {...modalProps}
          isOpen={isOpen}
          onClose={handleClose}
          usage={timeoutUsage.usage}
          onUsageStart={(team) => {
            onUsageStart(team);
            timeoutUsage.incrementCount(team);
          }}
          onUsageElapse={(team, seconds) => {
            onUsageElapse(team, seconds);
            timeoutUsage.addSeconds(team, seconds);
          }}
          onUsageEdit={(team, changes) => {
            onUsageEdit(team, changes);
            timeoutUsage.updateTeamUsage(team, changes);
          }}
        />
      </div>
    </I18nextProvider>
  );
}

const meta: Meta<typeof TimeoutTimerModal> = {
  title: 'page/TimerPage/components/TimeoutTimerModal',
  component: TimeoutTimerModal,
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onClose: fn(),
    pauseRevision: 0,
    initialSeconds: 0,
    usage: createEmptyTimeoutUsage(),
    teamNames: { PROS: '찬성', CONS: '반대' },
    onUsageStart: fn(),
    onUsageElapse: fn(),
    onUsageEdit: fn(),
  },
  parameters: {
    layout: 'fullscreen',
    language: 'ko',
    docs: { story: { inline: false, iframeHeight: 600 } },
  },
  render: function Render(args, context) {
    return (
      <ModalPreview
        {...args}
        language={context.parameters.language === 'en' ? 'en' : 'ko'}
      />
    );
  },
};

export default meta;

type Story = StoryObj<typeof TimeoutTimerModal>;

function viewport(
  width: number,
  height: number,
  language: 'ko' | 'en' = 'ko',
): Pick<Story, 'parameters' | 'globals'> {
  return {
    parameters: {
      language,
      viewport: {
        options: {
          timeoutModal: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'timeoutModal', isRotated: false } },
  };
}

export const DefaultZeroSeconds: Story = {
  args: {
    initialSeconds: 0,
  },
};

export const ConfiguredReady: Story = {
  args: {
    initialSeconds: 90,
  },
};

export const ZeroReachedStaysOpen: Story = {
  args: {
    initialSeconds: 1,
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    const playButton = await body.findByRole('button', {
      name: /작전 시간 재생|Play Prep Time/,
    });
    await userEvent.click(playButton);

    await waitFor(
      () => {
        expect(body.getByTestId('timeout-digital-display')).toHaveTextContent(
          '00:00',
        );
      },
      { timeout: 3000 },
    );

    expect(body.getByRole('dialog')).toBeInTheDocument();
    expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const WithTeamUsage: Story = {
  args: {
    initialSeconds: 60,
    usage: {
      PROS: { count: 2, seconds: 95 },
      CONS: { count: 1, seconds: 40 },
    },
  },
};

export const TeamSelectedCountsUsage: Story = {
  args: {
    initialSeconds: 30,
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: '반대 팀 작전 시간 선택' }),
    );
    const playButton = body.getByRole('button', { name: '작전 시간 재생' });
    await userEvent.click(playButton);
    await userEvent.click(
      body.getByRole('button', { name: '작전 시간 일시정지' }),
    );
    await userEvent.click(body.getByRole('button', { name: '작전 시간 재생' }));

    expect(args.onUsageStart).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        body.getByRole('button', { name: /반대 팀 사용 횟수 1회 수정/ }),
      ).toBeInTheDocument();
    });
  },
};

export const LaptopWindowTwoColumns: Story = {
  args: {
    initialSeconds: 90,
  },
  ...viewport(1290, 670),
};

export const ShortViewport: Story = {
  args: {
    initialSeconds: 90,
  },
  ...viewport(1024, 480),
};

export const NarrowMobile: Story = {
  args: {
    initialSeconds: 90,
  },
  ...viewport(375, 667),
};

export const English: Story = {
  args: {
    initialSeconds: 90,
  },
  parameters: {
    language: 'en',
  },
};
