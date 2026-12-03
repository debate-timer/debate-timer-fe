import { ComponentProps, useMemo } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { useArgs } from 'storybook/preview-api';
import { fn } from 'storybook/test';
import TimerTurnNavigateButtons from './TimerTurnNavigateButtons';

const STORY_I18N = createInstance();
void STORY_I18N.init({
  lng: 'ko',
  fallbackLng: 'ko',
  resources: {
    ko: { translation: {} },
    en: {
      translation: {
        '이전 차례': 'Previous',
        '다음 차례': 'Next',
        '토론 종료': 'End debate',
      },
    },
  },
});

const STORY_WRAPPER_CLASS = 'relative h-72 w-full bg-neutral-50 short:h-48';
const TIMER_LAYER_CLASS =
  'flex h-full items-center justify-center px-4 md:px-10';
const DUMMY_TIMER_BOX_CLASS =
  'flex w-full max-w-md flex-col items-center justify-center gap-2 rounded-3xl border border-neutral-200 bg-white px-6 py-10 text-center shadow-xs short:py-5';

interface StoryPreviewProps extends ComponentProps<
  typeof TimerTurnNavigateButtons
> {
  language: 'ko' | 'en';
}

function TimerTurnNavigatePreview(props: StoryPreviewProps) {
  const { language, index, totalRounds, ...restProps } = props;
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );
  const safeTotal = Math.max(1, totalRounds);
  const roundLabel =
    language === 'en'
      ? `Turn ${index + 1} / ${safeTotal}`
      : `차례 ${index + 1} / ${safeTotal}`;
  const timerCaption =
    language === 'en'
      ? 'Centered timer preview'
      : '정중앙 정렬 확인용 타이머 본문';

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className={STORY_WRAPPER_CLASS}>
        <div className={TIMER_LAYER_CLASS}>
          <div className={DUMMY_TIMER_BOX_CLASS}>
            <span className="text-ui-label text-neutral-600">{roundLabel}</span>
            <span className="text-ui-headline text-neutral-900">03:00</span>
            <span className="text-ui-caption text-neutral-500">
              {timerCaption}
            </span>
          </div>
        </div>
        <TimerTurnNavigateButtons
          {...restProps}
          index={index}
          totalRounds={totalRounds}
        />
      </div>
    </I18nextProvider>
  );
}

function createViewportConfig(
  width: number,
  height: number,
  language: 'ko' | 'en' = 'ko',
): Pick<Story, 'parameters' | 'globals'> {
  return {
    parameters: {
      language,
      layout: 'fullscreen',
      docs: { story: { inline: false, iframeHeight: Math.min(height, 520) } },
      viewport: {
        options: {
          turnNavViewport: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'turnNavViewport', isRotated: false } },
  };
}

const meta: Meta<typeof TimerTurnNavigateButtons> = {
  title: 'page/TimerPage/components/TimerTurnNavigateButtons',
  component: TimerTurnNavigateButtons,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    language: 'ko',
  },
  argTypes: {
    dockClearance: {
      control: { type: 'number', min: 0, max: 320, step: 4 },
    },
  },
  args: {
    index: 1,
    totalRounds: 3,
    goToOtherItem: fn(),
    openDoneModal: fn(),
    onEvent: fn((invoke: () => void) => {
      invoke();
    }),
  },
  render: function Render(args, context) {
    const [, updateArgs] = useArgs();
    const language = context.parameters.language === 'en' ? 'en' : 'ko';

    const handleGoToOtherItem = (isPrev: boolean) => {
      args.goToOtherItem(isPrev);
      const nextIndex = isPrev ? args.index - 1 : args.index + 1;
      if (nextIndex >= 0 && nextIndex < args.totalRounds) {
        updateArgs({ index: nextIndex });
      }
    };

    return (
      <TimerTurnNavigatePreview
        {...args}
        language={language}
        goToOtherItem={handleGoToOtherItem}
      />
    );
  },
};

export default meta;

type Story = StoryObj<typeof TimerTurnNavigateButtons>;

export const FirstRound: Story = {
  args: {
    index: 0,
    totalRounds: 3,
  },
};

export const MiddleRound: Story = {
  args: {
    index: 1,
    totalRounds: 3,
  },
};

export const LastRound: Story = {
  args: {
    index: 2,
    totalRounds: 3,
  },
};

export const SingleRound: Story = {
  args: {
    index: 0,
    totalRounds: 1,
  },
};

export const ShortViewport: Story = {
  args: {
    index: 1,
    totalRounds: 3,
  },
  ...createViewportConfig(1024, 480),
};

export const NarrowMobile: Story = {
  args: {
    index: 1,
    totalRounds: 3,
  },
  ...createViewportConfig(375, 667),
};

export const English: Story = {
  args: {
    index: 1,
    totalRounds: 3,
  },
  parameters: {
    language: 'en',
  },
};
