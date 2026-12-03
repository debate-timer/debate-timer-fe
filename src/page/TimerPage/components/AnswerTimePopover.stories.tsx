import { ComponentProps, useEffect, useMemo, useState } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { fn } from 'storybook/test';
import AnswerTimePopover from './AnswerTimePopover';

const STORY_I18N = createInstance();
void STORY_I18N.init({
  lng: 'ko',
  fallbackLng: 'ko',
  resources: {
    ko: { translation: {} },
    en: {
      translation: {
        '답변 시간 타이머': 'Answer time timer',
        '{{seconds}}초': '{{seconds}} sec',
        '보장 중': 'Within guarantee',
        보장됨: 'Guaranteed',
        정지: 'Stop',
        초기화: 'Reset',
        '답변 시간 정지': 'Stop answer timer',
        '답변 시간 초기화': 'Reset answer timer',
        '답변 시간 닫기': 'Close answer timer',
      },
    },
  },
});

const PREVIEW_STAGE_CLASS =
  'flex min-h-56 w-full flex-col items-center justify-end gap-3 bg-neutral-100 p-4';
const SIMULATION_BUTTON_CLASS =
  'inline-flex min-h-10 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 py-2 text-ui-label text-neutral-900 transition-colors hover:bg-neutral-50 active:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900';

interface PopoverPreviewProps extends ComponentProps<typeof AnswerTimePopover> {
  language: 'ko' | 'en';
}

function PopoverPreview(props: PopoverPreviewProps) {
  const { language, ...popoverProps } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={PREVIEW_STAGE_CLASS}>
        <AnswerTimePopover {...popoverProps} />
      </div>
    </I18nextProvider>
  );
}

interface InteractivePreviewProps extends ComponentProps<
  typeof AnswerTimePopover
> {
  language: 'ko' | 'en';
}

function InteractivePopoverPreview(props: InteractivePreviewProps) {
  const { language, answerTime, onStop, onReset, onClose } = props;
  const [isOpen, setIsOpen] = useState(true);
  const [status, setStatus] = useState<'running' | 'stopped'>('running');
  const [elapsedTime, setElapsedTime] = useState(12.4);

  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  useEffect(() => {
    if (!isOpen || status !== 'running') {
      return;
    }

    const timerId = window.setInterval(() => {
      setElapsedTime((prev) => Number((prev + 0.1).toFixed(1)));
    }, 100);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isOpen, status]);

  const handleStop = () => {
    setStatus('stopped');
    onStop();
  };

  const handleReset = () => {
    setElapsedTime(0);
    onReset();
  };

  const handleClose = () => {
    setIsOpen(false);
    setStatus('stopped');
    setElapsedTime(0);
    onClose();
  };

  const handleReopenOrResume = () => {
    setIsOpen(true);
    setStatus('running');
  };

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={PREVIEW_STAGE_CLASS}>
        <AnswerTimePopover
          isOpen={isOpen}
          elapsedTime={elapsedTime}
          answerTime={answerTime}
          status={status}
          onStop={handleStop}
          onReset={handleReset}
          onClose={handleClose}
        />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            aria-label={isOpen ? '답변 시간 재개' : '답변 시간 다시 열기'}
            onClick={handleReopenOrResume}
            className={SIMULATION_BUTTON_CLASS}
          >
            {isOpen ? '답변 시간 재개' : '답변 시간 다시 열기'}
          </button>
        </div>
      </div>
    </I18nextProvider>
  );
}

const meta: Meta<typeof AnswerTimePopover> = {
  title: 'page/TimerPage/components/AnswerTimePopover',
  component: AnswerTimePopover,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    language: 'ko',
  },
  args: {
    isOpen: true,
    elapsedTime: 14.6,
    answerTime: 30,
    status: 'running',
    onStop: fn(),
    onReset: fn(),
    onClose: fn(),
  },
  render: function Render(args, context) {
    return (
      <PopoverPreview
        {...args}
        language={context.parameters.language ?? 'ko'}
      />
    );
  },
};

export default meta;

type Story = StoryObj<typeof AnswerTimePopover>;

function viewport(
  width: number,
  height: number,
  language: 'ko' | 'en' = 'ko',
): Pick<Story, 'parameters' | 'globals'> {
  return {
    parameters: {
      language,
      layout: 'fullscreen',
      docs: { story: { inline: false, iframeHeight: height } },
      viewport: {
        options: {
          popoverViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'popoverViewport', isRotated: false } },
  };
}

export const Running: Story = {};

export const StoppedMidway: Story = {
  args: {
    elapsedTime: 18.2,
    answerTime: 30,
    status: 'stopped',
  },
};

export const GuaranteedCompleted: Story = {
  args: {
    elapsedTime: 34.8,
    answerTime: 30,
    status: 'running',
  },
};

export const InteractiveToggleSimulation: Story = {
  render: function RenderInteractive(args, context) {
    return (
      <InteractivePopoverPreview
        {...args}
        language={context.parameters.language ?? 'ko'}
      />
    );
  },
};

export const ShortViewport: Story = {
  args: {
    elapsedTime: 18.2,
    answerTime: 30,
    status: 'running',
  },
  ...viewport(1024, 480),
};

export const NarrowMobile: Story = {
  args: {
    elapsedTime: 14.6,
    answerTime: 30,
    status: 'running',
  },
  ...viewport(375, 667),
};

export const English: Story = {
  args: {
    elapsedTime: 14.6,
    answerTime: 30,
    status: 'running',
  },
  parameters: {
    language: 'en',
  },
};
